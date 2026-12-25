import SwiftUI

/// What did the scale say? It starts from your last weight, so it is a few notches of the crown, or of − and +.
struct WeighView: View {
  @EnvironmentObject private var phone: PhoneLink
  let key: String
  @Binding var path: [Page]
  /// In tenths of a kilo. The crown turns it, and − and + too.
  @State private var tenths = 0.0
  /// The crown can move it to the start of its range before the page is there, so 0 doesn't say that it is new.
  @State private var started = false
  @FocusState private var turning: Bool

  private static let least = 300.0
  private static let most = 3000.0

  var body: some View {
    let habit = phone.snapshot?.habits.first { $0.key == key }
    VStack(spacing: isSmall ? 4 : 8) {
      Spacer(minLength: 0)
      HStack(spacing: 2) {
        step(-1, "minus")
        HStack(alignment: .firstTextBaseline, spacing: 2) {
          Text(kilos(now)).font(.system(size: isSmall ? 31 : 36, weight: .bold, design: .rounded)).monospacedDigit()
          Text("kg").font(.caption2).foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity)
        .focusable()
        .focused($turning)
        .digitalCrownRotation($tenths, from: Self.least, through: Self.most, by: 1, sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Weight")
        .accessibilityValue("\(kilos(now)) kg")
        step(1, "plus")
      }
      Spacer(minLength: 0)
      Button {
        if let habit { phone.weigh(habit, now) }
        path = []
      } label: {
        Text("Save").font(.system(.headline, design: .rounded)).frame(maxWidth: .infinity, minHeight: isSmall ? 26 : 32)
      }
      .buttonStyle(.borderedProminent)
      .tint(Theme.accent)
      Button {
        if let habit { phone.toggle(habit) }
        path = []
      } label: {
        Text("Just tick it").font(.system(.footnote, design: .rounded, weight: .medium)).foregroundStyle(.secondary).frame(maxWidth: .infinity, minHeight: isSmall ? 28 : 34).contentShape(Rectangle())
      }
      .buttonStyle(.plain)
    }
    .padding(.horizontal, 2)
    .navigationTitle("Weigh in")
    .onAppear {
      if !started { tenths = min(Self.most, max(Self.least, ((phone.snapshot?.weigh?.kg ?? 70) * 10).rounded())) }
      started = true
      turning = true
    }
  }

  private var now: Int { Int(tenths.rounded()) }

  private func step(_ by: Double, _ symbol: String) -> some View {
    Button {
      tenths = min(Self.most, max(Self.least, tenths.rounded() + by))
      phone.play(.click)
    } label: {
      Image(systemName: symbol).font(.headline).frame(width: isSmall ? 40 : 46, height: isSmall ? 40 : 46).background(Theme.card, in: Circle())
    }
    .buttonStyle(.plain)
    // Held down it keeps going.
    .buttonRepeatBehavior(.enabled)
    .accessibilityLabel(by < 0 ? "Less" : "More")
  }
}
