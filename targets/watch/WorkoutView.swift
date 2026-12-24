import SwiftUI

/// The workout that is open on the iPhone, one set at a time, so the iPhone can stay in your pocket.
struct WorkoutView: View {
  @EnvironmentObject private var phone: PhoneLink
  /// The exercise picked here, until the iPhone says you're on another one.
  @State private var picked: Int?

  var body: some View {
    let left = phone.setsLeft
    let at = picked ?? phone.workout?.at ?? 0
    let set = left.first { $0.ex == at } ?? left.first
    Group {
      if let set {
        if let rest = phone.rest {
          RestView(rest: rest, next: set)
        } else {
          SetView(set: set, others: others(left, set)) { reps in
            picked = set.ex
            withAnimation(.snappy) { phone.finish(set, reps: reps) }
          } change: {
            picked = others(left, set)?.ex
            phone.play(.click)
          }
          .id(set.key)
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

  /// The next exercise with sets to do, for when the machine is taken. After the last one comes the first.
  private func others(_ left: [Snapshot.WorkoutSet], _ set: Snapshot.WorkoutSet) -> Snapshot.WorkoutSet? {
    left.first { $0.ex > set.ex } ?? left.first { $0.ex != set.ex }
  }
}

private struct SetView: View {
  let set: Snapshot.WorkoutSet
  let others: Snapshot.WorkoutSet?
  let finish: (Int) -> Void
  let change: () -> Void
  @State private var reps: Int

  init(set: Snapshot.WorkoutSet, others: Snapshot.WorkoutSet?, finish: @escaping (Int) -> Void, change: @escaping () -> Void) {
    self.set = set
    self.others = others
    self.finish = finish
    self.change = change
    _reps = State(initialValue: set.reps)
  }

  var body: some View {
    ScrollView {
      VStack(spacing: 6) {
        VStack(spacing: 0) {
          Text(set.name).font(.system(.headline, design: .rounded)).lineLimit(2).minimumScaleFactor(0.8).multilineTextAlignment(.center)
          Text(set.load.isEmpty ? set.label : "\(set.label) · \(set.load)").font(.footnote).foregroundStyle(.secondary)
        }
        HStack(spacing: 2) {
          step(-1, "minus")
          VStack(spacing: -2) {
            Text("\(reps)").font(.system(size: 34, weight: .bold, design: .rounded)).monospacedDigit().contentTransition(.numericText())
            Text(set.unit).font(.caption2).foregroundStyle(.secondary)
          }
          .frame(maxWidth: .infinity)
          .accessibilityElement(children: .combine)
          step(1, "plus")
        }
        Button { finish(reps) } label: {
          Text("Set done").font(.system(.headline, design: .rounded)).frame(maxWidth: .infinity, minHeight: 34)
        }
        .buttonStyle(.borderedProminent)
        .tint(Theme.accent)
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

  private func step(_ by: Int, _ symbol: String) -> some View {
    Button { withAnimation(.snappy) { reps = max(1, min(999, reps + by)) } } label: {
      Image(systemName: symbol).font(.headline).frame(width: 46, height: 46).background(Theme.card, in: Circle())
    }
    .buttonStyle(.plain)
    .accessibilityLabel(by < 0 ? "One less" : "One more")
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
      if let note = phone.note { UndoButton(note: note) } else { Button("I'm ready", action: phone.skipRest).buttonStyle(.bordered) }
    }
  }
}
