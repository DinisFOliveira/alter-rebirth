// The counting behind the screen time limit, on made-up days. On a Mac (or Linux), from this module's folder:
// swiftc ios/ScreenLog.swift ios/AppNames.swift tests/main.swift -o /tmp/screen-tests && /tmp/screen-tests
import Foundation

/// 24 December 2026, at some minute of the day. `slept`: minutes the iPhone has been asleep by then.
func at(_ minute: Double, slept: Double = 0, day: Int = 24) -> ScreenLog.Moment {
  let start = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 12, day: day))!
  return ScreenLog.Moment(date: start.addingTimeInterval(minute * 60), awake: 100_000 + (minute - slept) * 60 + Double(day - 24) * 86400)
}

func same(_ got: Double?, _ minutes: Double, _ what: String) {
  precondition(abs((got ?? 0) / 60 - minutes) < 0.1, "\(what): \((got ?? 0) / 60) min, not \(minutes)")
}

let today = "2026-12-24"

do {
  var log = ScreenLog()
  log.opened("TikTok", at(600))
  log.closed(at(612))
  same(log.days[today]?["TikTok"], 12, "open and close")
  log.closed(at(617))
  same(log.days[today]?["TikTok"], 17, "closed twice: Control Center came down over it")
  log.closed(at(700))
  same(log.days[today]?["TikTok"], 17, "a close from nowhere, long after")
}

do {
  var log = ScreenLog()
  log.opened("TikTok", at(600))
  log.opened("Instagram", at(610))
  log.closed(at(610.02))
  precondition(log.running?.app == "Instagram", "the late close of TikTok leaves Instagram open")
  log.closed(at(615))
  same(log.days[today]?["TikTok"], 10, "straight from one to the other")
  same(log.days[today]?["Instagram"], 5, "and the other")
  same(log.used(on: today), 15, "together")
}

do {
  var log = ScreenLog()
  log.opened("TikTok", at(600))
  log.closed(at(1080, slept: 470))
  same(log.used(on: today), 10, "locked inside the app, closed hours later")
  log.opened("TikTok", at(1100, slept: 470))
  log.closed(at(1400, slept: 600))
  same(log.used(on: today), 25, "locked, but the iPhone kept waking up: 15 at most")
  log.opened("TikTok", at(1400, slept: 600))
  log.closed(at(1520, slept: 600))
  same(log.used(on: today), 65, "midnight: 40 minutes of the visit are today's")
  same(log.used(on: "2026-12-25"), 50, "and the rest, up to 90 in one visit, tomorrow's")
}

do {
  var log = ScreenLog()
  log.opened("TikTok", ScreenLog.Moment(date: at(600).date, awake: 5000))
  log.closed(ScreenLog.Moment(date: at(660).date, awake: 100))
  same(log.used(on: today), 15, "restarted in between")
  for day in 1...20 {
    log.opened("TikTok", at(600, day: day))
    log.closed(at(601, day: day))
  }
  precondition(log.days.count == ScreenLog.keepDays, "only the last days are kept")
}

do {
  let orders = ScreenOrders(limit: 30, every: 15, most: 3, title: "", reached: "Enough {app}.", again: ["{app} again?", "Really?"])
  var watch = LimitWatch()
  precondition(watch.opened(used: 0, orders: orders, at: at(600).date) == .later(1800), "the whole limit to go")
  watch.settle(at(610).date)
  precondition(watch.told == 0, "left in time")
  precondition(watch.opened(used: 600, orders: orders, at: at(620).date) == .later(1200), "what is left of it")
  watch.settle(at(645).date)
  precondition(watch.told == 1, "it came while you were inside")
  precondition(watch.opened(used: 2100, orders: orders, at: at(650).date) == .nothing, "told ten minutes ago")
  precondition(watch.opened(used: 2100, orders: orders, at: at(656).date) == .now(2), "back again")
  precondition(watch.opened(used: 2100, orders: orders, at: at(672).date) == .now(3), "and again")
  precondition(watch.opened(used: 2100, orders: orders, at: at(700).date) == .nothing, "that was the last one today")
  precondition(watch.opened(used: 0, orders: orders, at: at(600, day: 25).date) == .later(1800), "a new day")
  precondition(watch.opened(used: 0, orders: orders, at: at(1430, day: 25).date) == .later(2400), "ten minutes to midnight, then a new limit")
  precondition(orders.line(1, app: "TikTok") == "Enough TikTok." && orders.line(2, app: "TikTok") == "TikTok again?")
  precondition(orders.line(3, app: "") == "Really?" && orders.line(4, app: "X") == "X again?")
}

precondition(AppNames.clean(" tiktok ") == "TikTok" && AppNames.clean("com.burbn.instagram") == "Instagram")
precondition(AppNames.clean("Some Game") == "Some Game" && AppNames.clean("") == "App")
print("screen log ok")
