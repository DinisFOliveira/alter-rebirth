import XCTest

/// Presses the watch app's buttons for real, with what the iPhone would send (snapshots.cjs), and photographs every
/// page on the way. Everything has to work without the crown; one test at the end turns it, to see how far it goes.
final class WatchTests: XCTestCase {
  private let folder = URL(fileURLWithPath: "/tmp/native-check")

  override func setUp() { continueAfterFailure = false }

  private func hex(_ data: Data) -> String { "<" + data.map { String(format: "%02x", $0) }.joined() + ">" }

  /// Launch arguments win over what the app has saved, so each test starts from the same day.
  private func open(_ day: String) throws -> XCUIApplication {
    let app = XCUIApplication()
    app.launchArguments = [
      "-snapshot", hex(try Data(contentsOf: folder.appendingPathComponent("\(day).json"))),
      "-picture", hex(try Data(contentsOf: folder.appendingPathComponent("picture.png"))),
      // As builds 9 to 13 saved it, without the spends: it still has to be read.
      "-done", hex(Data(#"{"ticks":{},"sets":{},"sips":[]}"#.utf8)),
    ]
    app.launch()
    return app
  }

  private func shoot(_ name: String) {
    let shot = XCUIScreen.main.screenshot()
    let file = folder.appendingPathComponent("out/\(Int(shot.image.size.width))-\(name).png")
    try? shot.pngRepresentation.write(to: file)
  }

  private func press(_ app: XCUIApplication, _ name: String) {
    let button = app.buttons[name].firstMatch
    XCTAssertTrue(button.waitForExistence(timeout: 10), "\(name) is not there: \(app.debugDescription)")
    XCTAssertTrue(button.isEnabled && button.isHittable, "\(name) can't be pressed")
    button.tap()
  }

  /// Presses the keys of an amount, "12.50", and looks at what the two counters say.
  private func type(_ app: XCUIApplication, _ amount: String, euros: String, cents: String) {
    for key in amount { press(app, key == "." ? "Decimal point" : String(key)) }
    XCTAssertEqual(app.buttons["Euros"].firstMatch.value as? String, euros, "euros of \(amount)")
    XCTAssertEqual(app.buttons["Cents"].firstMatch.value as? String, cents, "cents of \(amount)")
  }

  func testHabit() throws {
    let app = try open("day")
    let habit = app.buttons["Creatine"].firstMatch
    XCTAssertTrue(habit.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("01-today")
    XCTAssertEqual(habit.value as? String, "Not done")
    habit.tap()
    shoot("02-ticked")
    sleep(3)
    // It goes down to the ones that are done, and from there it can be taken back.
    for _ in 1...8 where !(habit.exists && habit.value as? String == "Done" && habit.isHittable) { app.swipeUp() }
    shoot("03-done")
    XCTAssertEqual(habit.value as? String, "Done")
    habit.tap()
    sleep(3)
    for _ in 1...8 where !(habit.exists && habit.isHittable) { app.swipeDown() }
    XCTAssertEqual(habit.value as? String, "Not done")
  }

  /// What is left to eat, as the iPhone's widget shows it.
  func testFood() throws {
    let app = try open("day")
    let tile = app.buttons["Calories"].firstMatch
    XCTAssertTrue(tile.waitForExistence(timeout: 10), app.debugDescription)
    let said = tile.value as? String ?? ""
    XCTAssertTrue(said.contains("kcal"), said)
    press(app, "Calories")
    let page = app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Calories' AND value CONTAINS 'Protein'")).firstMatch
    XCTAssertTrue(page.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("24-food")
    XCTAssertTrue((page.value as? String ?? "").hasPrefix(said), "\(said), but the page says \(String(describing: page.value))")
  }

  /// The number on the scale, and the way back.
  func testWeigh() throws {
    let app = try open("day")
    press(app, "Weigh in")
    let weight = app.otherElements["Weight"].firstMatch
    let save = app.buttons["Save"].firstMatch
    XCTAssertTrue(save.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("23-weigh")
    XCTAssertTrue(save.isHittable && app.buttons["Just tick it"].firstMatch.isHittable)
    let before = weight.exists ? weight.value as? String : nil
    press(app, "More")
    press(app, "More")
    press(app, "Less")
    if weight.exists { XCTAssertNotEqual(weight.value as? String, before) }
    save.tap()
    let undo = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Undo ' AND label ENDSWITH ' kg'")).firstMatch
    XCTAssertTrue(undo.waitForExistence(timeout: 3), app.debugDescription)
    shoot("24-weighed")
    undo.tap()
    let habit = app.buttons["Weigh in"].firstMatch
    XCTAssertTrue(habit.waitForExistence(timeout: 5))
    XCTAssertEqual(habit.value as? String, "Not done")
  }

  func testWater() throws {
    let app = try open("day")
    press(app, "Drank 250 millilitres")
    XCTAssertTrue(app.buttons["Undo +250 ml · 1 L"].waitForExistence(timeout: 3))
    shoot("04-water")
    // Another one right away: a bottle, and one Undo for both.
    press(app, "Drank 250 millilitres")
    let undo = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Undo +'")).firstMatch
    XCTAssertTrue(undo.waitForExistence(timeout: 3))
    let both = undo.label == "Undo +500 ml · 1.25 L"
    undo.tap()
    let water = app.buttons["Drank 250 millilitres"].firstMatch
    // On a slow Mac the first note can be gone before the second tap: then only the last glass is taken back.
    XCTAssertEqual(water.value as? String, both ? "750 ml today" : "1 L today")
  }

  func testSpend() throws {
    let app = try open("day")
    press(app, "Log a spend")
    XCTAssertTrue(app.buttons["Euros"].waitForExistence(timeout: 10))
    sleep(1)
    shoot("05-amount")
    type(app, "12.5", euros: "12", cents: "50")
    shoot("06-typed")
    press(app, "What was it for?")
    XCTAssertTrue(app.buttons["Food"].waitForExistence(timeout: 10))
    sleep(1)
    shoot("07-what-for")
    // All of them without scrolling, on every size.
    for name in ["Going out", "Clothes", "Supplements", "Transport", "Fun", "Self-care", "Other"] { XCTAssertTrue(app.buttons[name].firstMatch.isHittable, "\(name) is out of reach") }
    app.buttons["Food"].firstMatch.tap()
    XCTAssertTrue(app.buttons["Undo"].waitForExistence(timeout: 3))
    XCTAssertTrue(app.staticTexts["€12.50"].exists)
    XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ENDSWITH 'today'")).firstMatch.exists)
    shoot("08-logged")
    // It goes away by itself, back to the habits.
    for _ in 1...10 where app.buttons["Undo"].exists { sleep(1) }
    XCTAssertFalse(app.buttons["Undo"].exists)
    sleep(1)
    XCTAssertTrue(app.buttons["Weigh in"].firstMatch.isHittable)
    shoot("09-back")
  }

  /// The amounts nobody could log before, mistakes on the way, and Undo with the amount still there.
  func testCents() throws {
    let app = try open("day")
    press(app, "Log a spend")
    type(app, "1.35", euros: "1", cents: "35")
    press(app, "Delete the last digit")
    XCTAssertEqual(app.buttons["Cents"].firstMatch.value as? String, "30")
    press(app, "Delete the last digit")
    press(app, "Delete the last digit")
    press(app, "Delete the last digit")
    XCTAssertEqual(app.buttons["Euros"].firstMatch.value as? String, "0")
    type(app, "4.99", euros: "4", cents: "99")
    // Only the euros were wrong.
    press(app, "Euros")
    type(app, "37", euros: "37", cents: "99")
    press(app, "Cents")
    type(app, "05", euros: "37", cents: "5")
    shoot("10-fixed")
    press(app, "What was it for?")
    press(app, "Transport")
    // Undo waits half a second, so a double tap on a category doesn't reach it.
    sleep(1)
    press(app, "Undo")
    // Back where it was, to choose better.
    press(app, "Food")
    XCTAssertTrue(app.buttons["Undo"].waitForExistence(timeout: 3))
    XCTAssertTrue(app.staticTexts["€37.05"].exists)
    shoot("11-over")
  }

  func testAgain() throws {
    let app = try open("day")
    press(app, "Log a spend")
    press(app, "Spend it again")
    let first = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '€'")).firstMatch
    XCTAssertTrue(first.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("12-again")
    first.tap()
    XCTAssertTrue(app.buttons["Undo"].waitForExistence(timeout: 3))
  }

  func testAlter() throws {
    let app = try open("day")
    let alter = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Your alter'")).firstMatch
    XCTAssertTrue(alter.waitForExistence(timeout: 10), app.debugDescription)
    XCTAssertTrue(alter.isHittable)
    alter.tap()
    sleep(2)
    shoot("13-alter")
  }

  func testPerfectDay() throws {
    let app = try open("almost")
    press(app, "Weigh in")
    press(app, "Save")
    sleep(1)
    shoot("14-perfect-day")
    XCTAssertFalse(app.debugDescription.contains("{habit}"))
  }

  func testWorkout() throws {
    let app = try open("gym")
    let done = app.buttons["Set done"].firstMatch
    XCTAssertTrue(done.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("15-set")
    XCTAssertLessThanOrEqual(done.frame.maxY, app.windows.firstMatch.frame.maxY, "Set done is cut off")
    press(app, "More")
    let middle = app.buttons["Change the weight"].firstMatch
    XCTAssertTrue(middle.exists)
    let before = middle.value as? String
    middle.tap()
    press(app, "More")
    XCTAssertNotEqual(app.buttons["Change the reps"].firstMatch.value as? String, before)
    shoot("16-weight")
    press(app, "Set done")
    XCTAssertTrue(app.buttons["Undo Set 1 of 4 done"].waitForExistence(timeout: 3))
    shoot("17-rest")
    // The rest can be skipped from its first second.
    press(app, "I'm ready")
    XCTAssertTrue(app.buttons["Set done"].waitForExistence(timeout: 3))
    shoot("18-next-set")
  }

  /// Nothing lifted before: the watch asks for the weight, and − and + give it.
  func testFirstWeight() throws {
    let app = try open("first")
    let ask = app.buttons["What weight?"].firstMatch
    XCTAssertTrue(ask.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("25-first-weight")
    XCTAssertFalse(ask.isEnabled)
    app.buttons["More"].firstMatch.press(forDuration: 2.5)
    shoot("26-held")
    press(app, "Set done")
    press(app, "I'm ready")
    XCTAssertTrue(app.buttons["Set done"].waitForExistence(timeout: 3))
  }

  /// A focus started and stopped on the wrist.
  func testFocus() throws {
    let app = try open("day")
    press(app, "Focus")
    let start = app.buttons["Start"].firstMatch
    XCTAssertTrue(start.waitForExistence(timeout: 10), app.debugDescription)
    press(app, "More")
    sleep(1)
    shoot("19-focus")
    press(app, "Start")
    XCTAssertTrue(app.buttons["Stop"].waitForExistence(timeout: 5), app.debugDescription)
    sleep(2)
    shoot("20-focusing")
    app.navigationBars.buttons.firstMatch.tap()
    XCTAssertTrue(app.buttons["Weigh in"].waitForExistence(timeout: 5))
    sleep(1)
    shoot("20b-focus-tile")
    press(app, "Focus")
    press(app, "Stop")
    XCTAssertTrue(start.waitForExistence(timeout: 5), "It stops")
  }

  // How far a quarter of a turn goes, and that it goes to the counter that is on. Off until somebody has seen it compile:
  // `rotateDigitalCrown` is the only call here the other tests don't need. To try it, write `#if true`.
  #if true
  func testCrown() throws {
    let app = try open("day")
    press(app, "Log a spend")
    XCTAssertTrue(app.buttons["Euros"].waitForExistence(timeout: 10))
    sleep(1)
    XCUIDevice.shared.rotateDigitalCrown(delta: 0.25)
    sleep(1)
    shoot("21-crown-euros")
    XCTAssertNotEqual(app.buttons["Euros"].firstMatch.value as? String, "0")
    press(app, "Cents")
    XCUIDevice.shared.rotateDigitalCrown(delta: 0.25)
    sleep(1)
    shoot("22-crown-cents")
    XCTAssertNotEqual(app.buttons["Cents"].firstMatch.value as? String, "0")
  }
  #endif
}
