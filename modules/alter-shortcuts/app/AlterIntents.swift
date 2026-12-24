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

  // Text, as Shortcuts writes it ("€4.50"): the app reads it like the ones that come in by link.
  @Parameter(title: "Amount")
  var amount: String

  @Parameter(title: "Place")
  var place: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Log \(\.$amount) at \(\.$place)")
  }

  func perform() async throws -> some IntentResult {
    ShortcutsBridge.shared.spent(amount, at: place ?? "")
    return .result()
  }
}
