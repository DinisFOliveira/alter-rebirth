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
