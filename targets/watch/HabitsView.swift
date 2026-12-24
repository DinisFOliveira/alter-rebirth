import SwiftUI

/// Today's habits in the app's parts of the day. A tap ticks, another one takes it back.
struct HabitsView: View {
  @EnvironmentObject private var phone: PhoneLink

  var body: some View {
    let core = phone.core
    NavigationStack {
      List {
        Section {
          HStack(spacing: 10) {
            CoreRing(done: core.done, total: core.total)
            VStack(alignment: .leading, spacing: 1) {
              Text(line(core)).font(.system(.headline, design: .rounded))
              Text("🔥 \(phone.snapshot?.alter.streak ?? 0) in a row").font(.footnote).foregroundStyle(.secondary)
            }
          }
          .listRowBackground(Color.clear)
          .accessibilityElement(children: .combine)
        }
        ForEach(phone.snapshot?.groups ?? []) { group in
          Section(group.title) {
            ForEach(group.habits) { habit in HabitRow(habit: habit) }
          }
        }
      }
      .navigationTitle("Today")
    }
  }

  private func line(_ core: (done: Int, total: Int)) -> String {
    if core.total == 0 { return "Today" }
    return core.done >= core.total ? "Perfect day" : "\(core.total - core.done) to go"
  }
}

private struct HabitRow: View {
  @EnvironmentObject private var phone: PhoneLink
  let habit: Snapshot.Habit

  var body: some View {
    let done = phone.isDone(habit)
    Button {
      withAnimation(.snappy) { phone.toggle(habit) }
    } label: {
      HStack(spacing: 8) {
        Text(habit.emoji)
        Text(habit.name).lineLimit(2).foregroundStyle(done ? .secondary : .primary)
        Spacer(minLength: 4)
        Image(systemName: done ? "checkmark.circle.fill" : "circle")
          .font(.title3)
          .foregroundStyle(done ? Theme.done : habit.core ? Theme.accent : Color.secondary)
          .contentTransition(.symbolEffect(.replace))
      }
    }
    .accessibilityLabel(habit.name)
    .accessibilityValue(done ? "Done" : "Not done")
    .accessibilityHint(habit.core ? "Core habit" : "")
  }
}

/// The core habits as a ring that closes.
struct CoreRing: View {
  let done: Int
  let total: Int

  var body: some View {
    let part = total > 0 ? Double(done) / Double(total) : 0
    ZStack {
      Circle().stroke(Theme.card, lineWidth: 6)
      Circle()
        .trim(from: 0, to: part)
        .stroke(part >= 1 ? Theme.done : Theme.accent, style: StrokeStyle(lineWidth: 6, lineCap: .round))
        .rotationEffect(.degrees(-90))
      Text("\(done)/\(total)").font(.system(.footnote, design: .rounded, weight: .semibold)).monospacedDigit()
    }
    .frame(width: 46, height: 46)
    .animation(.snappy, value: done)
  }
}
