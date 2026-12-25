import ExpoModulesCore
import ExpoNotifications
import UserNotifications

/// The buttons on a reminder ("Did it", "In an hour", "Not today"). With the app closed iOS only wakes the native part, for a
/// moment, and React Native starts with the first window: so what can't wait is done here, the answer is written down, and
/// features/notifyAnswers.js reads it later. The app plans every reminder again when it opens.
final class AnswerKeeper: NotificationDelegate {
  static let shared = AnswerKeeper()

  func didReceive(_ response: UNNotificationResponse, completionHandler: @escaping () -> Void) -> Bool {
    let content = response.notification.request.content
    let habits = Self.habits(in: content.userInfo)
    let day = content.userInfo["day"] as? String
    switch response.actionIdentifier {
    case "done":
      if habits.isEmpty {
        ShortcutsBridge.shared.answered(content.categoryIdentifier)
      } else {
        habits.forEach { ShortcutsBridge.shared.done($0, day: day) }
        silence(habits, day)
      }
    case "later":
      ShortcutsBridge.shared.answered("later", habits: habits, day: day)
      comeBack(content)
    case "skip":
      ShortcutsBridge.shared.answered("skip", habits: habits, day: day)
      silence(habits, day)
    default:
      // Opening the notification itself is JavaScript's (features/reminders.js).
      return false
    }
    // The notification center's manager calls the completion handler itself.
    return true
  }

  /// The habits a reminder is about. The ones planned before there could be several say it with a single name.
  private static func habits(in info: [AnyHashable: Any]) -> [String] {
    info["habits"] as? [String] ?? (info["habit"] as? String).map { [$0] } ?? []
  }

  /// The same reminder in an hour, or just before the day ends (laterAt in features/notifyAnswers.js does the same sum).
  private func comeBack(_ content: UNNotificationContent) {
    let now = Date()
    guard let end = Calendar.current.date(bySettingHour: 23, minute: 55, second: 0, of: now) else { return }
    let wait = min(3600, end.timeIntervalSince(now))
    guard wait >= 300, let again = content.mutableCopy() as? UNMutableNotificationContent else { return }
    // Pressed the next morning, it is about today.
    again.userInfo["day"] = ScreenLog.day(now)
    let task = Borrowed()
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: again, trigger: trigger)) { _ in task.end() }
  }

  /// What was still going to ask for them that day goes, and the check at the end of the day leaves them out.
  private func silence(_ habits: [String], _ day: String?) {
    let center = UNUserNotificationCenter.current()
    let task = Borrowed()
    center.getPendingNotificationRequests { waiting in
      for request in waiting where request.content.userInfo["day"] as? String == day {
        let info = request.content.userInfo
        guard let left = info["left"] as? [String] else {
          let mine = Self.habits(in: info)
          if !mine.isEmpty, mine.allSatisfy(habits.contains) { center.removePendingNotificationRequests(withIdentifiers: [request.identifier]) }
          continue
        }
        let rest = left.filter { !habits.contains($0) }
        if rest.count == left.count { continue }
        // An interval counts again from now when it is set again, so the hour comes along in the reminder.
        guard !rest.isEmpty, let at = info["at"] as? Double, at / 1000 > Date().timeIntervalSince1970 + 1,
          let check = request.content.mutableCopy() as? UNMutableNotificationContent
        else {
          center.removePendingNotificationRequests(withIdentifiers: [request.identifier])
          continue
        }
        check.body = "Still to do: \(rest.joined(separator: ", "))."
        check.categoryIdentifier = ""
        check.userInfo["left"] = rest
        check.userInfo["habits"] = nil
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: at / 1000 - Date().timeIntervalSince1970, repeats: false)
        center.add(UNNotificationRequest(identifier: request.identifier, content: check, trigger: trigger))
      }
      task.end()
    }
  }
}

/// A few seconds more from iOS, which stops the app as soon as the button is answered.
private final class Borrowed: Sendable {
  private let done = DispatchSemaphore(value: 0)

  init() {
    ProcessInfo.processInfo.performExpiringActivity(withReason: "reminder-answer") { [done] expired in
      if expired { done.signal() } else { _ = done.wait(timeout: .now() + 10) }
    }
  }

  func end() { done.signal() }
}

/// Listens from the first moment of the launch, also when a button is what started the app.
public class NotificationAnswersSubscriber: ExpoAppDelegateSubscriber {
  public func subscriberDidRegister() {
    NotificationCenterManager.shared.addDelegate(AnswerKeeper.shared)
  }
}
