import SwiftUI
import WatchKit

/// What the iPhone sends (features/watchData.js), already worded: almost nothing is worked out here.
/// What is newer than the first builds is optional: what this watch saved before the update has none of it.
struct Snapshot: Codable {
  struct Habit: Codable, Identifiable {
    /// The habit's id, or "id:part" for one half of a habit done in parts.
    let key: String
    let emoji: String
    let name: String
    let done: Bool
    let core: Bool
    let weekly: Bool
    let evening: Bool
    var id: String { key }
  }

  struct Alter: Codable {
    /// What it says while something is missing ({habit} is its name), and when nothing is.
    let todo: [String]
    let done: [String]
    let color: String
    /// Which picture it is wearing. The picture itself comes in a file of its own.
    let picture: String
    let label: String
  }

  struct Category: Codable, Identifiable {
    let key: String
    let emoji: String
    let label: String
    var id: String { key }
  }

  /// Something you spent lately, to log again.
  struct Again: Codable, Identifiable {
    let cents: Int
    let cat: String
    let emoji: String
    let label: String
    /// Where it was, when you wrote it.
    let note: String?
    var id: String { "\(cents) \(cat) \(label)" }
  }

  /// In whole cents.
  struct Money: Codable {
    let spent: Int?
    /// What today can still spend; under zero when it is over. Missing without a budget.
    let left: Int?
    let categories: [Category]
    let again: [Again]?
  }

  struct Water: Codable {
    let ml: Int
    /// 0 when there is none.
    let goal: Int
  }

  /// Calories left and macros eaten, as the iPhone's Today widget says them.
  struct Food: Codable {
    struct Macro: Codable, Identifiable {
      let label: String
      /// The grams you ate.
      let amount: String
      /// How much of the day's goal that is; 0 without one.
      let part: Double
      let color: String
      var id: String { label }
    }

    let figure: String
    let caption: String
    /// How much of the day's calories you ate: more than 1 when it is over.
    let part: Double
    let color: String
    let macros: [Macro]

    var spoken: String {
      "\(figure) \(caption). " + macros.map { "\($0.label) \($0.amount) grams" }.joined(separator: ", ")
    }

    /// A new day the iPhone hasn't said anything about yet.
    var unknown: Food {
      Food(figure: "–", caption: "kcal left", part: 0, color: "#5F9DF7", macros: macros.map { Macro(label: $0.label, amount: "0", part: 0, color: $0.color) })
    }
  }

  /// The habit that asks for a number, and your last weight.
  struct Weigh: Codable {
    let key: String
    let kg: Double
    /// You gave today's already.
    let today: Bool?
  }

  /// How long your focus is, in minutes, and the one running on the iPhone: in milliseconds, 0 without one.
  struct Focus: Codable {
    let minutes: Double
    let from: Double
    let ends: Double
  }

  struct WorkoutSet: Codable, Identifiable {
    let key: String
    /// Where it is: the exercise and the set, both from 0.
    let ex: Int
    let set: Int
    let name: String
    let label: String
    let load: String
    /// The weight in `load`, and how much one tap changes it. Missing when there is none.
    let kg: Double?
    let step: Double?
    /// It may have no weight at all: an exercise of your own, the first time.
    let bare: Bool?
    let reps: Int
    let unit: String
    /// Seconds of rest after it.
    let rest: Int
    var id: String { key }
  }

  struct Workout: Codable {
    let day: String
    let title: String
    /// Times are in milliseconds, as JavaScript has them. After `until` nobody is training any more.
    let until: Double
    /// When the rest running on the iPhone is over, or 0.
    let rest: Double
    /// The exercise you're on.
    let at: Int
    let done: Int
    /// Only the ones still to do.
    let sets: [WorkoutSet]
  }

  /// "2026-12-23": yesterday's habits are not today's.
  let day: String
  let habits: [Habit]
  let alter: Alter
  let money: Money
  let water: Water?
  let food: Food?
  let workout: Workout?
  let weigh: Weigh?
  let focus: Focus?
}

enum Theme {
  static let accent = Color(hex: "#3D7BFF")
  static let done = Color(hex: "#2BD9A6")
  static let water = Color(hex: "#4FC3F7")
  static let gold = Color(hex: "#FFE7A3")
  static let night = Color(hex: "#090C20")
  static let card = Color.white.opacity(0.14)
}

/// The 40 and 41 mm ones, where everything has to be a little smaller.
let isSmall = WKInterfaceDevice.current().screenBounds.width < 180

extension Color {
  /// "#RRGGBB"; white when it is anything else.
  init(hex: String) {
    let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
    guard digits.count == 6, let value = UInt32(digits, radix: 16) else {
      self = .white
      return
    }
    self.init(
      red: Double((value >> 16) & 0xFF) / 255,
      green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255)
  }
}

// These don't follow the watch's language: the app writes "€12.50" and "1.25 L" everywhere, with a point.

/// "€5", "€12.50": from whole cents.
func euros(_ cents: Int) -> String {
  let whole = abs(cents) / 100
  let rest = abs(cents) % 100
  let sign = cents < 0 ? "-" : ""
  return rest == 0 ? "\(sign)€\(whole)" : "\(sign)€\(whole).\(rest < 10 ? "0" : "")\(rest)"
}

/// "€8", never under zero: for what is left, where the cents don't matter.
func wholeEuros(_ cents: Int) -> String { "€\((abs(cents) + 50) / 100)" }

/// "750 ml", "1.25 L".
func litres(_ ml: Int) -> String {
  ml < 1000 ? "\(ml) ml" : "\(short((Double(ml) / 10).rounded() / 100)) L"
}

/// "78.0": a weight always has its tenth. In tenths of a kilo.
func kilos(_ tenths: Int) -> String { "\(tenths / 10).\(tenths % 10)" }

/// "67.5", "70": no zeros that say nothing.
func short(_ number: Double) -> String { String(format: "%g", number) }
