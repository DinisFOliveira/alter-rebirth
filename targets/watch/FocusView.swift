import SwiftUI

/// The focus timer, started from the wrist with the iPhone out of the way. There is only one: it is the iPhone's too.
struct FocusView: View {
  @EnvironmentObject private var phone: PhoneLink
  /// The crown turns it, and − and + too.
  @State private var minutes = 25.0
  /// The crown can move it before the page is there, so its value doesn't say that it is new.
  @State private var started = false
  @FocusState private var turning: Bool

  // The same as on the iPhone (FOCUS_RANGE in life.js).
  private static let least = 15.0
  private static let most = 120.0
  private static let step = 5.0
  private static let line: CGFloat = isSmall ? 8 : 10

  var body: some View {
    Group {
      if let focus = phone.focus { running(focus) } else { pick }
    }
    .navigationTitle("Focus")
    .onAppear {
      if !started, let usual = phone.snapshot?.focus?.minutes { minutes = min(Self.most, max(Self.least, usual)) }
      started = true
      turning = true
    }
  }

  private var now: Int { Int((minutes / Self.step).rounded() * Self.step) }

  private var pick: some View {
    VStack(spacing: isSmall ? 4 : 8) {
      Spacer(minLength: 0)
      HStack(spacing: 2) {
        change(-Self.step, "minus")
        HStack(alignment: .firstTextBaseline, spacing: 2) {
          Text("\(now)").font(.system(size: isSmall ? 36 : 44, weight: .bold, design: .rounded)).monospacedDigit()
          Text("min").font(.caption2).foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity)
        .focusable()
        .focused($turning)
        .digitalCrownRotation($minutes, from: Self.least, through: Self.most, by: Self.step, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Focus length")
        .accessibilityValue("\(now) minutes")
        change(Self.step, "plus")
      }
      Spacer(minLength: 0)
      Button { phone.startFocus(now) } label: {
        Text("Start").font(.system(.headline, design: .rounded)).frame(maxWidth: .infinity, minHeight: isSmall ? 26 : 32)
      }
      .buttonStyle(.borderedProminent)
      .tint(Theme.accent)
    }
    .padding(.horizontal, 2)
  }

  private func change(_ by: Double, _ symbol: String) -> some View {
    Button {
      minutes = min(Self.most, max(Self.least, Double(now) + by))
      phone.play(.click)
    } label: {
      Image(systemName: symbol).font(.headline).frame(width: isSmall ? 40 : 46, height: isSmall ? 40 : 46).background(Theme.card, in: Circle())
    }
    .buttonStyle(.plain)
    // Held down it keeps going.
    .buttonRepeatBehavior(.enabled)
    .accessibilityLabel(by < 0 ? "Less" : "More")
  }

  private func running(_ focus: PhoneLink.Focus) -> some View {
    VStack(spacing: isSmall ? 4 : 8) {
      ZStack {
        Circle().stroke(Theme.card, lineWidth: Self.line)
        TimelineView(.periodic(from: focus.start, by: 5)) { moment in
          Circle()
            .trim(from: 0, to: focus.part(at: moment.date))
            .stroke(Theme.gold, style: StrokeStyle(lineWidth: Self.line, lineCap: .round))
            .rotationEffect(.degrees(-90))
        }
        Text(timerInterval: focus.start...focus.end, countsDown: true)
          .font(.system(size: isSmall ? 26 : 32, weight: .semibold, design: .rounded))
          .monospacedDigit()
          .multilineTextAlignment(.center)
          .lineLimit(1)
          .minimumScaleFactor(0.6)
          .padding(.horizontal, Self.line + 4)
          .accessibilityLabel("Time left")
      }
      .padding(Self.line / 2)
      .aspectRatio(1, contentMode: .fit)
      .frame(maxHeight: .infinity)
      Button { phone.stopFocus() } label: {
        Text("Stop").font(.system(.footnote, design: .rounded, weight: .semibold)).frame(maxWidth: .infinity, minHeight: isSmall ? 20 : 24)
      }
    }
    .padding(.horizontal, 2)
  }
}
