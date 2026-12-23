import SwiftUI

@main
struct AlterWatchApp: App {
  @StateObject private var phone = PhoneLink()
  @Environment(\.scenePhase) private var phase

  var body: some Scene {
    WindowGroup {
      Group {
        if phone.snapshot == nil {
          FirstOpenView()
        } else {
          // Side by side, so the crown is free to scroll the habits and to pick an amount.
          TabView {
            HabitsView()
            SpendView()
            AlterView()
          }
          .tabViewStyle(.page)
        }
      }
      .overlay { if phone.party { PartyView() } }
      .environmentObject(phone)
      .preferredColorScheme(.dark)
      .onChange(of: phase) { _, now in
        if now == .active { phone.refresh() }
      }
    }
  }
}

/// Until the iPhone has sent something there is nothing to show.
struct FirstOpenView: View {
  var body: some View {
    VStack(spacing: 8) {
      Image(systemName: "iphone").font(.title2).foregroundStyle(Theme.accent)
      Text("Open Alter Rebirth on your iPhone").font(.headline).multilineTextAlignment(.center)
      Text("Your habits come over by themselves.").font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
    }
    .padding()
  }
}

/// Every core habit done: a short party, with a tap on the wrist.
struct PartyView: View {
  @State private var shown = false

  var body: some View {
    VStack(spacing: 4) {
      Text("🔥").font(.system(size: 54)).scaleEffect(shown ? 1 : 0.3)
      Text("Perfect day").font(.system(.title3, design: .rounded, weight: .bold))
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(.black.opacity(0.82))
    .opacity(shown ? 1 : 0)
    .onAppear { withAnimation(.spring(duration: 0.5, bounce: 0.5)) { shown = true } }
    .accessibilityElement(children: .combine)
  }
}
