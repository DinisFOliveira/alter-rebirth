import SwiftUI

/// Today's habits, the core ones left first. A tap ticks, another one takes it back.
struct TodayView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]
  /// Just ticked: they stay where they are until you stop, so the next tap doesn't land on another one.
  @State private var settling: Set<String> = []
  @State private var taps = 0

  var body: some View {
    let habits = phone.snapshot?.habits ?? []
    let left = habits.filter { !phone.isDone($0) || settling.contains($0.key) }
    let core = left.filter(\.core)
    let more = left.filter { !$0.core }
    let done = habits.filter { phone.isDone($0) && !settling.contains($0.key) }
    List {
      // One section, so the first habit comes right after the buttons.
      Section {
        Actions(path: $path)
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets())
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
    // The corner is empty on every watch: the alter lives there, and the buttons get its place.
    .toolbar {
      ToolbarItem(placement: .topBarLeading) {
        Button { path = [.alter] } label: {
          AlterRing(picture: phone.picture, done: phone.core.done, total: phone.core.total, color: Color(hex: phone.snapshot?.alter.color ?? ""))
        }
          .buttonStyle(.plain)
          .accessibilityLabel(phone.snapshot?.alter.label ?? "Your alter")
      }
    }
    // Over the list and never in it: when it comes and goes, nothing moves under your finger.
    // On the left, so the circles stay free: three in a row are ticked without waiting for it to go.
    .overlay(alignment: .bottomLeading) {
      if let note = phone.note {
        UndoButton(note: note)
          .padding(.horizontal, 4)
          .transition(.move(edge: .bottom).combined(with: .opacity))
      }
    }
    .animation(.snappy, value: phone.note?.id)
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
    // The plan goes by the number, not by the tick.
    if let weigh = phone.snapshot?.weigh, weigh.key == habit.key, !phone.isDone(habit), phone.isOld || weigh.today != true {
      path = [.weigh(habit.key)]
      return
    }
    settling.insert(habit.key)
    taps += 1
    let mine = taps
    withAnimation(.snappy) { phone.toggle(habit) }
    // Only after the last one: ticking three in a row, none of them moves in between.
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) {
      if mine == taps { withAnimation(.snappy) { settling.removeAll() } }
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
      .frame(minHeight: isSmall ? 44 : habit.core && !done ? 50 : 46)
    }
    .listRowInsets(EdgeInsets(top: 0, leading: 10, bottom: 0, trailing: 8))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(habit.name)
    .accessibilityValue(done ? "Done" : "Not done")
    .accessibilityHint(habit.core ? "Core habit" : "")
    .accessibilityAddTraits(.isButton)
  }
}

/// What you do from the wrist, and the calories that are left, each with its number of today.
private struct Actions: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]

  var body: some View {
    HStack(spacing: 4) {
      if let water = phone.snapshot?.water {
        Tile(symbol: "drop.fill", text: litres(phone.water), color: Theme.water, part: water.goal > 0 ? Double(phone.water) / Double(water.goal) : 0) { phone.drink(250) }
          .accessibilityLabel("Drank 250 millilitres")
          .accessibilityValue("\(litres(phone.water)) today")
      }
      Tile(symbol: "eurosign", text: money.text, color: money.over ? Color.orange : Theme.done) { path = [.amount] }
        .accessibilityLabel("Log a spend")
        .accessibilityValue(money.spoken)
      if let food = phone.food {
        Tile(symbol: "fork.knife", text: food.figure, color: Color(hex: food.color), part: food.part) { path = [.food] }
          .accessibilityLabel("Calories")
          .accessibilityValue("\(food.figure) \(food.caption)")
      }
      TimelineView(.periodic(from: .now, by: 20)) { moment in
        Tile(symbol: "timer", text: focus(at: moment.date), color: Theme.gold, part: phone.focus?.part(at: moment.date) ?? 0) { path = [.focus] }
          .accessibilityLabel("Focus")
          .accessibilityValue(phone.focus == nil ? "" : "\(focus(at: moment.date) ?? "") left")
      }
    }
    .buttonStyle(.plain)
  }

  /// The minutes a focus still has, or its name.
  private func focus(at date: Date) -> String? {
    guard let focus = phone.focus else { return isTight ? nil : "Focus" }
    let left = max(1, Int((focus.end.timeIntervalSince(date) / 60).rounded(.up)))
    return isTight ? "\(left)" : "\(left) min"
  }

  /// Four in a row on a small watch: only numbers fit, no words beside them.
  private var isTight: Bool { isSmall && phone.food != nil && phone.snapshot?.water != nil }

  /// What today can still spend, or what you spent when there's no budget.
  private var money: (text: String, spoken: String, over: Bool) {
    if let left = phone.left { return worded(left, left < 0 ? "over" : "left", over: left < 0) }
    if let spent = phone.spentToday, spent > 0 { return worded(spent, "today") }
    return ("Spend", "", false)
  }

  private func worded(_ cents: Int, _ word: String, over: Bool = false) -> (text: String, spoken: String, over: Bool) {
    let all = "\(wholeEuros(cents)) \(word)"
    return (isTight ? wholeEuros(cents) : all, all, over)
  }
}

/// A wide button that fills from the bottom when there is something to fill.
private struct Tile: View {
  let symbol: String
  /// Nothing under the symbol where a word doesn't fit.
  let text: String?
  let color: Color
  var part = 0.0
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      VStack(spacing: 1) {
        Image(systemName: symbol).font(.system(size: isSmall ? 17 : 20, weight: .semibold)).foregroundStyle(color)
        if let text {
          Text(text)
            .font(.system(size: isSmall ? 11 : 13, weight: .semibold, design: .rounded))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, 2)
        }
      }
      .frame(maxWidth: .infinity, minHeight: isSmall ? 46 : 54)
      .background {
        ZStack {
          color.opacity(0.16)
          color.opacity(0.32).scaleEffect(x: 1, y: max(0, min(1, part)), anchor: .bottom)
        }
      }
      .clipShape(RoundedRectangle(cornerRadius: 14))
      .contentShape(Rectangle())
    }
    .animation(.snappy, value: part)
  }
}

/// What was just logged. All of it takes it back.
struct UndoButton: View {
  @EnvironmentObject private var phone: PhoneLink
  let note: PhoneLink.Note

  var body: some View {
    Button(action: phone.undo) {
      HStack(spacing: 6) {
        Image(systemName: "arrow.uturn.backward").font(.footnote.bold())
        Text(note.text).font(.system(.footnote, design: .rounded, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.6)
      }
      .foregroundStyle(Theme.gold)
      .padding(.horizontal, 12)
      .frame(maxWidth: isSmall ? 120 : 142, minHeight: 42)
      // Solid: it lies over the habits.
      .background(Color(white: 0.24), in: Capsule())
      .contentShape(Capsule())
    }
    .buttonStyle(.plain)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Undo \(note.text)")
    .accessibilityAddTraits(.isButton)
  }
}

/// Your alter inside the ring of the day's core habits.
private struct AlterRing: View {
  let picture: UIImage?
  let done: Int
  let total: Int
  let color: Color

  var body: some View {
    let part = total > 0 ? Double(done) / Double(total) : 0
    let size: CGFloat = isSmall ? 32 : 38
    ZStack {
      if let picture {
        Image(uiImage: picture).resizable().scaledToFill().clipShape(Circle())
      } else {
        Text("\(done)/\(total)").font(.system(.footnote, design: .rounded, weight: .semibold)).monospacedDigit()
      }
      Circle().stroke(Theme.card, lineWidth: 3)
      Circle()
        .trim(from: 0, to: part)
        .stroke(part >= 1 ? Theme.done : color, style: StrokeStyle(lineWidth: 3, lineCap: .round))
        .rotationEffect(.degrees(-90))
    }
    .frame(width: size, height: size)
    .contentShape(Circle())
    .animation(.snappy, value: done)
  }
}
