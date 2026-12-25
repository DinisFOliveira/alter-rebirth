import Foundation

/// What to look for (raceOrders in features/raceOrders.js).
struct RaceOrders: Codable {
  struct Workout: Codable {
    let name: String
    let sets: Int
  }

  let url: String
  /// What the app sent last: sending it again brings everyone's scores back.
  let body: String
  let id: String
  /// The Monday of the race, and your sets since then.
  let from: String
  let mine: Int
  /// The friends you are in front of.
  let ahead: [String]
  /// Nobody is told anything between these two times of day.
  let quiet: [String]
  /// Days off.
  let mute: [String]
  let next: Workout?
}

/// The server's answer, as far as it matters here.
struct RaceAnswer: Decodable {
  struct Member: Decodable {
    struct Scores: Decodable { let week: Week? }
    struct Week: Decodable {
      let from: String?
      let sets: Int?
    }

    let id: String
    let name: String
    let scores: Scores?
  }

  let members: [Member]
}

/// What was already said, so nobody is told twice.
struct RaceNotes: Codable {
  struct Morning: Codable {
    let at: Date
    let ids: [String]
    let title: String
    let body: String
  }

  var from = ""
  /// By friend: the sets you had when you were told that they passed you. They can only pass you again after you did more.
  var told: [String: Int] = [:]
  /// What waits for the morning.
  var morning: Morning?
}

struct RaceNews: Equatable {
  let title: String
  let body: String
  /// Nil: now.
  let at: Date?
}

enum Race {
  /// Who passed you since the app last knew, in words, or nil. Being level isn't passing.
  static func news(_ orders: RaceOrders, _ members: [RaceAnswer.Member], _ notes: inout RaceNotes, now: Date, calendar: Calendar = .race) -> RaceNews? {
    // A new week starts at zero for everyone, and on a day off nobody trains.
    guard orders.from == monday(of: now, calendar), !orders.mute.contains(day(now, calendar)) else { return nil }
    if notes.from != orders.from { notes = RaceNotes(from: orders.from) }
    let front = members.filter { $0.id != orders.id && orders.ahead.contains($0.id) && sets($0, orders) > orders.mine }
    var new = front.filter { (notes.told[$0.id] ?? -1) < orders.mine }
    if new.isEmpty { return nil }
    let at = morning(after: now, orders.quiet, calendar)
    var held: [String] = []
    // By that morning the week is over, and so is the race.
    if let at, monday(of: at, calendar) != orders.from { return nil }
    if let at {
      // Said together with those that already wait for that morning.
      if let waiting = notes.morning, waiting.at == at { held = waiting.ids.filter { id in !new.contains { $0.id == id } } }
      new += front.filter { held.contains($0.id) }
    }
    for friend in new { notes.told[friend.id] = orders.mine }
    new.sort { sets($0, orders) < sets($1, orders) }
    let news = RaceNews(title: title(new), body: body(new, orders, at ?? now, calendar), at: at)
    notes.morning = at.map { RaceNotes.Morning(at: $0, ids: new.map(\.id), title: news.title, body: news.body) }
    return news
  }

  /// What waits for the morning, unless the app got there first: it knows about them already, or you did more since.
  static func waiting(_ orders: RaceOrders, _ notes: RaceNotes, now: Date) -> RaceNews? {
    guard let morning = notes.morning, morning.at > now, notes.from == orders.from else { return nil }
    guard morning.ids.allSatisfy({ orders.ahead.contains($0) && notes.told[$0] == orders.mine }) else { return nil }
    return RaceNews(title: morning.title, body: morning.body, at: morning.at)
  }

  private static func sets(_ member: RaceAnswer.Member, _ orders: RaceOrders) -> Int {
    guard let week = member.scores?.week, week.from == orders.from else { return 0 }
    return week.sets ?? 0
  }

  private static func title(_ friends: [RaceAnswer.Member]) -> String {
    friends.count > 2 ? "\(friends.count) friends passed you" : "\(friends.map(\.name).joined(separator: " and ")) passed you"
  }

  /// One short line: how far, and what takes it back. The first of them is the closest.
  private static func body(_ friends: [RaceAnswer.Member], _ orders: RaceOrders, _ at: Date, _ calendar: Calendar) -> String {
    let theirs = sets(friends[0], orders)
    let start = friends.count == 1 ? "\(theirs) sets to your \(orders.mine)" : "\(friends[0].name) is \(some(theirs - orders.mine)) ahead"
    if calendar.component(.weekday, from: at) == 1 { return "\(start), and the week ends tonight." }
    if let next = orders.next, orders.mine + next.sets > theirs { return "\(start). \(next.name) takes it back." }
    return "\(start). \(some(theirs - orders.mine + 1)) to take it back."
  }

  private static func some(_ sets: Int) -> String { "\(sets) \(sets == 1 ? "set" : "sets")" }

  /// When the quiet hours that `now` is in are over, or nil outside them.
  static func morning(after now: Date, _ quiet: [String], _ calendar: Calendar) -> Date? {
    let times = quiet.compactMap(minutes)
    guard times.count == 2 else { return nil }
    let parts = calendar.dateComponents([.hour, .minute], from: now)
    let minute = (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    let (from, to) = (times[0], times[1])
    guard from <= to ? minute >= from && minute < to : minute >= from || minute < to else { return nil }
    let start = calendar.startOfDay(for: now)
    guard let thatDay = minute < to ? start : calendar.date(byAdding: .day, value: 1, to: start) else { return nil }
    return calendar.date(bySettingHour: to / 60, minute: to % 60, second: 0, of: thatDay)
  }

  private static func minutes(_ time: String) -> Int? {
    let parts = time.split(separator: ":").compactMap { Int($0) }
    return parts.count == 2 ? parts[0] * 60 + parts[1] : nil
  }

  static func monday(of date: Date, _ calendar: Calendar) -> String {
    // 1 is Sunday.
    let back = (calendar.component(.weekday, from: date) + 5) % 7
    return day(calendar.date(byAdding: .day, value: -back, to: date) ?? date, calendar)
  }

  /// The day the way JavaScript writes it (dayKey in features/dates.js).
  static func day(_ date: Date, _ calendar: Calendar) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
  }
}

extension Calendar {
  static var race: Calendar { Calendar(identifier: .gregorian) }
}
