import SwiftUI
import WatchKit

/// Today's habits, the core ones left first. A tap ticks, another one takes it back.
struct TodayView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]
  /// Just ticked: they stay where they are for a moment, so the next tap doesn't land on another one.
  @State private var settling: Set<String> = []

  var body: some View {
    let habits = phone.snapshot?.habits ?? []
    let left = habits.filter { !phone.isDone($0) || settling.contains($0.key) }
    let core = left.filter(\.core)
    let more = left.filter { !$0.core }
    let done = habits.filter { phone.isDone($0) && !settling.contains($0.key) }
    List {
      // One section, so the first habit comes right after what the alter says about it.
      Section {
        Top(path: $path)
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets(top: 0, leading: 4, bottom: 0, trailing: 4))
        if let workout = phone.workout {
          NavigationLink(value: Page.workout) {
            HStack(spacing: 8) {
              Image(systemName: "dumbbell.fill")
              Text(workout.title).font(.headline).lineLimit(1)
            }
          }
          .listItemTint(Theme.accent)
        }
        rows(core)
      }
      if !more.isEmpty { Section(core.isEmpty ? "Left" : "Also today") { rows(more) } }
      if !done.isEmpty { Section("Done") { rows(done) } }
    }
    .navigationTitle(title)
    // Small, beside the time: the big one takes the place of a habit.
    .navigationBarTitleDisplayMode(.inline)
  }

  private var title: String {
    let core = phone.core
    if core.total == 0 { return "Today" }
    return core.done >= core.total ? "Perfect day" : "\(core.total - core.done) to go"
  }

  private func rows(_ habits: [Snapshot.Habit]) -> some View {
    ForEach(habits) { habit in
      HabitRow(habit: habit, done: phone.isDone(habit)) { tick(habit) }
    }
  }

  private func tick(_ habit: Snapshot.Habit) {
    let ticking = !phone.isDone(habit)
    if ticking { settling.insert(habit.key) }
    withAnimation(.snappy) { phone.toggle(habit) }
    guard ticking else { return }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) {
      withAnimation(.snappy) { _ = settling.remove(habit.key) }
    }
  }
}

private struct HabitRow: View {
  let habit: Snapshot.Habit
  let done: Bool
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        Text(habit.emoji)
        Text(habit.name)
          .font(.system(.body, design: .rounded, weight: habit.core && !done ? .semibold : .regular))
          .lineLimit(2)
          .minimumScaleFactor(0.7)
          .foregroundStyle(done ? .secondary : .primary)
        Spacer(minLength: 2)
        Image(systemName: done ? "checkmark.circle.fill" : "circle")
          .font(.title2)
          .foregroundStyle(done ? Theme.done : habit.core ? Theme.accent : Color.secondary)
          .contentTransition(.symbolEffect(.replace))
      }
      .frame(minHeight: habit.core && !done ? 50 : 44)
    }
    .listRowInsets(EdgeInsets(top: 0, leading: 10, bottom: 0, trailing: 8))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(habit.name)
    .accessibilityValue(done ? "Done" : "Not done")
    .accessibilityHint(habit.core ? "Core habit" : "")
    .accessibilityAddTraits(.isButton)
  }
}

/// The 40 and 41 mm ones: four round buttons in a row need to be smaller there.
private let small = WKInterfaceDevice.current().screenBounds.width < 180

/// Your alter inside the ring of the day's core habits, and the three things you do from the wrist. Under them, what it
/// thinks of you, or for a few seconds what you just logged, with the way back.
private struct Top: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]
  @State private var turn = Calendar.current.component(.hour, from: Date())

  var body: some View {
    VStack(spacing: 4) {
      HStack(spacing: 0) {
        Button {
          turn += 1
          phone.play(.click)
        } label: {
          AlterRing()
        }
        .accessibilityLabel(phone.snapshot?.alter.label ?? "Your alter")
        .accessibilityHint("Says something else")
        if let water = phone.snapshot?.water {
          Spacer(minLength: 0)
          Round(symbol: "drop.fill", color: Theme.water, part: water.goal > 0 ? Double(phone.water) / Double(water.goal) : 0) { phone.drink(250) }
            .accessibilityLabel("Drank 250 millilitres")
            .accessibilityValue("\(litres(phone.water)) today")
        }
        Spacer(minLength: 0)
        Round(symbol: "eurosign", color: Theme.done) { path = [.spend] }
          .accessibilityLabel("Log a spend")
        Spacer(minLength: 0)
        Round(symbol: "wind", color: Theme.gold) { path = [.hardMoment] }
          .accessibilityLabel("Hard moment")
      }
      .buttonStyle(.plain)
      if let note = phone.note {
        UndoButton(note: note)
      } else {
        Text(line)
          .font(.system(.footnote, design: .rounded, weight: .medium))
          .multilineTextAlignment(.center)
          .lineLimit(3)
          .minimumScaleFactor(0.85)
          .frame(maxWidth: .infinity, minHeight: 38)
      }
    }
    .animation(.snappy, value: phone.note?.id)
  }

  private var line: String {
    guard let snapshot = phone.snapshot else { return "" }
    // Weekly ones are never late, and the evening's wait for the evening.
    let early = Calendar.current.component(.hour, from: Date()) < 17
    let left = snapshot.habits.filter { !phone.isDone($0) && !$0.weekly && !(early && $0.evening) }
    let next = left.first(where: \.core) ?? left.first
    let lines = next == nil ? snapshot.alter.done : snapshot.alter.todo
    guard !lines.isEmpty else { return "" }
    return lines[turn % lines.count].replacingOccurrences(of: "{habit}", with: next?.name ?? "")
  }
}

/// What was just logged. All of it takes it back.
struct UndoButton: View {
  @EnvironmentObject private var phone: PhoneLink
  let note: PhoneLink.Note

  var body: some View {
    Button(action: phone.undo) {
      HStack(spacing: 6) {
        Image(systemName: "checkmark").font(.footnote.bold()).foregroundStyle(Theme.done)
        Text(note.text).font(.system(.footnote, design: .rounded, weight: .medium)).lineLimit(1).minimumScaleFactor(0.6)
        Spacer(minLength: 2)
        Text("Undo").font(.system(.footnote, design: .rounded, weight: .bold)).foregroundStyle(Theme.gold)
      }
      .padding(.horizontal, 12)
      .frame(maxWidth: .infinity, minHeight: 38)
      .background(Theme.card, in: Capsule())
      .contentShape(Capsule())
    }
    .buttonStyle(.plain)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Undo \(note.text)")
    .accessibilityAddTraits(.isButton)
  }
}

/// A round button, with a ring that fills when there is something to fill.
private struct Round: View {
  let symbol: String
  let color: Color
  var part = 0.0
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: symbol)
        .font(.system(.title3, design: .rounded, weight: .semibold))
        .foregroundStyle(color)
        .frame(width: small ? 33 : 40, height: small ? 33 : 40)
        .background(color.opacity(0.16), in: Circle())
        .overlay {
          Circle().trim(from: 0, to: min(1, part)).stroke(color, style: StrokeStyle(lineWidth: 3, lineCap: .round)).rotationEffect(.degrees(-90))
        }
        // The finger gets more than the eye.
        .frame(minHeight: 48)
        .contentShape(Rectangle())
    }
    .animation(.snappy, value: part)
  }
}

private struct AlterRing: View {
  @EnvironmentObject private var phone: PhoneLink

  var body: some View {
    let core = phone.core
    let part = core.total > 0 ? Double(core.done) / Double(core.total) : 0
    ZStack {
      if let picture = phone.picture {
        Image(uiImage: picture).resizable().scaledToFill().clipShape(Circle())
      } else {
        Text("\(core.done)/\(core.total)").font(.system(.footnote, design: .rounded, weight: .semibold)).monospacedDigit()
      }
      Circle().stroke(Theme.card, lineWidth: 3)
      Circle()
        .trim(from: 0, to: part)
        .stroke(part >= 1 ? Theme.done : Color(hex: phone.snapshot?.alter.color ?? ""), style: StrokeStyle(lineWidth: 3, lineCap: .round))
        .rotationEffect(.degrees(-90))
    }
    .frame(width: small ? 42 : 48, height: small ? 42 : 48)
    .contentShape(Circle())
    .animation(.snappy, value: core.done)
  }
}
