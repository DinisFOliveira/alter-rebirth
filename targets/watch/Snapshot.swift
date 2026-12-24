import SwiftUI

/// What the iPhone sends (features/watchData.js), already worded: almost nothing is worked out here.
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
    let amounts: [Double]
    var id: String { key }
  }

  struct Money: Codable {
    let title: String
    let figure: String
    let over: Bool
    let categories: [Category]
  }

  struct Water: Codable {
    let ml: Int
    /// 0 when there is none.
    let goal: Int
  }

  struct WorkoutSet: Codable, Identifiable {
    let key: String
    /// Where it is: the exercise and the set, both from 0.
    let ex: Int
    let set: Int
    let name: String
    let label: String
    let load: String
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
  let workout: Workout?
}

enum Theme {
  static let accent = Color(hex: "#3D7BFF")
  static let done = Color(hex: "#2BD9A6")
  static let water = Color(hex: "#4FC3F7")
  static let gold = Color(hex: "#FFE7A3")
  static let night = Color(hex: "#090C20")
  static let card = Color.white.opacity(0.12)
}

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

/// "€5", "€3.50".
func euros(_ value: Double) -> String {
  value == value.rounded() ? "€\(Int(value))" : String(format: "€%.2f", value)
}

/// "750 ml", "1.25 L".
func litres(_ ml: Int) -> String {
  ml < 1000 ? "\(ml) ml" : "\((Double(ml) / 1000).formatted(.number.precision(.fractionLength(0...2)))) L"
}
