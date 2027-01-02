import ExpoModulesCore
import UIKit

public class AlterRaceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AlterRace")

    // What to look for while the app is closed (raceOrders in features/raceOrders.js), or null, and the key of your group.
    Function("setOrders") { (json: String?, key: String?) in
      RaceWatch.shared.set(json, key: key)
    }

    // After every waiting notification was cancelled.
    Function("hold") {
      RaceWatch.shared.hold()
    }
  }
}

public class RaceSubscriber: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    RaceWatch.shared.register()
    return true
  }
}

public class CleanExit: ExpoAppDelegateSubscriber {
  public func applicationWillTerminate(_ application: UIApplication) {
    if ["old", "slow"].contains(ProcessInfo.processInfo.environment["CLOSE"]) { return }
    _exit(0)
  }
}

public class CloseCheck: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    let said = ProcessInfo.processInfo.environment
    guard let way = said["CLOSE"], let file = said["CLOSE_FILE"], let after = said["CLOSE_AFTER"].flatMap(Double.init) else { return true }
    let note: @Sendable (String) -> Void = { line in
      guard let out = FileHandle(forWritingAtPath: file) else { return }
      out.seekToEndOfFile()
      out.write(Data((line + "\n").utf8))
      try? out.close()
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + after) {
      note("closing")
      if way == "boom" { UnsafeMutablePointer<Int>(bitPattern: 0x5555)!.pointee = 1 }
      NotificationCenter.default.addObserver(forName: UIApplication.willTerminateNotification, object: nil, queue: nil) { _ in
        note("notification")
        if way != "old" { usleep(120_000) }
        note("end")
      }
      UIApplication.shared.perform(Selector(("_terminateWithStatus:")), with: nil)
    }
    return true
  }
}
