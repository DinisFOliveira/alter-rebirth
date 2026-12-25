import ExpoModulesCore
import UIKit

public class AlterRaceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AlterRace")

    // What to look for while the app is closed (raceOrders in features/raceOrders.js) and the key of your group, or two nulls.
    Function("setOrders") { (json: String?, key: String?) in
      RaceWatch.shared.set(json, key: key)
    }
  }
}

public class RaceSubscriber: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    RaceWatch.shared.register()
    return true
  }

  public func applicationDidEnterBackground(_ application: UIApplication) {
    RaceWatch.shared.plan()
  }
}
