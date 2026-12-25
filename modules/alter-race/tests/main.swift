// Who passed you, on made-up days. On a Mac (or Linux), from this module's folder:
// swiftc ios/RaceNews.swift tests/main.swift -o /tmp/race-tests && /tmp/race-tests
import Foundation

let calendar = Calendar.race

/// December 2026: the 21st is a Monday, the 27th a Sunday.
func at(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
  calendar.date(from: DateComponents(year: 2026, month: 12, day: day, hour: hour, minute: minute))!
}

func orders(mine: Int = 20, ahead: [String] = ["r", "m", "t"], mute: [String] = [], next: RaceOrders.Workout? = .init(name: "Upper A", sets: 18), quiet: [String] = ["23:30", "08:00"]) -> RaceOrders {
  RaceOrders(url: "", body: "", id: "me", from: "2026-12-21", mine: mine, ahead: ahead, quiet: quiet, mute: mute, next: next)
}

func group(_ sets: [String: Int], from: String = "2026-12-21") -> [RaceAnswer.Member] {
  let names = ["me": "Me", "r": "Rui", "m": "Marta", "t": "Tiago"]
  let json = sets.sorted { $0.key < $1.key }.map { "{\"id\":\"\($0.key)\",\"name\":\"\(names[$0.key]!)\",\"at\":1,\"scores\":{\"lifts\":{},\"week\":{\"from\":\"\(from)\",\"days\":1,\"sets\":\($0.value),\"kg\":0,\"by\":[1]}}}" }
  return try! JSONDecoder().decode(RaceAnswer.self, from: Data("{\"members\":[\(json.joined(separator: ","))]}".utf8)).members
}

func same(_ got: RaceNews?, _ title: String, _ body: String, at: Date? = nil, _ what: String) {
  precondition(got?.title == title && got?.body == body && got?.at == at, "\(what): \(String(describing: got))")
}

func nothing(_ got: RaceNews?, _ what: String) {
  precondition(got == nil, "\(what): \(String(describing: got))")
}

var notes = RaceNotes()
let noon = at(23, 12)
nothing(Race.news(orders(), group(["me": 20, "r": 20]), &notes, now: noon), "level isn't passing")
same(Race.news(orders(), group(["me": 20, "r": 24, "m": 10]), &notes, now: noon), "Rui passed you", "24 sets to your 20. Upper A takes it back.", "passed")
nothing(Race.news(orders(), group(["me": 20, "r": 30, "m": 10]), &notes, now: noon), "said once, also when they do more")
same(Race.news(orders(), group(["me": 20, "r": 30, "m": 60]), &notes, now: noon), "Marta passed you", "60 sets to your 20. 41 sets to take it back.", "another one, too far for a workout")
same(Race.news(orders(mine: 40), group(["me": 40, "r": 41]), &notes, now: noon), "Rui passed you", "41 sets to your 40. Upper A takes it back.", "you did more and they passed you again")
same(Race.news(orders(mine: 40, next: nil), group(["me": 40, "t": 41]), &notes, now: noon), "Tiago passed you", "41 sets to your 40. 2 sets to take it back.", "no program")
nothing(Race.news(orders(mine: 40, ahead: []), group(["me": 40, "m": 90]), &notes, now: noon), "somebody you were behind of already")

notes = RaceNotes()
same(Race.news(orders(), group(["me": 20, "r": 24, "m": 22]), &notes, now: noon), "Marta and Rui passed you", "Marta is 2 sets ahead. Upper A takes it back.", "two at once, the closest first")
notes = RaceNotes()
same(Race.news(orders(), group(["me": 20, "r": 24, "m": 21, "t": 30]), &notes, now: noon), "3 friends passed you", "Marta is 1 set ahead. Upper A takes it back.", "three")

// At night it waits for the morning, and says them together.
notes = RaceNotes()
same(Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: at(23, 23, 45)), "Rui passed you", "24 sets to your 20. Upper A takes it back.", at: at(24, 8), "before midnight")
nothing(Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: at(24, 2)), "said once at night too")
same(Race.news(orders(), group(["me": 20, "r": 24, "m": 23]), &notes, now: at(24, 6)), "Marta and Rui passed you", "Marta is 3 sets ahead. Upper A takes it back.", at: at(24, 8), "after midnight, with the one that waits")
same(Race.news(orders(), group(["me": 20, "r": 24, "m": 23, "t": 25]), &notes, now: at(24, 8)), "Tiago passed you", "25 sets to your 20. Upper A takes it back.", "the night is over")
notes = RaceNotes()
same(Race.news(orders(quiet: ["01:00", "09:30"]), group(["me": 20, "r": 24]), &notes, now: at(24, 0, 30)), "Rui passed you", "24 sets to your 20. Upper A takes it back.", "awake until one")

// The app plans its reminders again: what waits stays, unless the app knows already or you did more.
notes = RaceNotes()
let night = at(23, 23, 45)
_ = Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: night)
same(Race.waiting(orders(), notes, now: night), "Rui passed you", "24 sets to your 20. Upper A takes it back.", at: at(24, 8), "it still waits")
nothing(Race.waiting(orders(ahead: ["m", "t"]), notes, now: night), "the app saw it")
nothing(Race.waiting(orders(mine: 23), notes, now: night), "you did more")
nothing(Race.waiting(orders(), notes, now: at(24, 9)), "it was said this morning")
same(Race.news(orders(), group(["me": 20, "r": 24, "t": 21]), &notes, now: noon), "Tiago passed you", "21 sets to your 20. Upper A takes it back.", "by day")
nothing(Race.waiting(orders(), notes, now: noon), "nothing waits by day")

// The end of the week.
notes = RaceNotes()
same(Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: at(27, 15)), "Rui passed you", "24 sets to your 20, and the week ends tonight.", "Sunday")
notes = RaceNotes()
nothing(Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: at(27, 23, 50)), "by Monday morning it is over")
nothing(Race.news(orders(), group(["me": 20, "r": 24]), &notes, now: at(28, 12)), "a new week")
nothing(Race.news(orders(), group(["me": 20, "r": 24], from: "2026-12-14"), &notes, now: noon), "a friend's last week")
nothing(Race.news(orders(mute: ["2026-12-23"]), group(["me": 20, "r": 24]), &notes, now: noon), "a day off")

// What JavaScript sends, and members without scores.
let sent = "{\"url\":\"https://s.example/groups/A/scores\",\"body\":\"{}\",\"id\":\"me\",\"from\":\"2026-12-21\",\"mine\":3,\"ahead\":[\"r\"],\"quiet\":[\"23:30\",\"08:00\"],\"mute\":[],\"next\":null}"
precondition(try! JSONDecoder().decode(RaceOrders.self, from: Data(sent.utf8)).next == nil)
precondition(try! JSONDecoder().decode(RaceAnswer.self, from: Data("{\"members\":[{\"id\":\"r\",\"name\":\"Rui\",\"at\":1,\"scores\":{\"week\":null}},{\"id\":\"m\",\"name\":\"Marta\",\"at\":1,\"scores\":null}]}".utf8)).members[0].scores?.week == nil)
print("race tests: all good")
