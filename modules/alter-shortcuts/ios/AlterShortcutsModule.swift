import ExpoModulesCore

public class AlterShortcutsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AlterShortcuts")

    Events("onSpend")

    OnCreate {
      ShortcutsBridge.shared.onSpend = { [weak self] in self?.sendEvent("onSpend") }
    }

    // Seconds by day and app, and when each app was last heard from. Only ask with the app in front.
    Function("screen") { () -> String in
      ShortcutsBridge.shared.screen()
    }

    // The limit, how often to insist, and the words for it.
    Function("setOrders") { (json: String) in
      ShortcutsBridge.shared.setOrders(json)
    }

    Function("waitingSpends") { () -> [String] in
      ShortcutsBridge.shared.waitingSpends()
    }

    Function("forgetSpends") { (ids: [String]) in
      ShortcutsBridge.shared.forget(ids)
    }
  }
}
