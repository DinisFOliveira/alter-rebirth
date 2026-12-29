import UIKit
import UserNotifications

/// Keeps what the automations say, mostly while the app is closed, until JavaScript asks for it.
/// The actions themselves are in ../app/AlterIntents.swift.
public final class ShortcutsBridge: @unchecked Sendable {
  public static let shared = ShortcutsBridge()
  /// Something came in with the app open: JavaScript asks what.
  var onNews: (() -> Void)?

  private let queue = DispatchQueue(label: "alter-shortcuts")
  private let store = UserDefaults.standard
  private let logKey = "alter-shortcuts.screen"
  private let watchKey = "alter-shortcuts.limit"
  private let ordersKey = "alter-shortcuts.orders"
  private let spendsKey = "alter-shortcuts.spends"
  private let notesKey = "alter-shortcuts.notes"
  private let habitsKey = "alter-shortcuts.habits"
  private let ticksKey = "alter-shortcuts.ticks"
  private let answersKey = "alter-shortcuts.answers"
  private let startKey = "alter-shortcuts.workout-start"
  private let nextKey = "alter-shortcuts.next-workout"
  private let warningId = "screen-limit"
  private let startId = "workout-started"

  // MARK: - Screen time

  /// True when it is time to step in: you are over the limit, and weren't told a moment ago.
  /// So an automation can open Alter Rebirth instead, and still let you go back if you mean it.
  public func opened(_ name: String) async -> Bool {
    let app = AppNames.clean(name)
    let (step, orders) = queue.sync { () -> (LimitWatch.Step, ScreenOrders?) in
      let now = ScreenLog.Moment.now
      var log = read(ScreenLog.self, logKey) ?? ScreenLog()
      log.opened(app, now)
      write(log, logKey)
      guard let orders = read(ScreenOrders.self, ordersKey) else { return (.nothing, nil) }
      var watch = read(LimitWatch.self, watchKey) ?? LimitWatch()
      let step = watch.opened(used: log.used(on: ScreenLog.day(now.date)), orders: orders, at: now.date)
      write(watch, watchKey)
      return (step, orders)
    }
    takeBack()
    guard let orders else { return false }
    switch step {
    case .nothing:
      return false
    case .later(let seconds):
      // Nothing of ours runs while you scroll, so the warning is left waiting; closing the app takes it back.
      await warn(orders.title, orders.line(1, app: app), after: seconds)
      return false
    case .now(let warning):
      await warn(orders.title, orders.line(warning, app: app), after: nil)
      return true
    }
  }

  public func closed() {
    change { log, now in log.closed(now) }
  }

  /// Minutes counted so far, as JSON. JavaScript only asks with this app in front, so no other one is.
  func screen() -> String {
    change { log, now in log.finish(now) }
    let log = queue.sync { read(ScreenLog.self, logKey) ?? ScreenLog() }
    let report = Report(days: log.days, heard: log.heard.mapValues { ($0.timeIntervalSince1970 * 1000).rounded() })
    return (try? JSONEncoder().encode(report)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
  }

  func setOrders(_ json: String) {
    queue.sync { store.set(Data(json.utf8), forKey: ordersKey) }
  }

  private struct Report: Encodable {
    let days: [String: [String: Double]]
    let heard: [String: Double]
  }

  private func change(_ what: (inout ScreenLog, ScreenLog.Moment) -> Void) {
    queue.sync {
      let now = ScreenLog.Moment.now
      var log = read(ScreenLog.self, logKey) ?? ScreenLog()
      what(&log, now)
      write(log, logKey)
      // Still in an app: that was the late close of the one before, and the warning goes on waiting.
      guard log.running == nil else { return }
      takeBack()
      var watch = read(LimitWatch.self, watchKey) ?? LimitWatch()
      watch.settle(now.date)
      write(watch, watchKey)
    }
  }

  private func takeBack() {
    UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [warningId])
  }

  private func warn(_ title: String, _ body: String, after seconds: TimeInterval?) async {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    // Read by features/reminders.js when it is tapped.
    content.userInfo = ["open": "today"]
    let trigger = seconds.map { UNTimeIntervalNotificationTrigger(timeInterval: max(1, $0), repeats: false) }
    try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: warningId, content: content, trigger: trigger))
  }

  // MARK: - Payments

  public func spent(_ amount: String, at place: String, with card: String = "") {
    let id = UUID().uuidString
    let at = (Date().timeIntervalSince1970 * 1000).rounded()
    let spend: [String: Any] = ["id": id, "at": at, "amount": amount, "place": place, "card": card]
    guard let data = try? JSONSerialization.data(withJSONObject: spend), let json = String(data: data, encoding: .utf8) else { return }
    queue.sync { spends.append([id, json]) }
    DispatchQueue.main.async { self.onNews?() }
  }

  /// The payments that came in, oldest first, as JSON. They stay until `forget` says they are logged.
  func waitingSpends() -> [String] {
    queue.sync { spends.map { $0[1] } }
  }

  func forget(_ ids: [String]) {
    queue.sync { spends.removeAll { ids.contains($0[0]) } }
  }

  /// Pairs of id and JSON, kept across launches.
  private var spends: [[String]] {
    get { store.array(forKey: spendsKey) as? [[String]] ?? [] }
    set { store.set(newValue, forKey: spendsKey) }
  }

  // MARK: - Transfers

  /// The words of a notification. One without a number in it has no money in it, so it isn't kept.
  public func heard(_ title: String, _ message: String) {
    let blank = (title + message).allSatisfy(\.isWhitespace) // the automation was run by hand
    guard blank || (title + message).contains(where: \.isNumber) else { return }
    let id = UUID().uuidString
    let at = (Date().timeIntervalSince1970 * 1000).rounded()
    let note: [String: Any] = ["id": id, "at": at, "title": title, "message": message]
    guard let data = try? JSONSerialization.data(withJSONObject: note), let json = String(data: data, encoding: .utf8) else { return }
    queue.sync { notes.append([id, json]) }
    DispatchQueue.main.async { self.onNews?() }
  }

  /// Oldest first, as JSON. They stay until the app has read them.
  func waitingNotes() -> [String] {
    queue.sync { notes.map { $0[1] } }
  }

  func forgetNotes(_ ids: [String]) {
    queue.sync { notes.removeAll { ids.contains($0[0]) } }
  }

  private var notes: [[String]] {
    get { store.array(forKey: notesKey) as? [[String]] ?? [] }
    set { store.set(newValue, forKey: notesKey) }
  }

  // MARK: - Habits

  public func habitNames() -> [String] {
    queue.sync { store.stringArray(forKey: habitsKey) ?? [] }
  }

  func setHabits(_ names: [String]) {
    queue.sync { store.set(names, forKey: habitsKey) }
  }

  /// `day`: the one a reminder was for, when its button did it.
  public func done(_ habit: String, day: String? = nil) {
    let id = UUID().uuidString
    let at = (Date().timeIntervalSince1970 * 1000).rounded()
    var tick: [String: Any] = ["id": id, "at": at, "habit": habit]
    if let day { tick["day"] = day }
    guard let data = try? JSONSerialization.data(withJSONObject: tick), let json = String(data: data, encoding: .utf8) else { return }
    queue.sync { ticks.append([id, json]) }
    DispatchQueue.main.async { self.onNews?() }
  }

  /// What was ticked, oldest first, as JSON. It stays until `forgetTicks` says it is in the app.
  func waitingTicks() -> [String] {
    queue.sync { ticks.map { $0[1] } }
  }

  func forgetTicks(_ ids: [String]) {
    queue.sync { ticks.removeAll { ids.contains($0[0]) } }
  }

  // MARK: - Buttons on reminders

  /// What was pressed that isn't a tick: "bed", "haircut" or, for some habits, "later" and "skip".
  func answered(_ kind: String, habits: [String] = [], day: String? = nil) {
    let id = UUID().uuidString
    let at = (Date().timeIntervalSince1970 * 1000).rounded()
    var answer: [String: Any] = ["id": id, "at": at, "kind": kind]
    if !habits.isEmpty { answer["habits"] = habits }
    if let day { answer["day"] = day }
    guard let data = try? JSONSerialization.data(withJSONObject: answer), let json = String(data: data, encoding: .utf8) else { return }
    queue.sync { answers.append([id, json]) }
    DispatchQueue.main.async { self.onNews?() }
  }

  func waitingAnswers() -> [String] {
    queue.sync { answers.map { $0[1] } }
  }

  func forgetAnswers(_ ids: [String]) {
    queue.sync { answers.removeAll { ids.contains($0[0]) } }
  }

  private var answers: [[String]] {
    get { store.array(forKey: answersKey) as? [[String]] ?? [] }
    set { store.set(newValue, forKey: answersKey) }
  }

  private var ticks: [[String]] {
    get { store.array(forKey: ticksKey) as? [[String]] ?? [] }
    set { store.set(newValue, forKey: ticksKey) }
  }

  // MARK: - Workouts

  /// A workout began on the watch. JavaScript opens the one here as soon as this app is in front; until then a
  /// notification leads to it, unless that day has its workout already.
  public func workoutStarted() async {
    let now = Date()
    queue.sync { store.set((now.timeIntervalSince1970 * 1000).rounded(), forKey: startKey) }
    let inFront = await MainActor.run { () -> Bool in
      guard UIApplication.shared.applicationState == .active else { return false }
      self.onNews?()
      return true
    }
    if inFront { return }
    let next = queue.sync { read(NextWorkout.self, nextKey) }
    if next?.busy == ScreenLog.day(now) { return }
    let content = UNMutableNotificationContent()
    content.title = "🏋️ \(next?.name ?? "Workout") is ready"
    content.body = "Tap to type your weights."
    // Read by features/reminders.js when it is tapped.
    content.userInfo = ["open": "workout"]
    try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: startId, content: content, trigger: nil))
  }

  /// When it began, in milliseconds, or 0. Taken once, and its notification has done its job.
  func takeWorkoutStart() -> Double {
    let at = queue.sync { () -> Double in
      let at = store.double(forKey: startKey)
      store.removeObject(forKey: startKey)
      return at
    }
    if at > 0 { UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [startId]) }
    return at
  }

  func setNextWorkout(_ json: String) {
    queue.sync { store.set(Data(json.utf8), forKey: nextKey) }
  }

  private struct NextWorkout: Decodable {
    let name: String
    let busy: String?
  }

  // MARK: - Storage

  private func read<T: Decodable>(_ type: T.Type, _ key: String) -> T? {
    store.data(forKey: key).flatMap { try? JSONDecoder().decode(type, from: $0) }
  }

  private func write<T: Encodable>(_ value: T, _ key: String) {
    if let data = try? JSONEncoder().encode(value) { store.set(data, forKey: key) }
  }
}
