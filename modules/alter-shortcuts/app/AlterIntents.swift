import AppIntents
internal import AlterShortcuts

// The actions Alter Rebirth adds to Apple's Shortcuts app. They run in the background: nothing opens, and
// JavaScript doesn't start. This file goes into the app's own target (see ../plugin.js), the rest is in ../ios.

/// For an automation that runs when one of the apps you want less of is opened.
struct AppOpenedIntent: AppIntent {
  static let title: LocalizedStringResource = "App opened"
  static let description = IntentDescription(
    "Counts the time in this app against your daily limit until App closed runs. Gives back Yes when you are over the limit and it is time to stop.",
    categoryName: "Screen time")

  // Plain text, so it takes the name from an automation as well as one you type.
  @Parameter(title: "App", description: "Shortcut Input, or the name of the app.")
  var app: String

  static var parameterSummary: some ParameterSummary {
    Summary("\(\.$app) opened")
  }

  func perform() async throws -> some IntentResult & ReturnsValue<Bool> {
    let stepIn = await ShortcutsBridge.shared.opened(app)
    return .result(value: stepIn)
  }
}

/// For an automation that runs when any of them is closed. It needs no name: only one can be on the screen.
struct AppClosedIntent: AppIntent {
  static let title: LocalizedStringResource = "App closed"
  static let description = IntentDescription(
    "Stops counting the time in the app that was open.",
    categoryName: "Screen time")

  static var parameterSummary: some ParameterSummary {
    Summary("App closed")
  }

  func perform() async throws -> some IntentResult {
    ShortcutsBridge.shared.closed()
    return .result()
  }
}

/// For an automation that runs when a workout starts on the Apple Watch.
struct WorkoutStartedIntent: AppIntent {
  static let title: LocalizedStringResource = "Workout started"
  static let description = IntentDescription(
    "Opens the next workout of your program, ready for your weights, and sends you a notification that leads to it.",
    categoryName: "Training")

  static var parameterSummary: some ParameterSummary {
    Summary("Workout started")
  }

  func perform() async throws -> some IntentResult {
    await ShortcutsBridge.shared.workoutStarted()
    return .result()
  }
}

/// For an automation that runs on every Apple Pay payment.
struct LogSpendIntent: AppIntent {
  static let title: LocalizedStringResource = "Log a spend"
  static let description = IntentDescription(
    "Keeps a payment for your money page, without opening the app.",
    categoryName: "Money")

  // Text, as Shortcuts writes it ("€4.50"): the app reads it like the ones that come in by link. Some banks don't
  // give it, and an action that needs it would stop there and ask: the app asks later. With nothing at all it is a try.
  @Parameter(title: "Amount")
  var amount: String?

  @Parameter(title: "Place")
  var place: String?

  // Its name says which account of yours paid. Automations from before this one leave it empty.
  @Parameter(title: "Card")
  var card: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Log \(\.$amount) at \(\.$place) with \(\.$card)")
  }

  func perform() async throws -> some IntentResult {
    ShortcutsBridge.shared.spent(amount ?? "", at: place ?? "", with: card ?? "")
    return .result()
  }
}

/// For an automation that runs when MB WAY sends a notification (iOS 27), and for a shortcut that reads its screen.
struct ReadTransferIntent: AppIntent {
  static let title: LocalizedStringResource = "Read a transfer"
  static let description = IntentDescription(
    "Finds the money you sent or received in the words of a notification or of a screen, without opening the app.",
    categoryName: "Money")

  @Parameter(title: "Title")
  var heading: String?

  @Parameter(title: "Message")
  var message: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Read \(\.$heading) \(\.$message)")
  }

  func perform() async throws -> some IntentResult {
    ShortcutsBridge.shared.heard(heading ?? "", message ?? "")
    return .result()
  }
}

/// The habits you have in the app, to pick one from. Plain text, so one you renamed can still be typed.
struct HabitNames: DynamicOptionsProvider {
  func results() async throws -> [String] {
    ShortcutsBridge.shared.habitNames()
  }
}

/// For an automation that runs when you touch a tag, stop an alarm or get somewhere.
struct HabitDoneIntent: AppIntent {
  static let title: LocalizedStringResource = "Habit done"
  static let description = IntentDescription(
    "Ticks a habit at this moment, without opening the app.",
    categoryName: "Habits")

  @Parameter(title: "Habit", optionsProvider: HabitNames())
  var habit: String

  static var parameterSummary: some ParameterSummary {
    Summary("Tick \(\.$habit)")
  }

  func perform() async throws -> some IntentResult {
    ShortcutsBridge.shared.done(habit)
    return .result()
  }
}
