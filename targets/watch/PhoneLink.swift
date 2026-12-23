import Combine
import Foundation
import WatchConnectivity
import WatchKit

/// The link to the iPhone. The iPhone owns the data: it sends a snapshot whenever something changes, and
/// what you do here goes back as an action. Both wait their turn when the other one is out of reach.
final class PhoneLink: NSObject, ObservableObject, WCSessionDelegate {
  @Published private(set) var snapshot: Snapshot?
  /// Ticks made here that the iPhone hasn't confirmed yet, by habit.
  @Published private var pending: [String: Tick] = [:]
  @Published private(set) var party = false

  private struct Tick: Codable {
    let id: String
    let day: String
    let done: Bool
  }

  /// Done before the link was ready, which takes a moment when the app opens.
  private var early: [[String: Any]] = []
  private let store = UserDefaults.standard
  private let snapshotKey = "snapshot"
  private let pendingKey = "pending"

  override init() {
    super.init()
    if let data = store.data(forKey: snapshotKey) { snapshot = try? JSONDecoder().decode(Snapshot.self, from: data) }
    if let data = store.data(forKey: pendingKey) {
      pending = (try? JSONDecoder().decode([String: Tick].self, from: data)) ?? [:]
    }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  private static var dayFormat: DateFormatter {
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.calendar = Calendar(identifier: .gregorian)
    format.dateFormat = "yyyy-MM-dd"
    return format
  }

  static var today: String { dayFormat.string(from: Date()) }

  /// The snapshot is from another day: its ticks and its money don't count any more.
  var isOld: Bool { snapshot?.day != Self.today }

  /// It is from another week (they start on Monday): what was done once a week isn't done any more either.
  private var isOldWeek: Bool {
    guard let day = snapshot?.day, let date = Self.dayFormat.date(from: day) else { return true }
    return !Calendar(identifier: .iso8601).isDate(date, equalTo: Date(), toGranularity: .weekOfYear)
  }

  /// The app came back to the screen: what it shows may be from yesterday.
  func refresh() { objectWillChange.send() }

  func isDone(_ habit: Snapshot.Habit) -> Bool {
    if let tick = pending[habit.key], tick.day == Self.today { return tick.done }
    let old = habit.weekly ? isOldWeek : isOld
    return !old && habit.done
  }

  /// Core habits done today, and how many there are. A habit in two parts counts once per part.
  var core: (done: Int, total: Int) {
    let habits = (snapshot?.groups ?? []).flatMap(\.habits).filter(\.core)
    return (habits.filter { isDone($0) }.count, habits.count)
  }

  func toggle(_ habit: Snapshot.Habit) {
    let before = core
    let tick = Tick(id: UUID().uuidString, day: Self.today, done: !isDone(habit))
    pending[habit.key] = tick
    savePending()
    send(["id": tick.id, "type": "habit", "day": tick.day, "key": habit.key, "done": tick.done])
    let after = core
    if tick.done, after.total > 0, after.done == after.total, before.done < before.total {
      celebrate()
    } else {
      WKInterfaceDevice.current().play(tick.done ? .success : .click)
    }
  }

  func spend(_ amount: Double, _ category: String) {
    send(["id": UUID().uuidString, "type": "spend", "day": Self.today, "amount": amount, "cat": category])
    WKInterfaceDevice.current().play(.success)
  }

  private func celebrate() {
    WKInterfaceDevice.current().play(.notification)
    party = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) { [weak self] in self?.party = false }
  }

  private func savePending() {
    if let data = try? JSONEncoder().encode(pending) { store.set(data, forKey: pendingKey) }
  }

  /// At once when the iPhone is near (it wakes the app up), or as soon as it is.
  private func send(_ action: [String: Any]) {
    let session = WCSession.default
    guard session.activationState == .activated else {
      early.append(action)
      return
    }
    guard session.isReachable else {
      session.transferUserInfo(action)
      return
    }
    session.sendMessage(action, replyHandler: { _ in }, errorHandler: { _ in session.transferUserInfo(action) })
  }

  private func receive(_ context: [String: Any]) {
    guard let json = context["json"] as? String, let data = json.data(using: .utf8),
      let next = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return }
    let confirmed = Set(context["done"] as? [String] ?? [])
    DispatchQueue.main.async {
      self.snapshot = next
      self.store.set(data, forKey: self.snapshotKey)
      self.pending = self.pending.filter { !confirmed.contains($0.value.id) && $0.value.day == Self.today }
      self.savePending()
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    guard state == .activated else { return }
    receive(session.receivedApplicationContext)
    DispatchQueue.main.async {
      let waiting = self.early
      self.early = []
      waiting.forEach(self.send)
    }
  }

  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
    receive(context)
  }
}
