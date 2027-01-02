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
    let file = name.contains("Swipes") ? "swipes" : name.contains("Widgets") ? "widgets" : name.contains("Goals") ? "goals" : name.contains("Blur") ? "blur" : name.contains("Reminders") ? "reminders" : name.contains("Ticks") ? "ticks" : name.contains("Random") ? "random" : name.contains("Close") ? "close" : "pages"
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

  private func any(_ start: String) -> XCUIElement {
    app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch
  }

  /// Hundreds of touches where nobody planned them, from a seed so the same ones can be made again (RANDOM_SEED). The app may
  /// open whatever they ask for; it may not close by itself nor end on its crash screen.
  func testRandom() {
    var seed = UInt64((try? String(contentsOf: folder.appendingPathComponent("seed.txt"), encoding: .utf8)).flatMap { Int($0.trimmingCharacters(in: .whitespacesAndNewlines)) } ?? 7)
    func dice(_ below: Int) -> Int {
      seed = (seed &* 6364136223846793005 &+ 1442695040888963407)
      return Int((seed >> 33) % UInt64(below))
    }
    func at(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
    func along(_ from: XCUICoordinate, _ to: XCUICoordinate, _ speed: CGFloat) {
      from.press(forDuration: 0, thenDragTo: to, withVelocity: XCUIGestureVelocity(rawValue: speed), thenHoldForDuration: 0)
    }
    let started = Date()
    var total = 0
    var left = 0
    for round in 1...10 where Date().timeIntervalSince(started) < 40 * 60 {
      open()
      go((round - 1) % pages.count)
      var last: [String] = []
      for _ in 1...130 {
        // Below the clock and above the line at the bottom, which belong to the phone.
        let x = Double(4 + dice(92)) / 100
        let y = Double(8 + dice(87)) / 100
        let kind = dice(100)
        total += 1
        last.append("\(kind) \(x) \(y)")
        switch kind {
        case 0..<70: at(x, y).tap()
        case 70..<74: at(x, y).press(forDuration: 0.7)
        case 74..<77: at(x, y).doubleTap()
        case 77..<87: along(at(x, 0.8), at(x, 0.25), 1200)
        case 87..<91: along(at(x, 0.3), at(x, 0.8), 1500)
        case 91..<94: along(at(x, 0.1), at(x, 0.85), 2500) // what closes a sheet
        case 94..<98: along(at(x < 0.5 ? 0.1 : 0.9, y), at(x < 0.5 ? 0.85 : 0.15, y), 1800)
        default: app.pinch(withScale: x + 0.5, velocity: x < 0.5 ? -1 : 1)
        }
        if app.state == .runningForeground { continue }
        usleep(700_000)
        if app.state == .notRunning || app.state == .unknown {
          shoot("random-crash")
          say("CLOSED BY ITSELF in round \(round), after \(total) touches. The last ones:\n\(last.suffix(25).joined(separator: "\n"))")
          return XCTFail("the app closed by itself in round \(round)")
        }
        // A link, or Settings: back to the app.
        left += 1
        app.activate()
        sleep(1)
      }
      shoot("random-\(round)")
      if app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "Your data is still on this")).firstMatch.exists {
        say("ON THE CRASH SCREEN after round \(round). The last ones:\n\(last.suffix(25).joined(separator: "\n"))")
        return XCTFail("the crash screen after round \(round)")
      }
      say("round \(round): \(total) touches so far, \(left) times out of the app, \(Int(Date().timeIntervalSince(started))) s")
    }
    say("done")
  }

  /// A habit's goal: the menu of Sleep has one and no timer, its wheel spins and Save keeps it. Then the same wheel on the
  /// page of Water, inside a page that scrolls too.
  func testGoals() {
    open()
    go(0)
    let sleepRow = any("Sleep, ")
    for _ in 1...6 where !(sleepRow.exists && sleepRow.isHittable && sleepRow.frame.midY < app.frame.height * 0.7) {
      let low = app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.7))
      low.press(forDuration: 0, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.45)), withVelocity: XCUIGestureVelocity(rawValue: 500), thenHoldForDuration: 0.3)
      sleep(1)
    }
    let before = sleepRow.label
    sleepRow.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5)).press(forDuration: 1.2)
    sleep(1)
    shoot("goal-1-menu")
    XCTAssertFalse(any("Add a timer").exists, "A timer for sleep")
    any("Goal: ").tap()
    sleep(2)
    shoot("goal-2-wheel")
    let wheel = any("Goal")
    spin(wheel, by: -120)
    shoot("goal-3-spun")
    app.buttons["Save"].tap()
    sleep(2)
    shoot("goal-4-saved")
    XCTAssertNotEqual(before, sleepRow.label, "The wheel changed nothing")
    say("\(before) → \(sleepRow.label)")

    let water = any("Water, ")
    water.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5)).tap()
    sleep(2)
    let row = any("Goal, ")
    for _ in 1...4 where !(row.exists && row.isHittable && row.frame.midY < app.frame.height * 0.6) {
      let low = app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.8))
      low.press(forDuration: 0, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)), withVelocity: XCUIGestureVelocity(rawValue: 500), thenHoldForDuration: 0.3)
      sleep(1)
    }
    let was = row.label
    row.tap()
    sleep(1)
    shoot("goal-5-page")
    let under = row.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).withOffset(CGVector(dx: 0, dy: 122))
    under.press(forDuration: 0, thenDragTo: under.withOffset(CGVector(dx: 0, dy: 80)), withVelocity: XCUIGestureVelocity(rawValue: 300), thenHoldForDuration: 0.3)
    sleep(2)
    shoot("goal-6-page-spun")
    XCTAssertNotEqual(was, row.label, "The wheel on the page changed nothing")
    say("\(was) → \(row.label)")
  }

  private func spin(_ wheel: XCUIElement, by far: CGFloat) {
    let middle = wheel.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
    middle.press(forDuration: 0, thenDragTo: middle.withOffset(CGVector(dx: 0, dy: far)), withVelocity: XCUIGestureVelocity(rawValue: 300), thenHoldForDuration: 0.3)
    sleep(2)
  }

  /// Money blurred (seed.cjs with BLUR=1): the widget's tap opens the app, which asks for Face ID and shows it. Refused, it
  /// stays blurred. The widget is photographed before and after.
  func testBlur() {
    open()
    sleep(8)
    gallery("blur", only: "What you have")
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let total = app.descendants(matching: .any).matching(NSPredicate(format: "label ENDSWITH 'in total'")).firstMatch
    let tap = {
      XCUIDevice.shared.system.open(URL(string: "alterrebirth://widget/unblur")!)
      sleep(3)
      // The first time iOS asks whether the app may use Face ID.
      for name in ["Allow", "OK"] where springboard.buttons[name].exists { springboard.buttons[name].tap(); sleep(2) }
    }
    tap()
    XCTAssertTrue(any("Amounts hidden").waitForExistence(timeout: 15), "The link didn't open the wallet")
    sleep(5) // the question comes when the app is on screen, and the simulator is slow
    shoot("blur-1-asks")
    face("nomatch")
    shoot("blur-2-not-you")
    let cancel = springboard.buttons["Cancel"].firstMatch
    if cancel.exists { cancel.tap() }
    sleep(3)
    shoot("blur-3-still")
    XCTAssertFalse(total.exists, "Shown to somebody else")
    XCUIDevice.shared.press(.home)
    sleep(2)
    tap()
    sleep(5)
    shoot("blur-4-asks-again")
    face("match")
    shoot("blur-5-shown")
    XCTAssertTrue(total.waitForExistence(timeout: 5), "Face ID said yes and it is still blurred\n\(app.debugDescription)")
    gallery("shown", only: "What you have")
  }

  /// Reminders (seed.cjs with REMIND=1) that come with the app closed: each one is held and a button of it pressed. What is still
  /// waiting is written down after each, and answers.cjs reads what the app made of it.
  func testReminders() {
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    open()
    go(0)
    let water = any("Water, ")
    bring(water)
    water.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5)).tap()
    sleep(2)
    let row = any("Reminder, ")
    bring(row)
    row.tap()
    sleep(1)
    shoot("remind-1-page")
    any("At a time").tap()
    // iOS asks the first time.
    if springboard.buttons["Allow"].waitForExistence(timeout: 10) { springboard.buttons["Allow"].tap() }
    sleep(3)
    shoot("remind-2-time")
    say(row.label)
    sleep(5)
    app.terminate()
    XCUIDevice.shared.press(.home)
    pending("0-planned")
    for (at, (about, press)) in [("Creatine", "Did both"), ("Skincare", "In an hour"), ("Protein", "Not today")].enumerated() {
      let banner = springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", about)).firstMatch
      guard banner.waitForExistence(timeout: 600) else {
        say("\(about) never came\n\(springboard.debugDescription)")
        XCTFail("\(about) never came")
        return
      }
      shoot("remind-\(at + 3)-\(about)")
      say("\(about): \(banner.label)")
      banner.press(forDuration: 2)
      let button = springboard.buttons.matching(NSPredicate(format: "label CONTAINS %@", press)).firstMatch
      if !button.waitForExistence(timeout: 20) {
        say("No \(press)\n\(springboard.debugDescription)")
        shoot("remind-\(at + 3)-\(about)-held")
        XCTFail("No \(press)")
        return
      }
      sleep(1)
      shoot("remind-\(at + 3)-\(about)-held")
      say("buttons: \(springboard.buttons.allElementsBoundByIndex.map(\.label).joined(separator: " | "))")
      button.tap()
      sleep(4)
      say("the app is \(app.state == .runningForeground ? "on the screen" : app.state == .notRunning ? "closed" : "in the background")")
      XCTAssertNotEqual(app.state, .runningForeground, "\(press) opened the app")
      pending("\(at + 1)-\(about)")
    }
    open()
    go(0)
    sleep(6)
    shoot("remind-6-today")
    for name in ["Creatine, ", "Read, "] { say("\(any(name).label) → \(any(name).value ?? "nothing")") }
    XCUIDevice.shared.press(.home)
    sleep(3)
  }

  /// Scrolls the page until this is in the upper part of the screen.
  private func bring(_ it: XCUIElement) {
    for _ in 1...10 where !(it.exists && it.isHittable && it.frame.midY < app.frame.height * 0.65) {
      let low = app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.75))
      low.press(forDuration: 0, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.45)), withVelocity: XCUIGestureVelocity(rawValue: 500), thenHoldForDuration: 0.3)
      sleep(1)
    }
  }

  /// The reminders iOS still has waiting: the workflow reads the file and copies them.
  private func pending(_ name: String) {
    try? name.write(to: folder.appendingPathComponent("pending"), atomically: true, encoding: .utf8)
    sleep(4)
  }

  /// Holds a face in front of the simulator, known ("match") or not: the workflow reads the file and does it.
  private func face(_ whose: String) {
    try? whose.write(to: folder.appendingPathComponent("face"), atomically: true, encoding: .utf8)
    sleep(5)
  }

  /// Every widget as the iPhone itself draws it: in the gallery, with what the app has just handed them.
  func testWidgets() {
    open()
    sleep(8) // the pictures are copied for the widgets the first time
    gallery("widget")
  }

  /// The large habits widget on the Home Screen: with the app closed a circle ticks, unticks and ticks again without
  /// opening anything, and between the circles a tap opens the app, which knows (ticked.cjs reads what it wrote down).
  func testTicks() {
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    open()
    sleep(8)
    gallery("ticks", only: "Tap one to tick it", stay: true)
    let add = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex.last { $0.isHittable }
    guard let add else {
      say("No Add Widget in the gallery\n\(home.debugDescription)")
      return XCTFail("No Add Widget in the gallery")
    }
    add.tap()
    sleep(3)
    if home.buttons["Done"].waitForExistence(timeout: 5) { home.buttons["Done"].tap() }
    sleep(2)
    app.terminate()
    sleep(2)
    shoot("ticks-1-home")
    let open = home.descendants(matching: .any).matching(NSPredicate(format: "label ENDSWITH ', not done'"))
    guard open.firstMatch.waitForExistence(timeout: 20) else {
      say("No circle to touch\n\(home.debugDescription)")
      return XCTFail("No circle to touch")
    }
    let circles = home.descendants(matching: .any).matching(NSPredicate(format: "label ENDSWITH ', not done' OR label ENDSWITH ', done'")).allElementsBoundByIndex
    say("circles: \(circles.map(\.label).joined(separator: " | "))")
    let middle = circles.dropFirst().reduce(circles[0].frame) { $0.union($1.frame) }
    let name = open.firstMatch.label.replacingOccurrences(of: ", not done", with: "")
    try? name.write(to: folder.appendingPathComponent("ticks-name.txt"), atomically: true, encoding: .utf8)
    for (at, want) in ["done", "not done", "done"].enumerated() {
      let circle = home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ AND label ENDSWITH 'done'", "\(name), ")).firstMatch
      let from = Date()
      circle.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      let turned = home.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "\(name), \(want)")).firstMatch.waitForExistence(timeout: 15)
      say("\(name), tap \(at + 1): \(turned ? want : "still the same") after \(String(format: "%.1f", Date().timeIntervalSince(from))) s, the app is \(app.state == .runningForeground ? "on the screen" : app.state == .notRunning ? "closed" : "in the background")")
      shoot("ticks-\(at + 2)-\(want)")
      XCTAssertTrue(turned, "tap \(at + 1) did nothing")
      XCTAssertNotEqual(app.state, .runningForeground, "a circle opened the app")
      sleep(2)
    }
    home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: middle.midX, dy: middle.midY)).tap()
    let opened = app.wait(for: .runningForeground, timeout: 15)
    say("the middle of the widget \(opened ? "opens" : "does not open") the app")
    XCTAssertTrue(opened, "the middle of the widget did not open the app")
    sleep(5)
    shoot("ticks-5-app")
    XCUIDevice.shared.press(.home)
    sleep(3)
    shoot("ticks-6-home")
  }

  /// Photographs the app's widgets in the gallery; `only`: stops after the ones that say this; `stay`: at the first of them.
  private func gallery(_ kind: String, only: String? = nil, stay: Bool = false) {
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
      shoot("\(kind)-a-menu")
      let way = home.buttons["Edit Home Screen"]
      if way.waitForExistence(timeout: 5) { way.tap() }
    }
    if edit.waitForExistence(timeout: 6) { edit.tap() }
    sleep(1)
    shoot("\(kind)-a-edit")
    let add = home.buttons["Add Widget"]
    guard add.waitForExistence(timeout: 5) else {
      say("No way to add a widget\n\(home.debugDescription)")
      return XCTFail("No way to add a widget")
    }
    add.tap()
    let search = home.searchFields.firstMatch
    guard search.waitForExistence(timeout: 15) else {
      say("No search\n\(home.debugDescription)")
      shoot("\(kind)-b-gallery")
      return XCTFail("No search in the gallery")
    }
    search.tap()
    search.typeText("Alter")
    sleep(3)
    shoot("\(kind)-b-search")
    // The app's own icon, under the gallery, has the same name: the last one that can be touched is the gallery's.
    let named = NSPredicate(format: "label BEGINSWITH 'Alter Rebirth'")
    let rows = (home.collectionViews.cells.matching(named).allElementsBoundByIndex + home.staticTexts.matching(named).allElementsBoundByIndex).filter { $0.isHittable && $0.frame.minY > search.frame.maxY - 1 }
    guard let row = rows.first else {
      say("Not in the gallery\n\(home.debugDescription)")
      return XCTFail("The app is not in the gallery")
    }
    row.tap()
    sleep(4)
    var found = 0
    for at in 1...20 {
      let words = home.staticTexts.allElementsBoundByIndex.filter { $0.isHittable }.map { $0.label }.joined(separator: " | ")
      say("\(kind) \(at): \(words)")
      let wanted = only == nil || words.contains(only!)
      if wanted {
        shoot(String(format: "\(kind)-%02d", at))
        found += 1
        if stay { return }
      } else if found > 0 {
        break
      }
      home.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.5)).press(forDuration: 0, thenDragTo: home.coordinate(withNormalizedOffset: CGVector(dx: 0.15, dy: 0.5)), withVelocity: XCUIGestureVelocity(rawValue: 1500), thenHoldForDuration: 0)
      sleep(2)
    }
  }

  /// Closes the app as a person does, sliding it away in the app switcher, from every page and at different moments.
  func testClose() {
    let mac = FileManager.default
    let reports = "/Users/runner/Library/Logs/DiagnosticReports"
    func crashes() -> Set<String> { Set(((try? mac.contentsOfDirectory(atPath: reports)) ?? []).filter { $0.hasPrefix("AlterRebirth") }) }
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    func spot(_ x: Double, _ y: Double) -> XCUICoordinate { home.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
    var seen = crashes()
    var bad = 0
    var stayed = 0
    let started = Date()
    let ways = ["at once", "home, 1 s", "in the middle of a touch", "home, 12 s", "just opened"]
    for round in 0..<60 where Date().timeIntervalSince(started) < 27 * 60 {
      let way = (round + round / 5) % 5
      app.launchEnvironment["TZ"] = try? String(contentsOf: folder.appendingPathComponent("zone.txt"), encoding: .utf8)
      app.launch()
      if way != 4 {
        sleep(3)
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        sleep(1)
        let target = tab(round % 5)
        if target.exists { target.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        usleep(1_200_000)
      }
      if way == 2 { app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7)).press(forDuration: 0, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)), withVelocity: XCUIGestureVelocity(rawValue: 2200), thenHoldForDuration: 0) }
      if way == 1 || way == 3 { XCUIDevice.shared.press(.home); sleep(way == 1 ? 1 : 12) }
      spot(0.5, 0.998).press(forDuration: 0.05, thenDragTo: spot(0.5, 0.55), withVelocity: XCUIGestureVelocity(rawValue: 500), thenHoldForDuration: 1)
      usleep(700_000)
      if round < 5 { shoot("close-switcher-\(round)") }
      spot(0.5, 0.5).press(forDuration: 0, thenDragTo: spot(0.5, 0.02), withVelocity: XCUIGestureVelocity(rawValue: 2600), thenHoldForDuration: 0)
      sleep(3)
      if round < 5 { shoot("close-after-\(round)") }
      let gone = app.state == .notRunning
      if !gone { stayed += 1 }
      XCUIDevice.shared.press(.home)
      let now = crashes()
      let fresh = now.subtracting(seen)
      seen = now
      if !fresh.isEmpty { bad += 1 }
      say("\(round + 1) \(pages[round % 5]), \(ways[way]): \(gone ? "closed" : "STILL OPEN (\(app.state.rawValue))")\(fresh.isEmpty ? "" : " CRASHED \(fresh.joined(separator: " "))")")
    }
    say("done: \(bad) crashes, \(stayed) times it did not close, \(Int(Date().timeIntervalSince(started))) s")
    if bad > 0 { XCTFail("\(bad) crashes while closing") }
  }
}
