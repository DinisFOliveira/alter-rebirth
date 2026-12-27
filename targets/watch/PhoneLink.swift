import Combine
import Foundation
import UIKit
import WatchConnectivity
import WatchKit
import WidgetKit

/// The link to the iPhone. The iPhone owns the data: it sends a snapshot whenever something changes, and
/// what you do here goes back as an action. Nothing here waits for it: what you did shows at once, on top of
/// the snapshot, until one that has it comes in.
final class PhoneLink: NSObject, ObservableObject, WCSessionDelegate {
  @Published private(set) var snapshot: Snapshot?
  @Published private(set) var picture: UIImage?
  @Published private(set) var party = false
  /// What was just logged, with a way back. It goes away by itself.
  @Published private(set) var note: Note?
  /// The spend just logged, while the page that says so is open.
  @Published private(set) var receipt: Receipt?
  /// The rest being counted down.
  @Published private(set) var rest: Rest?
  @Published private var pending = Pending() {
    didSet {
      save(pending, pendingKey)
      tellFace()
    }
  }

  struct Note: Identifiable {
    let id = UUID()
    let text: String
    /// Millilitres, when it is about water: the next glass adds up to it.
    let ml: Int
    let undo: () -> Void
  }

  struct Receipt: Identifiable {
    /// The spend's.
    let id: String
    let cents: Int
    let emoji: String
  }

  struct Rest: Equatable {
    let from: Date
    let ends: Date
  }

  /// A focus, in milliseconds as JavaScript has them. `ends` is 0 when it was stopped here.
  struct Focus: Codable, Equatable {
    /// The action that started or stopped it, until the iPhone has heard of it.
    let id: String
    let from: Double
    let ends: Double

    var start: Date { Date(timeIntervalSince1970: from / 1000) }
    var end: Date { Date(timeIntervalSince1970: ends / 1000) }

    /// How much of it is done, up to 1.
    func part(at date: Date) -> Double {
      ends > from ? max(0, min(1, (date.timeIntervalSince1970 * 1000 - from) / (ends - from))) : 1
    }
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

  /// Under zero when it takes one back.
  private struct Spend: Codable {
    let id: String
    let day: String
    let cents: Int
  }

  /// Done here and not in a snapshot yet. Ticks by habit, sets by their key.
  private struct Pending: Codable {
    var ticks: [String: Tick] = [:]
    var sets: [String: Tick] = [:]
    var sips: [Sip] = []
    /// Optional because what an older version saved has none, and it still has to be read.
    var spends: [Spend]?
    var focus: Focus?
  }

  /// Not handed over yet: the link takes a moment to be ready when the app opens, and a message can get lost.
  private var outbox: [Data] = []
  private var onItsWay: Set<String> = []
  /// The iPhone's rest you didn't wait for: it keeps coming in until it ends there.
  private var skipped: Double?
  /// The end that already has its tap waiting.
  private var tapsAt = 0.0
  private let awake = Awake()
  private var told: NSDictionary?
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
    tellFace()
  }

  private func load<T: Decodable>(_ key: String) -> T? {
    store.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
  }

  private func save<T: Encodable>(_ value: T, _ key: String) {
    if let data = try? JSONEncoder().encode(value) { store.set(data, forKey: key) }
  }

  // MARK: - What to show

  private static let dayFormat: DateFormatter = {
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.calendar = Calendar(identifier: .gregorian)
    format.timeZone = .autoupdatingCurrent
    format.dateFormat = "yyyy-MM-dd"
    return format
  }()

  static var today: String { dayFormat.string(from: Date()) }

  /// The snapshot is from another day: its ticks, its water, its food and its money don't count any more.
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
    tellFace()
    flush()
  }

  /// The watch face can't ask for anything: it is told each time something it shows changes (read in targets/watch-face).
  private func tellFace() {
    guard let snapshot else { return }
    let habits = snapshot.habits.filter(\.core)
    let name = { (habit: Snapshot.Habit) in "\(habit.emoji) \(habit.name)" }
    var face: [String: Any] = ["day": Self.today, "done": core.done, "total": core.total]
    if let first = habits.first { face["first"] = name(first) }
    if let next = habits.first(where: { !isDone($0) }) { face["next"] = name(next) }
    if let left { face["left"] = left }
    if let spentToday { face["spent"] = spentToday }
    guard told != face as NSDictionary else { return }
    told = face as NSDictionary
    UserDefaults(suiteName: "group.com.kkiy.alterrebirth")?.set(face, forKey: "face")
    WidgetCenter.shared.reloadAllTimelines()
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

  /// Today's food. Nil for who doesn't count calories; yesterday's numbers are never shown.
  var food: Snapshot.Food? { isOld ? snapshot?.food?.unknown : snapshot?.food }

  /// Spends of today, in cents, that the iPhone doesn't know yet.
  private var unheard: Int {
    (pending.spends ?? []).filter { $0.day == Self.today }.reduce(0) { $0 + $1.cents }
  }

  /// What today can still spend, in cents; under zero when it is over. Nil without a budget, or when the iPhone said nothing today.
  var left: Int? {
    guard !isOld, let left = snapshot?.money.left else { return nil }
    return left - unheard
  }

  /// What you spent today, in cents. Nil when the iPhone said nothing today.
  var spentToday: Int? {
    guard !isOld, let spent = snapshot?.money.spent else { return nil }
    return max(0, spent + unheard)
  }

  /// The focus that is running, started here or on the iPhone.
  var focus: Focus? {
    let said = snapshot?.focus.map { Focus(id: "", from: $0.from, ends: $0.ends) }
    guard let focus = pending.focus ?? said, focus.end > Date(), focus.start < focus.end else { return nil }
    return focus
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
    let done = !isDone(habit)
    tick(habit, done, ["type": "habit", "key": habit.key, "done": done])
  }

  /// "Weigh in" with what the scale said, in tenths of a kilo.
  func weigh(_ habit: Snapshot.Habit, _ tenths: Int) {
    let kg = Double(tenths) / 10
    let id = tick(habit, true, ["type": "weigh", "key": habit.key, "kg": kg])
    show("\(kilos(tenths)) kg") { [weak self] in self?.tick(habit, false, ["type": "unweigh", "key": habit.key, "kg": kg, "of": id]) }
  }

  @discardableResult
  private func tick(_ habit: Snapshot.Habit, _ done: Bool, _ action: [String: Any]) -> String {
    let before = core
    let tick = Tick(id: UUID().uuidString, day: Self.today, done: done)
    pending.ticks[habit.key] = tick
    send(action.merging(["id": tick.id, "day": tick.day]) { mine, _ in mine })
    let after = core
    if tick.done, after.total > 0, after.done == after.total, before.done < before.total {
      celebrate()
    } else {
      play(tick.done ? .success : .click)
    }
    return tick.id
  }

  func spend(_ cents: Int, on category: Snapshot.Category) {
    spend(cents, cat: category.key, emoji: category.emoji, note: nil)
  }

  func spend(again last: Snapshot.Again) {
    spend(last.cents, cat: last.cat, emoji: last.emoji, note: last.note)
  }

  private func spend(_ cents: Int, cat: String, emoji: String, note: String?) {
    // A second tap while the first one is being shown is the same finger.
    guard cents > 0, receipt == nil else { return }
    let id = UUID().uuidString
    // `amount` is only for an iPhone app from before the cents.
    var action: [String: Any] = ["id": id, "type": "spend", "day": Self.today, "cents": cents, "amount": Double(cents) / 100, "cat": cat]
    if let note { action["note"] = note }
    pending.spends = (pending.spends ?? []) + [Spend(id: id, day: Self.today, cents: cents)]
    send(action)
    play(.success)
    receipt = Receipt(id: id, cents: cents, emoji: emoji)
  }

  func closeReceipt() { receipt = nil }

  func undoReceipt() {
    guard let done = receipt else { return }
    receipt = nil
    play(.click)
    if neverLeft(done.id) {
      pending.spends = (pending.spends ?? []).filter { $0.id != done.id }
      return
    }
    let id = UUID().uuidString
    pending.spends = (pending.spends ?? []) + [Spend(id: id, day: Self.today, cents: -done.cents)]
    send(["id": id, "type": "unspend", "day": Self.today, "of": done.id])
  }

  /// A glass. Two in a row are one bottle: they add up in what you read, and in what Undo takes back.
  func drink(_ ml: Int) {
    pour(ml)
    play(.success)
    let before = note?.ml ?? 0
    // The iPhone refuses more than two litres at once.
    let all = before + ml > 2000 ? ml : before + ml
    show("+\(all) ml · \(litres(water))", ml: all) { [weak self] in self?.pour(-all) }
  }

  private func pour(_ ml: Int) {
    let sip = Sip(id: UUID().uuidString, day: Self.today, ml: ml)
    pending.sips.append(sip)
    send(["id": sip.id, "type": "water", "day": sip.day, "ml": ml])
  }

  func startFocus(_ minutes: Int) {
    guard focus == nil else { return }
    let from = (Date().timeIntervalSince1970 * 1000).rounded()
    let next = Focus(id: UUID().uuidString, from: from, ends: from + Double(minutes) * 60000)
    pending.focus = next
    send(["id": next.id, "type": "focus", "day": Self.today, "minutes": minutes, "at": from])
    play(.start)
    tapAtTheEnd()
  }

  func stopFocus() {
    guard let focus else { return }
    let id = UUID().uuidString
    pending.focus = Focus(id: id, from: focus.from, ends: 0)
    send(["id": id, "type": "unfocus", "day": Self.today, "from": focus.from, "of": focus.id, "at": (Date().timeIntervalSince1970 * 1000).rounded()])
    play(.stop)
  }

  /// A tap on the wrist when it ends, with the app in front. With the arm down it is the iPhone's notification that comes here.
  private func tapAtTheEnd() {
    guard let focus, focus.ends != tapsAt else { return }
    tapsAt = focus.ends
    DispatchQueue.main.asyncAfter(deadline: .now() + focus.end.timeIntervalSinceNow + 0.1) { [weak self] in
      guard let self else { return }
      let mine = self.pending.focus?.ends ?? self.snapshot?.focus?.ends
      if mine == focus.ends, abs(focus.end.timeIntervalSinceNow) < 5 { self.play(.notification) }
      self.objectWillChange.send()
    }
  }

  func finish(_ set: Snapshot.WorkoutSet, reps: Int, kg: Double?) {
    guard let day = workout?.day else { return }
    mark(set, day, done: true, reps: reps, kg: kg)
    play(.success)
    if !setsLeft.isEmpty { count(Rest(from: Date(), ends: Date().addingTimeInterval(Double(set.rest)))) }
    show("\(set.label) done") { [weak self] in
      self?.skipRest()
      self?.mark(set, day, done: false, reps: reps, kg: nil)
    }
  }

  private func mark(_ set: Snapshot.WorkoutSet, _ day: String, done: Bool, reps: Int, kg: Double?) {
    let tick = Tick(id: UUID().uuidString, day: day, done: done)
    pending.sets[set.key] = tick
    var action: [String: Any] = ["id": tick.id, "type": "set", "day": day, "ex": set.ex, "set": set.set, "name": set.name, "reps": reps, "done": done, "at": (Date().timeIntervalSince1970 * 1000).rounded()]
    if let kg { action["kg"] = kg }
    send(action)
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

  private func show(_ text: String, ml: Int = 0, undo: @escaping () -> Void) {
    let next = Note(text: text, ml: ml, undo: undo)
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

  /// Stops an action that is still waiting for the iPhone to be near. False when it is too late: then the iPhone has to
  /// be told to take it back.
  private func neverLeft(_ id: String) -> Bool {
    let waiting = WCSession.default.outstandingUserInfoTransfers.first { $0.userInfo["id"] as? String == id }
    guard let waiting, !waiting.isTransferring else { return false }
    waiting.cancel()
    return true
  }

  /// At once when the iPhone is near (it wakes the app up), or in iOS's own queue, which waits for it. While something is
  /// still in that queue the rest goes behind it: a correction must not get there before what it corrects.
  private func flush() {
    let session = WCSession.default
    guard session.activationState == .activated else { return }
    for data in outbox {
      guard let action = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let id = action["id"] as? String else {
        handed(data)
        continue
      }
      if onItsWay.contains(id) { continue }
      guard session.isReachable, session.outstandingUserInfoTransfers.isEmpty else {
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
            // The iPhone can get this one after a newer one about the same habit or set, which is the one that counts.
            let key = action["key"] as? String ?? "\(action["ex"] ?? ""):\(action["set"] ?? ""):\(action["name"] ?? "")"
            if let last = self.pending.ticks[key] ?? self.pending.sets[key], last.id != id {} else { session.transferUserInfo(action) }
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
      // `pending` changes below, and that tells the watch face too.
      var left = self.pending
      left.ticks = left.ticks.filter { !confirmed.contains($0.value.id) && $0.value.day == Self.today }
      left.sips = left.sips.filter { !confirmed.contains($0.id) && $0.day == Self.today }
      left.spends = left.spends?.filter { !confirmed.contains($0.id) && $0.day == Self.today }
      if let mine = left.focus, confirmed.contains(mine.id) || (mine.ends > 0 && mine.end < Date()) { left.focus = nil }
      left.sets = left.sets.filter { !confirmed.contains($0.value.id) && $0.value.day == next.workout?.day }
      self.pending = left
      self.tapAtTheEnd()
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

  /// The same as the context, sent this way when it is for the watch face.
  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
    receive(userInfo)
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
