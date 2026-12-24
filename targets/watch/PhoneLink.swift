import Combine
import Foundation
import UIKit
import WatchConnectivity
import WatchKit

/// The link to the iPhone. The iPhone owns the data: it sends a snapshot whenever something changes, and
/// what you do here goes back as an action. Nothing here waits for it: what you did shows at once, on top of
/// the snapshot, until one that has it comes in.
final class PhoneLink: NSObject, ObservableObject, WCSessionDelegate {
  @Published private(set) var snapshot: Snapshot?
  @Published private(set) var picture: UIImage?
  @Published private(set) var party = false
  /// What was just logged, with a way back. It goes away by itself.
  @Published private(set) var note: Note?
  /// The rest being counted down.
  @Published private(set) var rest: Rest?
  @Published private var pending = Pending() {
    didSet { save(pending, pendingKey) }
  }

  struct Note: Identifiable {
    let id = UUID()
    let text: String
    let undo: () -> Void
  }

  struct Rest: Equatable {
    let from: Date
    let ends: Date
  }

  private struct Tick: Codable {
    let id: String
    let day: String
    let done: Bool
  }

  private struct Sip: Codable {
    let id: String
    let day: String
    let ml: Int
  }

  /// Done here and not in a snapshot yet. Ticks by habit, sets by their key.
  private struct Pending: Codable {
    var ticks: [String: Tick] = [:]
    var sets: [String: Tick] = [:]
    var sips: [Sip] = []
  }

  /// Not handed over yet: the link takes a moment to be ready when the app opens, and a message can get lost.
  private var outbox: [Data] = []
  private var onItsWay: Set<String> = []
  /// The iPhone's rest you didn't wait for: it keeps coming in until it ends there.
  private var skipped: Double?
  private let awake = Awake()
  private let store = UserDefaults.standard
  private let snapshotKey = "snapshot"
  private let pendingKey = "done"
  private let outboxKey = "outbox"
  private let pictureKey = "picture"

  override init() {
    super.init()
    snapshot = load(snapshotKey)
    pending = load(pendingKey) ?? Pending()
    outbox = store.array(forKey: outboxKey) as? [Data] ?? []
    picture = store.data(forKey: pictureKey).flatMap(UIImage.init(data:))
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  private func load<T: Decodable>(_ key: String) -> T? {
    store.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
  }

  private func save<T: Encodable>(_ value: T, _ key: String) {
    if let data = try? JSONEncoder().encode(value) { store.set(data, forKey: key) }
  }

  // MARK: - What to show

  private static var dayFormat: DateFormatter {
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.calendar = Calendar(identifier: .gregorian)
    format.dateFormat = "yyyy-MM-dd"
    return format
  }

  static var today: String { dayFormat.string(from: Date()) }

  /// The snapshot is from another day: its ticks, its water and its money don't count any more.
  var isOld: Bool { snapshot?.day != Self.today }

  /// It is from another week (they start on Monday): what was done once a week isn't done any more either.
  private var isOldWeek: Bool {
    guard let day = snapshot?.day, let date = Self.dayFormat.date(from: day) else { return true }
    return !Calendar(identifier: .iso8601).isDate(date, equalTo: Date(), toGranularity: .weekOfYear)
  }

  /// The app came back to the screen: what it shows may be from yesterday.
  func refresh() {
    if let rest, rest.ends <= Date() { self.rest = nil }
    objectWillChange.send()
    flush()
  }

  func isDone(_ habit: Snapshot.Habit) -> Bool {
    if let tick = pending.ticks[habit.key], tick.day == Self.today { return tick.done }
    let old = habit.weekly ? isOldWeek : isOld
    return !old && habit.done
  }

  /// Core habits done today, and how many there are. A habit in two parts counts once per part.
  var core: (done: Int, total: Int) {
    let habits = (snapshot?.habits ?? []).filter(\.core)
    return (habits.filter { isDone($0) }.count, habits.count)
  }

  /// What you drank today, with what the iPhone doesn't know yet.
  var water: Int {
    let known = isOld ? 0 : snapshot?.water?.ml ?? 0
    return max(0, pending.sips.filter { $0.day == Self.today }.reduce(known) { $0 + $1.ml })
  }

  var workout: Snapshot.Workout? {
    guard let workout = snapshot?.workout, workout.until > Date().timeIntervalSince1970 * 1000 else { return nil }
    return workout
  }

  var setsLeft: [Snapshot.WorkoutSet] {
    (workout?.sets ?? []).filter { pending.sets[$0.key]?.done != true }
  }

  // MARK: - What you do

  func toggle(_ habit: Snapshot.Habit) {
    let before = core
    let tick = Tick(id: UUID().uuidString, day: Self.today, done: !isDone(habit))
    pending.ticks[habit.key] = tick
    send(["id": tick.id, "type": "habit", "day": tick.day, "key": habit.key, "done": tick.done])
    let after = core
    if tick.done, after.total > 0, after.done == after.total, before.done < before.total {
      celebrate()
    } else {
      play(tick.done ? .success : .click)
    }
  }

  func spend(_ amount: Double, _ category: Snapshot.Category) {
    let id = UUID().uuidString
    send(["id": id, "type": "spend", "day": Self.today, "amount": amount, "cat": category.key])
    play(.success)
    show("\(euros(amount)) \(category.label)") { [weak self] in
      self?.takeBack(id, ["type": "unspend", "of": id])
    }
  }

  func drink(_ ml: Int) {
    let sip = Sip(id: UUID().uuidString, day: Self.today, ml: ml)
    pending.sips.append(sip)
    send(["id": sip.id, "type": "water", "day": sip.day, "ml": ml])
    guard ml > 0 else { return }
    play(.success)
    show("+\(ml) ml · \(litres(water))") { [weak self] in self?.drink(-ml) }
  }

  func finish(_ set: Snapshot.WorkoutSet, reps: Int) {
    guard let day = workout?.day else { return }
    mark(set, day, done: true, reps: reps)
    play(.success)
    if !setsLeft.isEmpty { count(Rest(from: Date(), ends: Date().addingTimeInterval(Double(set.rest)))) }
    show("\(set.label) done") { [weak self] in
      self?.skipRest()
      self?.mark(set, day, done: false, reps: reps)
    }
  }

  private func mark(_ set: Snapshot.WorkoutSet, _ day: String, done: Bool, reps: Int) {
    let tick = Tick(id: UUID().uuidString, day: day, done: done)
    pending.sets[set.key] = tick
    send(["id": tick.id, "type": "set", "day": day, "ex": set.ex, "set": set.set, "name": set.name, "reps": reps, "done": done])
  }

  /// A hard moment you breathed through.
  func urge(seconds: Int) {
    send(["id": UUID().uuidString, "type": "urge", "day": Self.today, "at": Int(Date().timeIntervalSince1970 * 1000), "secs": seconds])
  }

  func skipRest() {
    rest = nil
    skipped = workout?.rest
    awake.stop()
  }

  /// Counts a rest down and taps you on the wrist when it is over, also with the arm down.
  private func count(_ next: Rest) {
    rest = next
    awake.start()
    DispatchQueue.main.asyncAfter(deadline: .now() + next.ends.timeIntervalSinceNow) { [weak self] in
      guard let self, self.rest == next else { return }
      self.rest = nil
      self.play(.notification)
      self.awake.stop()
    }
  }

  func undo() {
    note?.undo()
    note = nil
    play(.click)
  }

  private func show(_ text: String, undo: @escaping () -> Void) {
    let next = Note(text: text, undo: undo)
    note = next
    DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
      if self?.note?.id == next.id { self?.note = nil }
    }
  }

  func play(_ haptic: WKHapticType) { WKInterfaceDevice.current().play(haptic) }

  private func celebrate() {
    play(.notification)
    party = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.6) { [weak self] in self?.party = false }
  }

  // MARK: - Sending

  private func send(_ action: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: action) else { return }
    outbox.append(data)
    store.set(outbox, forKey: outboxKey)
    flush()
  }

  /// Undoes an action: if it is still waiting for the iPhone to be near, it just never goes.
  private func takeBack(_ id: String, _ action: [String: Any]) {
    let waiting = WCSession.default.outstandingUserInfoTransfers.first { $0.userInfo["id"] as? String == id }
    if let waiting {
      waiting.cancel()
      return
    }
    send(action.merging(["id": UUID().uuidString, "day": Self.today]) { old, _ in old })
  }

  /// At once when the iPhone is near (it wakes the app up), or in iOS's own queue, which waits for it.
  private func flush() {
    let session = WCSession.default
    guard session.activationState == .activated else { return }
    for data in outbox {
      guard let action = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let id = action["id"] as? String else {
        handed(data)
        continue
      }
      if onItsWay.contains(id) { continue }
      guard session.isReachable else {
        session.transferUserInfo(action)
        handed(data)
        continue
      }
      onItsWay.insert(id)
      session.sendMessage(
        action,
        replyHandler: { _ in
          DispatchQueue.main.async {
            self.onItsWay.remove(id)
            self.handed(data)
          }
        },
        errorHandler: { _ in
          DispatchQueue.main.async {
            self.onItsWay.remove(id)
            // The iPhone can get this one after a newer one about the same habit, which is the one that counts.
            let key = action["key"] as? String ?? ""
            if let last = self.pending.ticks[key], last.id != id {} else { session.transferUserInfo(action) }
            self.handed(data)
          }
        })
    }
  }

  private func handed(_ data: Data) {
    outbox.removeAll { $0 == data }
    store.set(outbox, forKey: outboxKey)
  }

  // MARK: - Hearing from the iPhone

  private func receive(_ context: [String: Any]) {
    guard let json = context["json"] as? String, let data = json.data(using: .utf8),
      let next = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return }
    let confirmed = Set(context["done"] as? [String] ?? [])
    DispatchQueue.main.async {
      self.snapshot = next
      self.store.set(data, forKey: self.snapshotKey)
      var left = self.pending
      left.ticks = left.ticks.filter { !confirmed.contains($0.value.id) && $0.value.day == Self.today }
      left.sips = left.sips.filter { !confirmed.contains($0.id) && $0.day == Self.today }
      left.sets = left.sets.filter { !confirmed.contains($0.value.id) && $0.value.day == next.workout?.day }
      self.pending = left
      // A rest started on the iPhone is counted here too.
      let ends = Date(timeIntervalSince1970: (self.workout?.rest ?? 0) / 1000)
      if ends > Date(), self.workout?.rest != self.skipped, ends.timeIntervalSince(self.rest?.ends ?? .distantPast) > 1 { self.count(Rest(from: Date(), ends: ends)) }
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    guard state == .activated else { return }
    receive(session.receivedApplicationContext)
    DispatchQueue.main.async { self.flush() }
  }

  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
    receive(context)
  }

  /// The alter's picture. The file is gone as soon as this returns.
  func session(_ session: WCSession, didReceive file: WCSessionFile) {
    guard file.metadata?["picture"] is String, let data = try? Data(contentsOf: file.fileURL), let image = UIImage(data: data) else { return }
    DispatchQueue.main.async {
      self.store.set(data, forKey: self.pictureKey)
      self.picture = image
    }
  }
}
