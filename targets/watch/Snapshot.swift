import SwiftUI

/// What the iPhone sends (features/watchData.js), already worded. Nothing is worked out here.
struct Snapshot: Codable {
  struct Habit: Codable, Identifiable {
    /// The habit's id, or "id:part" for one half of a habit done in parts.
    let key: String
    let emoji: String
    let name: String
    let done: Bool
    let core: Bool
    let weekly: Bool
    var id: String { key }
  }

  struct Group: Codable, Identifiable {
    let title: String
    let habits: [Habit]
    var id: String { title }
  }

  struct Alter: Codable {
    let name: String
    let stage: String
    let level: Int
    /// How far into the level, 0 to 1.
    let part: Double
    let xp: String
    let color: String
    let streak: Int
  }

  struct Money: Codable {
    let title: String
    let figure: String
    let caption: String
    let over: Bool
    let categories: [Category]
  }

  struct Category: Codable, Identifiable {
    let key: String
    let emoji: String
    let label: String
    var id: String { key }
  }

  struct Food: Codable {
    let figure: String
    let caption: String
    let part: Double
  }

  /// "2026-12-23": yesterday's habits are not today's.
  let day: String
  let groups: [Group]
  let alter: Alter
  let money: Money
  let food: Food
}

enum Theme {
  static let accent = Color(hex: "#3D7BFF")
  static let done = Color(hex: "#2BD9A6")
  static let fire = Color(hex: "#FF9F43")
  static let card = Color.white.opacity(0.1)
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
