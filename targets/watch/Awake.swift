import WatchKit

/// Keeps the app going with the arm down, for what lasts a minute or two: a breath to follow, a rest to count.
/// It needs "self-care" in WKBackgroundModes (Info.plist).
final class Awake: NSObject, WKExtendedRuntimeSessionDelegate {
  private var session: WKExtendedRuntimeSession?

  func start() {
    stop()
    let next = WKExtendedRuntimeSession()
    next.delegate = self
    next.start()
    session = next
  }

  func stop() {
    session?.invalidate()
    session = nil
  }

  func extendedRuntimeSessionDidStart(_ session: WKExtendedRuntimeSession) {}

  func extendedRuntimeSessionWillExpire(_ session: WKExtendedRuntimeSession) {}

  func extendedRuntimeSession(
    _ session: WKExtendedRuntimeSession, didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?
  ) {}
}
