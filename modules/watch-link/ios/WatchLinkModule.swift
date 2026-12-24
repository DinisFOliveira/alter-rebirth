import ExpoModulesCore
import WatchConnectivity

/// The iPhone's side of the watch app (targets/watch). It lives as long as the app and keeps what comes in
/// until JavaScript takes it: the watch can wake the app up before JavaScript is ready.
final class WatchBridge: NSObject, WCSessionDelegate {
  static let shared = WatchBridge()
  var onAction: (() -> Void)?

  private let queue = DispatchQueue(label: "watch-link")
  private let store = UserDefaults.standard
  private let waitingKey = "watch-link.waiting"
  private let seenKey = "watch-link.seen"
  private var context: [String: Any]?

  func start() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func send(_ json: String, _ done: [String]) {
    queue.async {
      self.waiting.removeAll { done.contains($0[0]) }
      self.context = ["json": json, "done": done]
      self.push()
    }
  }

  /// The actions that came in, oldest first, as JSON. They stay until `send` says they are done.
  func take() -> [String] {
    queue.sync { waiting.map { $0[1] } }
  }

  /// Pairs of id and JSON, kept across launches.
  private var waiting: [[String]] {
    get { store.array(forKey: waitingKey) as? [[String]] ?? [] }
    set { store.set(newValue, forKey: waitingKey) }
  }

  private func push() {
    let session = WCSession.default
    guard let context, session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    try? session.updateApplicationContext(context)
  }

  private func receive(_ action: [String: Any]) {
    guard let id = action["id"] as? String, let data = try? JSONSerialization.data(withJSONObject: action),
      let json = String(data: data, encoding: .utf8)
    else { return }
    queue.async {
      // The same action can come twice, when the watch wasn't sure the first one arrived.
      var seen = self.store.stringArray(forKey: self.seenKey) ?? []
      if seen.contains(id) { return }
      seen.append(id)
      self.store.set(Array(seen.suffix(100)), forKey: self.seenKey)
      self.waiting.append([id, json])
      DispatchQueue.main.async { self.onAction?() }
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    queue.async { self.push() }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  /// You moved to another watch.
  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    queue.async { self.push() }
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    receive(message)
    replyHandler(["ok": true])
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
    receive(userInfo)
  }
}

public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")

    Events("onAction")

    OnCreate {
      WatchBridge.shared.onAction = { [weak self] in self?.sendEvent("onAction") }
      WatchBridge.shared.start()
    }

    // What the watch shows, and the ids of its actions that are already in it.
    Function("send") { (json: String, done: [String]) in
      WatchBridge.shared.send(json, done)
    }

    Function("takeActions") { () -> [String] in
      WatchBridge.shared.take()
    }
  }
}
