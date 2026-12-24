import XCTest

/// Presses the watch app's buttons for real, with what the iPhone would send (snapshots.cjs), and photographs every
/// page on the way. Nothing here turns the crown: everything has to work without it.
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

  func testHabit() throws {
    let app = try open("day")
    let habit = app.buttons["Weigh in"].firstMatch
    XCTAssertTrue(habit.waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("1-today")
    XCTAssertEqual(habit.value as? String, "Not done")
    habit.tap()
    shoot("2-ticked")
    sleep(2)
    // It goes down to the ones that are done, and from there it can be taken back.
    for _ in 1...8 where !(habit.exists && habit.value as? String == "Done" && habit.isHittable) { app.swipeUp() }
    shoot("3-done")
    XCTAssertEqual(habit.value as? String, "Done")
    habit.tap()
    sleep(2)
    for _ in 1...8 where !(habit.exists && habit.isHittable) { app.swipeDown() }
    shoot("3-taken-back")
    XCTAssertEqual(habit.value as? String, "Not done")
  }

  func testWater() throws {
    let app = try open("day")
    press(app, "Drank 250 millilitres")
    XCTAssertTrue(app.buttons["Undo +250 ml · 1 L"].waitForExistence(timeout: 3))
    shoot("4-water")
    press(app, "Undo +250 ml · 1 L")
  }

  func testSpend() throws {
    let app = try open("day")
    press(app, "Log a spend")
    sleep(1)
    shoot("5-spend")
    press(app, "Going out")
    sleep(1)
    shoot("6-amount")
    press(app, "€5")
    XCTAssertTrue(app.buttons["Undo €5 Going out"].waitForExistence(timeout: 3))
    sleep(1)
    shoot("7-spent")
  }

  func testAnotherAmount() throws {
    let app = try open("day")
    press(app, "Log a spend")
    press(app, "Food")
    sleep(1)
    app.swipeUp()
    press(app, "One euro more")
    shoot("8-another-amount")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Log €'")).firstMatch.tap()
    XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Undo €'")).firstMatch.waitForExistence(timeout: 3))
  }

  func testPerfectDay() throws {
    let app = try open("almost")
    press(app, "Weigh in")
    sleep(1)
    shoot("9-perfect-day")
  }

  func testWorkout() throws {
    let app = try open("gym")
    XCTAssertTrue(app.buttons["Set done"].waitForExistence(timeout: 10), app.debugDescription)
    sleep(1)
    shoot("10-set")
    press(app, "One more")
    press(app, "Set done")
    XCTAssertTrue(app.buttons["Undo Set 1 of 4 done"].waitForExistence(timeout: 3))
    shoot("11-rest")
    XCTAssertTrue(app.buttons["I'm ready"].waitForExistence(timeout: 12))
    shoot("12-rest-later")
    press(app, "I'm ready")
    XCTAssertTrue(app.buttons["Set done"].waitForExistence(timeout: 3))
    shoot("13-next-set")
  }

  func testHardMoment() throws {
    let app = try open("day")
    press(app, "Hard moment")
    sleep(5)
    shoot("14-breathe")
    XCTAssertTrue(app.staticTexts["You stayed with it"].waitForExistence(timeout: 80))
    sleep(1)
    shoot("15-breathed")
    press(app, "Back to my day")
    XCTAssertTrue(app.buttons["Weigh in"].waitForExistence(timeout: 5))
  }
}
