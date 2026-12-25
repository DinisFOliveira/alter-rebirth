import BackgroundTasks
import Foundation
import Security
import UserNotifications

/// Asks the leaderboard's server while the app is closed. iOS decides when: from about half an hour to a few hours, more often
/// for an app you open a lot, and never after you swiped it away in the app switcher.
final class RaceWatch: @unchecked Sendable {
  static let shared = RaceWatch()
  /// Also in app.json, under BGTaskSchedulerPermittedIdentifiers.
  static let task = "com.kkiy.alterrebirth.race"
  private static let pause: TimeInterval = 20 * 60
  private static let note = "race"

  private let lock = NSLock()
  private let defaults = UserDefaults.standard

  // MARK: What the app says

  /// Nil: nothing to look for any more.
  func set(_ orders: String?, key: String?) {
    lock.withLock {
      guard let orders, let key else {
        defaults.removeObject(forKey: "race.orders")
        defaults.removeObject(forKey: "race.notes")
        Key.forget()
        return
      }
      defaults.set(orders, forKey: "race.orders")
      Key.save(key)
    }
    if orders == nil { BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: Self.task) }
  }

  private func orders() -> (RaceOrders, String)? {
    lock.withLock {
      guard let json = defaults.string(forKey: "race.orders"), let key = Key.read(), let orders = try? JSONDecoder().decode(RaceOrders.self, from: Data(json.utf8)) else { return nil }
      return (orders, key)
    }
  }

  // MARK: While the app is closed

  /// Before the app has finished launching, or iOS refuses it.
  func register() {
    BGTaskScheduler.shared.register(forTaskWithIdentifier: Self.task, using: nil) { task in
      self.plan()
      let work = Task {
        let fine = await self.look()
        task.setTaskCompleted(success: fine)
      }
      task.expirationHandler = { work.cancel() }
    }
  }

  func plan() {
    guard orders() != nil else { return }
    let request = BGAppRefreshTaskRequest(identifier: Self.task)
    request.earliestBeginDate = Date(timeIntervalSinceNow: Self.pause)
    try? BGTaskScheduler.shared.submit(request)
  }

  private func look() async -> Bool {
    guard let (orders, key) = orders(), let url = URL(string: orders.url) else { return true }
    var request = URLRequest(url: url, timeoutInterval: 15)
    request.httpMethod = "POST"
    request.httpBody = Data(orders.body.utf8)
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
    guard let (data, response) = try? await URLSession.shared.data(for: request), let status = (response as? HTTPURLResponse)?.statusCode else { return false }
    // Out of the group: the app finds out by itself when it opens.
    if status == 401 { set(nil, key: nil) }
    guard status == 200, let answer = try? JSONDecoder().decode(RaceAnswer.self, from: data) else { return false }
    guard let news = told(orders, answer.members) else { return true }
    let content = UNMutableNotificationContent()
    content.title = news.title
    content.body = news.body
    content.sound = .default
    content.userInfo = ["open": "friends"]
    let trigger = news.at.map { UNTimeIntervalNotificationTrigger(timeInterval: max(1, $0.timeIntervalSinceNow), repeats: false) }
    try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Self.note, content: content, trigger: trigger))
    return true
  }

  private func told(_ orders: RaceOrders, _ members: [RaceAnswer.Member]) -> RaceNews? {
    lock.withLock {
      var notes = defaults.data(forKey: "race.notes").flatMap { try? JSONDecoder().decode(RaceNotes.self, from: $0) } ?? RaceNotes()
      let news = Race.news(orders, members, &notes, now: Date())
      defaults.set(try? JSONEncoder().encode(notes), forKey: "race.notes")
      return news
    }
  }
}

/// The key of your group. In the Keychain, where it can be read with the iPhone locked once it was unlocked since it was turned on.
private enum Key {
  private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "alter-race", kSecAttrAccount: "group"]

  static func save(_ key: String) {
    if read() == key { return }
    forget()
    SecItemAdd(item.merging([kSecValueData: Data(key.utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
  }

  static func read() -> String? {
    var found: CFTypeRef?
    guard SecItemCopyMatching(item.merging([kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 } as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
    return String(data: data, encoding: .utf8)
  }

  static func forget() { SecItemDelete(item as CFDictionary) }
}
