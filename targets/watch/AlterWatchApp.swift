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
          MainView()
        }
      }
      .environmentObject(phone)
      .preferredColorScheme(.dark)
      .onChange(of: phase) { _, now in
        if now == .active { phone.refresh() }
      }
    }
  }
}

enum Page: Hashable {
  case workout
  case spend
  case amount(String)
  case hardMoment
}

/// Everything starts from today's habits: no pages to swipe, and the crown only scrolls.
struct MainView: View {
  @EnvironmentObject private var phone: PhoneLink
  @State private var path: [Page] = []

  var body: some View {
    NavigationStack(path: $path) {
      TodayView(path: $path)
        .navigationDestination(for: Page.self) { page in
          switch page {
          case .workout: WorkoutView()
          case .spend: SpendView(path: $path)
          case .amount(let category): AmountView(category: category, path: $path)
          case .hardMoment: HardMomentView(path: $path)
          }
        }
    }
    .overlay {
      if phone.party { PartyView() }
    }
    // While you train the watch is for that: it opens on the set you're on.
    .onChange(of: phone.workout != nil, initial: true) { _, training in
      if training, path.isEmpty { path = [.workout] }
      if !training { path.removeAll { $0 == .workout } }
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

/// Every core habit done: your alter has something to say about it.
private struct PartyView: View {
  @EnvironmentObject private var phone: PhoneLink
  @State private var shown = false

  var body: some View {
    VStack(spacing: 4) {
      if let picture = phone.picture {
        Image(uiImage: picture).resizable().scaledToFit().frame(maxHeight: 110).scaleEffect(shown ? 1 : 0.4)
      } else {
        Text("🔥").font(.system(size: 54)).scaleEffect(shown ? 1 : 0.3)
      }
      Text("Perfect day").font(.system(.title3, design: .rounded, weight: .bold))
      if let line = phone.snapshot?.alter.done.first {
        Text(line).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
      }
    }
    .padding(.horizontal, 8)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(.black)
    .opacity(shown ? 1 : 0)
    .onAppear { withAnimation(.spring(duration: 0.5, bounce: 0.5)) { shown = true } }
    .accessibilityElement(children: .combine)
  }
}
