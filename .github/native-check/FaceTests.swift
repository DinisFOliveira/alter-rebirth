import SwiftUI
import WatchKit
import XCTest

/// What goes on the watch face, drawn on its own (a test can't put a complication on a face), and what it understands
/// of what the watch app leaves for it.
final class FaceTests: XCTestCase {
  private let days: [(String, Face)] = [
    ("nothing", Face()),
    ("morning", Face(done: 0, total: 5, next: "💊 Creatine", left: 1905, spent: 0)),
    ("midday", Face(done: 3, total: 5, next: "📖 Read", left: 650, spent: 1255)),
    ("perfect", Face(done: 5, total: 5, left: 12000, spent: 1000)),
    ("over", Face(done: 4, total: 5, next: "🧴 Skincare in the evening", left: -1800, spent: 3705)),
  ]

  @MainActor func testDrawings() {
    let sheet = VStack(alignment: .leading, spacing: 10) {
      ForEach(days, id: \.0) { _, face in
        HStack(spacing: 14) {
          DayRing(face: face).frame(width: 46, height: 46)
          SpendRing(face: face).frame(width: 46, height: 46)
          DayCard(face: face).frame(width: 160, height: 56)
        }
      }
    }
    .padding(12)
    .background(.black)
    .environment(\.colorScheme, .dark)
    let renderer = ImageRenderer(content: sheet)
    renderer.scale = 2
    XCTAssertNotNil(renderer.uiImage)
    try? renderer.uiImage?.pngData()?.write(to: URL(fileURLWithPath: "/tmp/native-check/out/face-\(Int(WKInterfaceDevice.current().screenBounds.width)).png"))
  }

  func testDays() {
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.dateFormat = "yyyy-MM-dd"
    let now = Date()
    let saved: [String: Any] = ["day": format.string(from: now), "done": 3, "total": 5, "first": "💊 Creatine", "next": "📖 Read", "left": 650, "spent": 1255]
    XCTAssertEqual(Face.read(saved, on: now), Face(done: 3, total: 5, next: "📖 Read", left: 650, spent: 1255))
    // After midnight everything is still to do, and nobody knows about the money yet.
    XCTAssertEqual(Face.read(saved, on: now.addingTimeInterval(86400)), Face(total: 5, next: "💊 Creatine"))
    XCTAssertEqual(Face.read(nil, on: now), Face())
  }
}
