import ExpoModulesCore
import ExpoNotifications
import UserNotifications

/// The button on a reminder ("Did it"). With the app closed iOS only wakes the native part, for a moment, and React
/// Native starts with the first window: so the answer is written down here, and features/notifyAnswers.js reads it later.
final class AnswerKeeper: NotificationDelegate {
  static let shared = AnswerKeeper()

  func didReceive(_ response: UNNotificationResponse, completionHandler: @escaping () -> Void) -> Bool {
    // Opening the notification itself is JavaScript's (features/reminders.js).
    guard response.actionIdentifier == "done" else { return false }
    let content = response.notification.request.content
    if content.categoryIdentifier == "habit" {
      guard let habit = content.userInfo["habit"] as? String else { return false }
      let day = content.userInfo["day"] as? String
      ShortcutsBridge.shared.done(habit, day: day)
      silence(habit, day)
    } else {
      ShortcutsBridge.shared.answered(content.categoryIdentifier)
    }
    // The notification center's manager calls the completion handler itself.
    return true
  }

  /// What was still going to ask for it that day. The app plans the rest again when it opens.
  private func silence(_ habit: String, _ day: String?) {
    let center = UNUserNotificationCenter.current()
    center.getPendingNotificationRequests { waiting in
      let same = waiting.filter { $0.content.userInfo["habit"] as? String == habit && $0.content.userInfo["day"] as? String == day }
      center.removePendingNotificationRequests(withIdentifiers: same.map(\.identifier))
    }
  }
}

/// Listens from the first moment of the launch, also when a button is what started the app.
public class NotificationAnswersSubscriber: ExpoAppDelegateSubscriber {
  public func subscriberDidRegister() {
    NotificationCenterManager.shared.addDelegate(AnswerKeeper.shared)
  }
}
