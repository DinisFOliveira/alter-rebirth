import XCTest

/// Swipes from page to page starting on buttons, as a thumb does, and checks that none of them is pressed. Then a
/// plain tap on the same ones, which has to work. It also photographs every page.
final class PhoneTests: XCTestCase {
  private let folder = URL(fileURLWithPath: "/tmp/native-check/out")
  private let app = XCUIApplication()
  private var report: [String] = []
  private let pages = ["Today", "Train", "Alter", "Money", "Progress"]

  private enum Move: String, CaseIterable {
    case flick, shortFlick = "short flick", drag, shortDrag = "short drag"

    /// How far, in points, how fast (points a second) and whether the page has to change.
    var about: (far: CGFloat, speed: CGFloat, turns: Bool?) {
      switch self {
      case .flick: return (150, 2200, true)
      case .shortFlick: return (45, 1200, nil)
      case .drag: return (260, 260, true)
      case .shortDrag: return (60, 160, false)
      }
    }
  }

  override func setUp() { continueAfterFailure = true }

  private func say(_ line: String) {
    report.append(line)
    let file = name.contains("Swipes") ? "swipes" : name.contains("Widgets") ? "widgets" : "pages"
    try? report.joined(separator: "\n").write(to: folder.appendingPathComponent("\(file).txt"), atomically: true, encoding: .utf8)
  }

  private func shoot(_ name: String) {
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appendingPathComponent("\(name).png"))
  }

  private func tab(_ page: Int) -> XCUIElement {
    app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "\(pages[page]), tab \(page + 1) of 5")).firstMatch
  }

  /// Nothing over the pages: a sheet or an alert would cover the tab bar.
  private var clear: Bool { app.alerts.count == 0 && tab(0).exists && tab(0).isHittable }

  private var page: Int { pages.indices.first { tab($0).isSelected } ?? -1 }

  /// From the start, past the cover. In the early afternoon wherever this runs: at night another screen opens it.
  private func open(cover: String? = nil) {
    app.launchEnvironment["TZ"] = try? String(contentsOf: folder.appendingPathComponent("zone.txt"), encoding: .utf8)
    app.terminate()
    app.launch()
    sleep(3)
    if let cover { shoot(cover) }
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    sleep(2)
  }

  private func go(_ to: Int) {
    if !clear { open() }
    if page != to {
      tab(to).coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      sleep(1)
    }
  }

  private func button(_ start: String) -> XCUIElement {
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@ OR label ENDSWITH %@", start, start)).firstMatch
  }

  func testSwipes() {
    open()
    shoot("fresh-0")
    XCTAssertTrue(clear, "The cover is still there: \(app.debugDescription)")
    // On each page, buttons that open something.
    let targets: [(Int, [String])] = [
      (0, ["Three questions", "A full plan with an AI"]),
      (1, ["Bench press", "Start", "Change program"]),
      (2, ["Rename your alter", "Next: level 2"]),
      (3, ["＋ Spend", "＋ Set a monthly budget"]),
    ]
    var wrong: [String] = []
    var still: [String] = [] // the page didn't turn, twice in a row: once is the busy Mac dropping a touch
    for (at, names) in targets {
      for name in names {
        go(at)
        let target = button(name)
        guard target.waitForExistence(timeout: 3), target.isHittable else {
          say("\(pages[at]) · \(name): NOT THERE")
          wrong.append("\(pages[at]) · \(name) is not there") // renamed? then nothing was tested
          say(app.debugDescription)
          continue
        }
        for move in Move.allCases {
          for way in [-1, 1] {
            go(at)
            let (far, speed, turns) = move.about
            let middle = target.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            // Starts on the button, off centre so there is room for the whole way.
            let from = middle.withOffset(CGVector(dx: -CGFloat(way) * min(target.frame.width * 0.3, 90), dy: 0))
            let room = way < 0 ? from.screenPoint.x - 6 : app.frame.width - from.screenPoint.x - 6
            let to = from.withOffset(CGVector(dx: CGFloat(way) * min(far, room), dy: 4))
            // Cut short by the edge it would last 20 ms: down and up with no move between them, which no thumb does.
            let pace = min(speed, min(far, room) / 0.04)
            let next = min(4, max(0, at - way))
            from.press(forDuration: 0, thenDragTo: to, withVelocity: XCUIGestureVelocity(rawValue: pace), thenHoldForDuration: 0)
            usleep(900_000)
            var again = false
            if clear, room >= far, let turns, page != (turns ? next : at) {
              again = true
              go(at)
              from.press(forDuration: 0, thenDragTo: to, withVelocity: XCUIGestureVelocity(rawValue: pace), thenHoldForDuration: 0)
              usleep(900_000)
            }
            let pressed = !clear
            let what = "\(pages[at]) · \(name) · \(move.rawValue) \(way < 0 ? "left" : "right")"
            if pressed { shoot("pressed-\(at)-\(names.firstIndex(of: name)!)-\(move.rawValue)-\(way)") }
            let now = pressed ? -1 : page
            say("\(what): \(pressed ? "PRESSED" : "not pressed"), now on \(now < 0 ? "?" : pages[now])\(again ? ", at the second try" : "")")
            if pressed { wrong.append(what) }
            if !pressed, room >= far, let turns, now != (turns ? next : at) { still.append("\(what): on \(pages[max(0, now)])") }
          }
        }
        // A tap still is a tap.
        go(at)
        var taps = 0
        var opened = false
        while !opened, taps < 3 {
          target.tap()
          taps += 1
          for _ in 1...4 where !opened {
            sleep(1)
            opened = !clear
          }
        }
        say("\(pages[at]) · \(name) · tap: \(opened ? "opened\(taps > 1 ? " at tap \(taps)" : "")" : "NOTHING")")
        shoot("tap-\(at)-\(names.firstIndex(of: name)!)")
        if !opened || taps > 1 { wrong.append("\(pages[at]) · \(name): the first tap did nothing") }
        open()
      }
    }
    say("\(wrong.count) pressed something, \(still.count) didn't turn the page")
    XCTAssertTrue(wrong.isEmpty && still.isEmpty, (wrong + still).joined(separator: "\n"))
  }

  /// With the made-up data of demo.js, put there before this runs (seed.cjs).
  func testPages() {
    open(cover: "page-0-cover")
    for at in pages.indices {
      go(at)
      sleep(2)
      shoot("page-\(at + 1)-\(pages[at])")
      for part in 1...3 {
        let low = app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.75))
        low.press(forDuration: 0, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.12)), withVelocity: XCUIGestureVelocity(rawValue: 700), thenHoldForDuration: 0.3)
        sleep(1)
        shoot("page-\(at + 1)-\(pages[at])-\(part)")
      }
    }
    say("done")
  }

  /// Every widget as the iPhone itself draws it: in the gallery, with what the app has just handed them.
  func testWidgets() {
    open()
    sleep(8) // the pictures are copied for the widgets the first time
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    XCUIDevice.shared.press(.home)
    sleep(2)
    // Held on an empty place the simulator doesn't always answer: the menu of the app's own icon has the same way in.
    let edit = home.buttons["Edit"]
    home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6)).press(forDuration: 2.5)
    if !edit.waitForExistence(timeout: 4) {
      let icon = home.icons["Alter Rebirth"].firstMatch
      if icon.waitForExistence(timeout: 5) { icon.press(forDuration: 1.6) }
      sleep(1)
      shoot("widget-a-menu")
      let way = home.buttons["Edit Home Screen"]
      if way.waitForExistence(timeout: 5) { way.tap() }
    }
    if edit.waitForExistence(timeout: 6) { edit.tap() }
    sleep(1)
    shoot("widget-a-edit")
    let add = home.buttons["Add Widget"]
    guard add.waitForExistence(timeout: 5) else {
      say("No way to add a widget\n\(home.debugDescription)")
      return XCTFail("No way to add a widget")
    }
    add.tap()
    let search = home.searchFields.firstMatch
    guard search.waitForExistence(timeout: 15) else {
      say("No search\n\(home.debugDescription)")
      shoot("widget-b-gallery")
      return XCTFail("No search in the gallery")
    }
    search.tap()
    search.typeText("Alter")
    sleep(3)
    shoot("widget-b-search")
    // The app's own icon, under the gallery, has the same name: the last one that can be touched is the gallery's.
    let named = NSPredicate(format: "label BEGINSWITH 'Alter Rebirth'")
    let rows = (home.collectionViews.cells.matching(named).allElementsBoundByIndex + home.staticTexts.matching(named).allElementsBoundByIndex).filter { $0.isHittable && $0.frame.minY > search.frame.maxY - 1 }
    guard let row = rows.first else {
      say("Not in the gallery\n\(home.debugDescription)")
      return XCTFail("The app is not in the gallery")
    }
    row.tap()
    sleep(4)
    for at in 1...20 {
      shoot(String(format: "widget-%02d", at))
      say("\(at): \(home.staticTexts.allElementsBoundByIndex.filter { $0.isHittable }.map { $0.label }.joined(separator: " | "))")
      home.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.5)).press(forDuration: 0, thenDragTo: home.coordinate(withNormalizedOffset: CGVector(dx: 0.15, dy: 0.5)), withVelocity: XCUIGestureVelocity(rawValue: 1500), thenHoldForDuration: 0)
      sleep(2)
    }
  }
}
