import SwiftUI
import WatchKit

/// A craving, or the urge to scroll: one minute of breathing you can follow with your eyes closed, by the taps on
/// the wrist. The same light as on the iPhone (HardMoment.js). It needs nothing from it, and like there it isn't kept anywhere.
struct HardMomentView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Environment(\.accessibilityReduceMotion) private var still
  @Binding var path: [Page]
  @State private var word = "Get comfortable"
  @State private var light = 0.0
  @State private var breath = 0
  @State private var round = 0
  @State private var done = false
  @State private var awake = Awake()

  private struct Part {
    let word: String
    let seconds: Double
    let light: Double
    let tap: WKHapticType
  }

  private static let breaths = 5
  // Five of these make the minute. Up, a tick and down feel different with your eyes closed.
  private static let parts = [
    Part(word: "Breathe in", seconds: 4, light: 1, tap: .directionUp),
    Part(word: "Hold", seconds: 2, light: 1, tap: .click),
    Part(word: "Breathe out", seconds: 6, light: 0, tap: .directionDown),
  ]

  var body: some View {
    ZStack {
      Theme.night.ignoresSafeArea()
      if done { end } else { breathing }
    }
    .navigationTitle(done ? "" : "One minute")
    // Leaving the page stops it.
    .task(id: round) { await breathe() }
    .onDisappear { awake.stop() }
  }

  private var breathing: some View {
    VStack(spacing: 8) {
      ZStack {
        ring(1, 0.10)
        ring(0.78, 0.18)
        ring(0.56, 0.35)
        ring(0.34, 1)
      }
      .frame(maxHeight: .infinity)
      .accessibilityHidden(true)
      Text(word).font(.system(.title3, design: .rounded, weight: .semibold))
      HStack(spacing: 6) {
        ForEach(0..<Self.breaths, id: \.self) { n in
          Circle().fill(Theme.gold.opacity(n < breath ? 1 : 0.25)).frame(width: 6, height: 6)
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("Breath \(min(breath + 1, Self.breaths)) of \(Self.breaths)")
    }
    .padding(.bottom, 4)
  }

  private func ring(_ size: Double, _ strength: Double) -> some View {
    Circle()
      .fill(Theme.gold.opacity(strength))
      .scaleEffect((still ? 1 : 0.45 + 0.55 * light) * size)
      .opacity(still ? 0.35 + 0.65 * light : 1)
  }

  private var end: some View {
    ScrollView {
      VStack(spacing: 6) {
        Text("You stayed with it").font(.system(.title3, design: .rounded, weight: .bold))
        // Your own plan, when you made one: the minute after this one is the one that counts.
        if let instead = phone.snapshot?.instead {
          Text("Now, for ten minutes:").font(.footnote).foregroundStyle(.secondary)
          Text(instead).font(.system(.headline, design: .rounded)).foregroundStyle(Theme.gold)
        } else {
          Text("It gets quieter every time you do.").font(.footnote).foregroundStyle(.secondary)
        }
        Button("Back to my day") { path.removeAll { $0 == .hardMoment } }
          .buttonStyle(.borderedProminent)
          .tint(Theme.accent)
          .padding(.top, 6)
        Button("Once more") { round += 1 }
      }
      .multilineTextAlignment(.center)
      .padding(.horizontal, 4)
    }
  }

  private func breathe() async {
    done = false
    breath = 0
    light = 0
    word = "Get comfortable"
    awake.start()
    do {
      try await Task.sleep(for: .seconds(2.5))
      for _ in 0..<Self.breaths {
        for part in Self.parts {
          word = part.word
          phone.play(part.tap)
          withAnimation(.easeInOut(duration: part.seconds)) { light = part.light }
          try await Task.sleep(for: .seconds(part.seconds))
        }
        breath += 1
      }
    } catch {
      return
    }
    phone.play(.success)
    withAnimation { done = true }
    awake.stop()
  }
}
