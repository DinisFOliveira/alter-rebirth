import SwiftUI
import WidgetKit

/// What the watch app left (PhoneLink.tellFace), as it stands on a given day.
struct Face: Equatable {
  /// Core habits done today, and how many there are.
  var done = 0
  var total = 0
  /// The first one missing, "💊 Creatine".
  var next: String?
  /// Cents still to spend today, under zero when it is over, and spent. Nil without a budget, or on a day the iPhone said nothing about.
  var left: Int?
  var spent: Int?

  var toGo: Int { max(0, total - done) }

  static let example = Face(done: 2, total: 5, next: "📖 Read", left: 1900, spent: 1250)

  static func saved(on date: Date) -> Face {
    read(UserDefaults(suiteName: "group.com.kkiy.alterrebirth")?.dictionary(forKey: "face"), on: date)
  }

  static func read(_ saved: [String: Any]?, on date: Date) -> Face {
    guard let saved else { return Face() }
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.calendar = Calendar(identifier: .gregorian)
    format.dateFormat = "yyyy-MM-dd"
    let total = saved["total"] as? Int ?? 0
    // A new day starts with nothing done, and with money nobody has worked out yet.
    guard saved["day"] as? String == format.string(from: date) else {
      return Face(total: total, next: saved["first"] as? String)
    }
    return Face(done: saved["done"] as? Int ?? 0, total: total, next: saved["next"] as? String, left: saved["left"] as? Int, spent: saved["spent"] as? Int)
  }
}

/// "€19", "€0" when it is over: a watch face has no room for cents.
private func money(_ cents: Int) -> String { "€\(max(0, cents) / 100)" }

struct DayFaceView: View {
  @Environment(\.widgetFamily) private var family
  let face: Face

  var body: some View {
    switch family {
    case .accessoryInline: Text(line)
    case .accessoryRectangular: DayCard(face: face)
    case .accessoryCorner:
      DayMark(face: face).font(.title3).widgetLabel {
        Gauge(value: Double(face.done), in: 0...Double(max(1, face.total))) { Text(line) }.tint(.blue)
      }
    default: DayRing(face: face)
    }
  }

  private var line: String { face.total == 0 ? "Alter" : face.toGo == 0 ? "Perfect day" : "\(face.toGo) to go" }
}

/// The number left, a tick when there is none, and the app's star before it knows anything.
private struct DayMark: View {
  let face: Face

  var body: some View {
    if face.total == 0 {
      Image(systemName: "sparkles")
    } else if face.toGo == 0 {
      Image(systemName: "checkmark").fontWeight(.bold)
    } else {
      Text("\(face.toGo)").font(.system(.title2, design: .rounded, weight: .bold))
    }
  }
}

struct DayRing: View {
  let face: Face

  var body: some View {
    Gauge(value: Double(face.done), in: 0...Double(max(1, face.total))) {
      EmptyView()
    } currentValueLabel: {
      DayMark(face: face)
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .tint(.blue)
    .widgetAccentable()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(face.total == 0 ? "Alter" : face.toGo == 0 ? "Perfect day" : "\(face.toGo) habits to go")
  }
}

/// In the Smart Stack and on the big faces there is room to say which one, and for the money.
struct DayCard: View {
  let face: Face

  var body: some View {
    HStack(spacing: 8) {
      DayRing(face: face).frame(width: 46, height: 46)
      VStack(alignment: .leading, spacing: 1) {
        Text(title).font(.system(.headline, design: .rounded)).widgetAccentable()
        if let next = face.next, face.toGo > 0 { Text(next).font(.subheadline) }
        if let left = face.left {
          Text(left < 0 ? "Over for today" : "\(money(left)) left today").font(.footnote).foregroundStyle(.secondary)
        }
      }
      .lineLimit(1)
      .minimumScaleFactor(0.8)
      Spacer(minLength: 0)
    }
  }

  private var title: String { face.total == 0 ? "Open your day" : face.toGo == 0 ? "Perfect day" : "\(face.toGo) to go" }
}

struct SpendFaceView: View {
  @Environment(\.widgetFamily) private var family
  let face: Face

  var body: some View {
    switch family {
    case .accessoryInline: Text(face.left.map { $0 < 0 ? "Over for today" : "\(money($0)) left" } ?? "Log a spend")
    case .accessoryCorner:
      Image(systemName: "eurosign").font(.title3).fontWeight(.bold).widgetLabel(face.left.map { $0 < 0 ? "Over" : "\(money($0)) left" } ?? "Spend")
    default: SpendRing(face: face)
    }
  }
}

struct SpendRing: View {
  let face: Face

  var body: some View {
    Gauge(value: share) {
      EmptyView()
    } currentValueLabel: {
      if let left = face.left {
        Text(money(left)).font(.system(.title3, design: .rounded, weight: .bold)).minimumScaleFactor(0.5).lineLimit(1)
      } else {
        Image(systemName: "eurosign").fontWeight(.bold)
      }
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .tint((face.left ?? 0) < 0 ? .orange : .green)
    .widgetAccentable()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(face.left.map { $0 < 0 ? "Over for today. Log a spend" : "\(money($0)) left today. Log a spend" } ?? "Log a spend")
  }

  /// How much of today's money is still there.
  private var share: Double {
    guard let left = face.left, left > 0 else { return 0 }
    return Double(left) / Double(left + max(0, face.spent ?? 0))
  }
}
