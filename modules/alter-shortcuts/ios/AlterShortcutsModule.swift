import ExpoModulesCore

public class AlterShortcutsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AlterShortcuts")

    Events("onNews")

    OnCreate {
      ShortcutsBridge.shared.onNews = { [weak self] in self?.sendEvent("onNews") }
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

    // What MB WAY's notifications said (features/transferNotes.js).
    Function("waitingNotes") { () -> [String] in
      ShortcutsBridge.shared.waitingNotes()
    }

    Function("forgetNotes") { (ids: [String]) in
      ShortcutsBridge.shared.forgetNotes(ids)
    }

    // The habits the action "Habit done" lets you pick, and the ones it ticked while JavaScript wasn't there.
    Function("setHabits") { (names: [String]) in
      ShortcutsBridge.shared.setHabits(names)
    }

    Function("waitingTicks") { () -> [String] in
      ShortcutsBridge.shared.waitingTicks()
    }

    Function("forgetTicks") { (ids: [String]) in
      ShortcutsBridge.shared.forgetTicks(ids)
    }

    // The buttons on reminders that aren't a habit's (features/notifyAnswers.js).
    Function("waitingAnswers") { () -> [String] in
      ShortcutsBridge.shared.waitingAnswers()
    }

    Function("forgetAnswers") { (ids: [String]) in
      ShortcutsBridge.shared.forgetAnswers(ids)
    }

    // When a workout began on the watch, in milliseconds since 1970, or 0. It is only told once.
    Function("takeWorkoutStart") { () -> Double in
      ShortcutsBridge.shared.takeWorkoutStart()
    }

    // What the notification says (nextUp in features/workoutStart.js).
    Function("setNextWorkout") { (json: String) in
      ShortcutsBridge.shared.setNextWorkout(json)
    }
  }
}
