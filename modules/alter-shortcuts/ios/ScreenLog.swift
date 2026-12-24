import Foundation

/// How long the watched apps were on the screen, worked out from the moments Shortcuts says one opened or closed.
/// Those moments aren't exact: iOS may say nothing when you lock the iPhone inside the app, may say "closed" for
/// opening Control Center, and the close of one app can come after the open of the next. In doubt it counts less.
struct ScreenLog: Codable {
  /// A moment on two clocks: the one on the wall, and one that stands still while the iPhone sleeps.
  struct Moment: Codable {
    let date: Date
    let awake: TimeInterval

    static var now: Moment { Moment(date: Date(), awake: ProcessInfo.processInfo.systemUptime) }
  }

  struct Visit: Codable {
    let app: String
    let at: Moment
  }

  /// One visit never counts for more than this.
  static let longest: TimeInterval = 90 * 60
  /// Nor for more than this when it isn't known how long you were really there.
  static let unsure: TimeInterval = 15 * 60
  /// The iPhone slept for longer than this during a visit: it was locked on the way.
  static let nap: TimeInterval = 60
  /// The close of one app and the open of the next are told apart by up to this.
  static let sameTime: TimeInterval = 3
  static let keepDays = 14

  private(set) var running: Visit?
  /// The app you were in before, and when you left it.
  private(set) var left: Visit?
  /// Seconds, by day ("2026-12-24") and app.
  private(set) var days: [String: [String: Double]] = [:]
  /// The last time each app was heard from.
  private(set) var heard: [String: Date] = [:]

  mutating func opened(_ app: String, _ now: Moment) {
    // Still in the one before: its close got lost, or is about to come.
    if let running {
      count(running, until: now)
      left = Visit(app: running.app, at: now)
    }
    running = Visit(app: app, at: now)
    heard[app] = now.date
  }

  mutating func closed(_ now: Moment) {
    if let running {
      // The late close of the app you came straight from.
      if let left, left.app != running.app, left.at.date == running.at.date,
        now.date.timeIntervalSince(running.at.date) < Self.sameTime
      {
        return
      }
      finish(now)
    } else if let last = left, now.date.timeIntervalSince(last.at.date) < Self.unsure {
      // Closed twice with nothing opened in between: it never left the screen.
      count(last, until: now)
      left = Visit(app: last.app, at: now)
      heard[last.app] = now.date
    }
  }

  /// Whatever was open isn't on the screen any more.
  mutating func finish(_ now: Moment) {
    guard let running else { return }
    count(running, until: now)
    left = Visit(app: running.app, at: now)
    heard[running.app] = now.date
    self.running = nil
  }

  /// Seconds in all the apps together on a day.
  func used(on day: String) -> Double {
    days[day]?.values.reduce(0, +) ?? 0
  }

  private mutating func count(_ visit: Visit, until now: Moment) {
    let start = visit.at.date
    let clock = now.date.timeIntervalSince(start)
    let awake = now.awake - visit.at.awake
    guard clock > 0 else { return }
    let seconds: TimeInterval
    if awake < 0 {
      // The iPhone was restarted since.
      seconds = min(clock, Self.unsure)
    } else if clock - awake > Self.nap {
      seconds = min(awake, Self.unsure)
    } else {
      seconds = min(clock, Self.longest)
    }
    // What goes past midnight belongs to the next day.
    let midnight = Self.midnight(after: start)
    let before = min(seconds, midnight.timeIntervalSince(start))
    add(before, visit.app, Self.day(start))
    if seconds > before { add(seconds - before, visit.app, Self.day(midnight)) }
  }

  private mutating func add(_ seconds: Double, _ app: String, _ day: String) {
    days[day, default: [:]][app, default: 0] += seconds
    while days.count > Self.keepDays, let oldest = days.keys.min() { days[oldest] = nil }
  }

  static func midnight(after date: Date) -> Date {
    let calendar = Calendar(identifier: .gregorian)
    return calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: date)) ?? date.addingTimeInterval(86400)
  }

  /// The day the way JavaScript writes it (dayKey in features/dates.js).
  static func day(_ date: Date) -> String {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }
}

/// What the app decided about the limit (screenOrders in features/screenTime.js).
struct ScreenOrders: Codable {
  /// Minutes a day for all the apps together.
  let limit: Double
  /// Once over it: minutes between two warnings, and how many a day at most.
  let every: Double
  let most: Int
  let title: String
  /// Said when the limit is reached, and when you come back after it. "{app}" is where you are.
  let reached: String
  let again: [String]
}

/// When to speak up about the limit, and when to keep quiet.
struct LimitWatch: Codable {
  enum Step: Equatable {
    case nothing
    /// Reached while you are inside, if you stay this many seconds.
    case later(TimeInterval)
    /// Already over: warning number so-and-so of the day.
    case now(Int)
  }

  private(set) var day = ""
  private(set) var told = 0
  private(set) var last: Date?
  private(set) var due: Date?

  /// An app opened, with `used` seconds already gone today.
  mutating func opened(used: Double, orders: ScreenOrders, at now: Date) -> Step {
    settle(now)
    let limit = orders.limit * 60
    if used < limit {
      // Past midnight there is a whole new limit.
      let tonight = ScreenLog.midnight(after: now).timeIntervalSince(now)
      let wait = limit - used <= tonight ? limit - used : tonight + limit
      due = now.addingTimeInterval(wait)
      return .later(wait)
    }
    if told >= orders.most { return .nothing }
    if let last, now.timeIntervalSince(last) < orders.every * 60 { return .nothing }
    told += 1
    last = now
    return .now(told)
  }

  /// You left: a warning that was waiting either came by now or never will.
  mutating func settle(_ now: Date) {
    let today = ScreenLog.day(now)
    if day != today {
      day = today
      told = 0
      last = nil
    }
    if let due, due <= now, ScreenLog.day(due) == today {
      told += 1
      last = due
    }
    due = nil
  }
}

extension ScreenOrders {
  func line(_ warning: Int, app: String) -> String {
    let text = warning <= 1 || again.isEmpty ? reached : again[(warning - 2) % again.count]
    return text.replacingOccurrences(of: "{app}", with: app)
  }
}
