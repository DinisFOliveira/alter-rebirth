import ExpoModulesCore
import UIKit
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
  private let doneKey = "watch-link.done"
  private var context: [String: Any]?
  private var picture: (name: String, file: URL)?

  func start() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func send(_ json: String, _ done: [String]) {
    queue.async {
      self.waiting.removeAll { done.contains($0[0]) }
      // JavaScript forgets what it did when the app closes, but the watch may not have heard it yet.
      let before = self.store.stringArray(forKey: self.doneKey) ?? []
      let all = Array((before.filter { !done.contains($0) } + done).suffix(200))
      self.store.set(all, forKey: self.doneKey)
      self.context = ["json": json, "done": all]
      self.push()
    }
  }

  func sendPicture(_ name: String, _ file: URL) {
    queue.async {
      self.picture = (name, file)
      self.pushPicture()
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

  /// The watch's session, once its app is there to hear.
  private var ready: WCSession? {
    guard WCSession.isSupported() else { return nil }
    let session = WCSession.default
    return session.activationState == .activated && session.isPaired && session.isWatchAppInstalled ? session : nil
  }

  private func push() {
    guard let session = ready, var context else { return }
    // The same context twice is never delivered, and a watch app just installed again has none.
    context["at"] = Date().timeIntervalSince1970
    try? session.updateApplicationContext(context)
    // With something of ours on the watch face it can't wait until the watch app is opened. iOS allows 50 of these a day.
    if session.isComplicationEnabled, session.remainingComplicationUserInfoTransfers > 0 {
      session.transferCurrentComplicationUserInfo(context)
    }
  }

  /// Once for each picture. The mark is in the watch's own folder, which iOS empties when the watch app is removed.
  private func pushPicture() {
    guard let session = ready, let picture, let mark = session.watchDirectoryURL?.appendingPathComponent("picture.txt") else { return }
    if (try? String(contentsOf: mark, encoding: .utf8)) == picture.name { return }
    if session.outstandingFileTransfers.contains(where: { $0.file.metadata?["picture"] as? String == picture.name }) { return }
    guard let file = small(picture.file) else { return }
    session.transferFile(file, metadata: ["picture": picture.name])
  }

  /// As big as the watch shows it, and in a format it reads (the app's pictures are WebP).
  private func small(_ file: URL) -> URL? {
    guard let image = UIImage(contentsOfFile: file.path) else { return nil }
    let size = CGSize(width: 240, height: 240 * image.size.height / image.size.width)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let png = UIGraphicsImageRenderer(size: size, format: format).pngData { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
    let small = FileManager.default.temporaryDirectory.appendingPathComponent("watch-picture.png")
    return (try? png.write(to: small)) == nil ? nil : small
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
      self.store.set(Array(seen.suffix(300)), forKey: self.seenKey)
      self.waiting.append([id, json])
      DispatchQueue.main.async { self.onAction?() }
    }
  }

  private func pushAll() {
    queue.async {
      self.push()
      self.pushPicture()
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    pushAll()
  }

  func session(_ session: WCSession, didFinish transfer: WCSessionFileTransfer, error: Error?) {
    guard error == nil, let name = transfer.file.metadata?["picture"] as? String,
      let mark = session.watchDirectoryURL?.appendingPathComponent("picture.txt")
    else { return }
    try? name.write(to: mark, atomically: true, encoding: .utf8)
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  /// You moved to another watch.
  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    pushAll()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    receive(message)
    replyHandler(["ok": true])
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
    receive(userInfo)
  }
}

/// The watch can wake the app up in the background, where JavaScript may never start: it has to be heard from the
/// first moment, or what was done there is lost.
public class WatchLinkAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchBridge.shared.start()
    return true
  }
}

public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")

    Events("onAction")

    OnCreate {
      WatchBridge.shared.onAction = { [weak self] in self?.sendEvent("onAction") }
    }

    // What the watch shows, and the ids of its actions that are already in it.
    Function("send") { (json: String, done: [String]) in
      WatchBridge.shared.send(json, done)
    }

    // The alter's picture, by a name that changes with it.
    Function("sendPicture") { (name: String, file: URL) in
      WatchBridge.shared.sendPicture(name, file)
    }

    Function("takeActions") { () -> [String] in
      WatchBridge.shared.take()
    }
  }
}
