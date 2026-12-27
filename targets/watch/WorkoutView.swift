import SwiftUI

/// The workout that is open on the iPhone, one set at a time, so the iPhone can stay in your pocket.
struct WorkoutView: View {
  @EnvironmentObject private var phone: PhoneLink
  /// The exercise picked here, until the iPhone says you're on another one.
  @State private var picked: Int?
  /// The weight you changed here, by exercise: the sets after it start from that one too.
  @State private var weights: [Int: Double] = [:]

  var body: some View {
    let left = phone.setsLeft
    let at = picked ?? phone.workout?.at ?? 0
    let set = left.first { $0.ex == at } ?? left.first
    Group {
      if let set {
        if let rest = phone.rest {
          RestView(rest: rest, next: set)
        } else {
          SetView(set: set, kg: weight(set), others: others(left, set)) { reps, kg in
            picked = set.ex
            if let kg, kg != weight(set), !isWarmup(set) { weights[set.ex] = kg }
            withAnimation(.snappy) { phone.finish(set, reps: reps, kg: kg) }
          } change: {
            picked = others(left, set)?.ex
            phone.play(.click)
          }
          // Changed on the iPhone meanwhile, it starts again from the new numbers.
          .id("\(set.key) \(set.load) \(set.reps)")
        }
      } else {
        VStack(spacing: 8) {
          Image(systemName: "checkmark.circle.fill").font(.system(size: 44)).foregroundStyle(Theme.done)
          Text("Every set done").font(.system(.title3, design: .rounded, weight: .bold))
          Text("Finish the workout on your iPhone.").font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
          if let note = phone.note { UndoButton(note: note) }
        }
      }
    }
    .navigationTitle(phone.rest != nil && set != nil ? "Rest" : phone.workout?.title ?? "Workout")
    .onChange(of: phone.workout?.at) { picked = nil }
  }

  private func isWarmup(_ set: Snapshot.WorkoutSet) -> Bool { set.label == "Warm-up" }

  private func weight(_ set: Snapshot.WorkoutSet) -> Double? {
    guard let kg = set.kg else { return nil }
    return isWarmup(set) ? kg : weights[set.ex] ?? kg
  }

  /// The next exercise with sets to do, for when the machine is taken. After the last one comes the first.
  private func others(_ left: [Snapshot.WorkoutSet], _ set: Snapshot.WorkoutSet) -> Snapshot.WorkoutSet? {
    left.first { $0.ex > set.ex } ?? left.first { $0.ex != set.ex }
  }
}

private struct SetView: View {
  let set: Snapshot.WorkoutSet
  let others: Snapshot.WorkoutSet?
  let finish: (Int, Double?) -> Void
  let change: () -> Void
  @State private var reps: Int
  @State private var kg: Double?
  /// What − and + change: the reps, or the weight.
  @State private var weighing: Bool

  init(
    set: Snapshot.WorkoutSet, kg: Double?, others: Snapshot.WorkoutSet?, finish: @escaping (Int, Double?) -> Void,
    change: @escaping () -> Void
  ) {
    self.set = set
    self.others = others
    self.finish = finish
    self.change = change
    _reps = State(initialValue: set.reps)
    _kg = State(initialValue: kg)
    // A first time has no weight yet: that is the question.
    _weighing = State(initialValue: kg == 0)
  }

  var body: some View {
    ScrollView {
      // On the small ones too, "Set done" is there without scrolling.
      VStack(spacing: isSmall ? 2 : 6) {
        VStack(spacing: 0) {
          Text(set.name).font(.system(.headline, design: .rounded)).lineLimit(2).minimumScaleFactor(0.8).multilineTextAlignment(.center)
          // The weight is under the reps, unless an iPhone app from before that only says it here.
          Text(set.load.isEmpty || kg != nil ? set.label : "\(set.label) · \(set.load)").font(.footnote).foregroundStyle(.secondary)
        }
        HStack(spacing: 2) {
          step(-1, "minus")
          middle
          step(1, "plus")
        }
        Button { finish(reps, kg) } label: {
          Text(kg != 0 ? "Set done" : set.bare == true ? "No weight" : "What weight?").font(.system(.headline, design: .rounded)).frame(maxWidth: .infinity, minHeight: isSmall ? 26 : 34)
        }
        .buttonStyle(.borderedProminent)
        .tint(Theme.accent)
        .disabled(kg == 0 && set.bare != true)
        .modifier(DoubleTap())
        if let others {
          Button(action: change) {
            Label(others.name, systemImage: "arrow.right").font(.footnote).lineLimit(1).frame(maxWidth: .infinity)
          }
          .accessibilityLabel("Do \(others.name) instead")
        }
      }
    }
  }

  /// The reps and the weight. The big one is what − and + change; a tap swaps them.
  @ViewBuilder
  private var middle: some View {
    if let kg {
      Button { withAnimation(.snappy) { weighing.toggle() } } label: {
        VStack(spacing: 1) {
          number(weighing ? short(kg) : "\(reps)", weighing ? "kg" : set.unit)
          Text(weighing ? "\(reps) \(set.unit)" : kg == 0 ? "weight" : "\(short(kg)) kg")
            .font(.system(.footnote, design: .rounded, weight: .semibold))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, 8)
            .frame(minHeight: 24)
            .background(Theme.card, in: Capsule())
        }
        .frame(maxWidth: .infinity)
        .contentShape(Rectangle())
      }
      .buttonStyle(.plain)
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(weighing ? "Change the reps" : "Change the weight")
      .accessibilityValue("\(reps) \(set.unit), \(short(kg)) kg")
      .accessibilityAddTraits(.isButton)
    } else {
      number("\(reps)", set.unit).frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
  }

  private func number(_ text: String, _ unit: String) -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 2) {
      Text(text).font(.system(size: isSmall ? 29 : 32, weight: .bold, design: .rounded)).monospacedDigit()
      Text(unit).font(.caption2).foregroundStyle(.secondary)
    }
    .lineLimit(1)
    .minimumScaleFactor(0.6)
  }

  private func step(_ by: Int, _ symbol: String) -> some View {
    Button { adjust(by: by) } label: {
      Image(systemName: symbol).font(.headline).frame(width: 46, height: 46).background(Theme.card, in: Circle())
    }
    .buttonStyle(.plain)
    // Held down it keeps going: from 20 to 60 kg is 16 taps.
    .buttonRepeatBehavior(.enabled)
    .accessibilityLabel(by < 0 ? "Less" : "More")
  }

  private func adjust(by: Int) {
    if weighing, let now = kg {
      let one = set.step ?? 2.5
      kg = max(set.bare == true ? 0 : one, min(999, now + Double(by) * one))
    } else {
      reps = max(1, min(999, reps + by))
    }
  }
}

/// Tapping two fingers together does it too (watchOS 11): your hands are busy.
private struct DoubleTap: ViewModifier {
  func body(content: Content) -> some View {
    if #available(watchOS 11.0, *) {
      content.handGestureShortcut(.primaryAction)
    } else {
      content
    }
  }
}

private struct RestView: View {
  @EnvironmentObject private var phone: PhoneLink
  let rest: PhoneLink.Rest
  let next: Snapshot.WorkoutSet

  var body: some View {
    VStack(spacing: 4) {
      Text(timerInterval: rest.from...rest.ends, countsDown: true)
        .font(.system(size: 50, weight: .bold, design: .rounded))
        .monospacedDigit()
        .foregroundStyle(Theme.accent)
      ProgressView(timerInterval: rest.from...rest.ends, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
        .tint(Theme.accent)
      Text("\(next.name) · \(next.label)").font(.footnote).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.75)
      Spacer(minLength: 0)
      // Both at once: with the undo in its place, the first seconds of a rest couldn't be skipped.
      HStack(spacing: 6) {
        if let note = phone.note {
          Button("Undo", action: phone.undo).tint(Theme.gold).accessibilityLabel("Undo \(note.text)")
        }
        Button("I'm ready", action: phone.skipRest)
      }
      .buttonStyle(.bordered)
      .font(.system(.footnote, design: .rounded, weight: .semibold))
      .lineLimit(1)
      .minimumScaleFactor(0.7)
    }
  }
}
