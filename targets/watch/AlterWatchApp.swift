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
  /// A spend: how much, and then what for. The amount is in cents.
  case amount
  case category(Int)
  case again
  case food
  case focus
  case weigh(String)
  case alter
}

/// Everything starts from today's habits: no pages to swipe, and the crown only scrolls.
struct MainView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Environment(\.scenePhase) private var phase
  @State private var path: [Page] = []
  @State private var away: Date?

  private static let forgotten: TimeInterval = 120

  var body: some View {
    NavigationStack(path: $path) {
      TodayView(path: $path)
        .navigationDestination(for: Page.self) { page in
          switch page {
          case .workout: WorkoutView()
          case .amount: AmountView(path: $path)
          case .category(let cents): CategoryView(cents: cents)
          case .again: AgainView()
          case .food: FoodView()
          case .focus: FocusView()
          case .weigh(let key): WeighView(key: key, path: $path)
          case .alter: AlterView()
          }
        }
    }
    .overlay {
      if phone.party { PartyView() }
    }
    .overlay {
      if let receipt = phone.receipt {
        ReceiptView(receipt: receipt) { path = [] }
      }
    }
    // While you train the watch is for that: it opens on the set you're on.
    .onChange(of: phone.workout != nil, initial: true) { _, training in
      if training, path.isEmpty { path = [.workout] }
      if !training { path.removeAll { $0 == .workout } }
    }
    // Away for longer than a moment, it starts again from today: not from an amount half typed this morning.
    .onChange(of: phase) { _, now in
      if now == .background { away = Date() }
      guard now == .active, let since = away else { return }
      away = nil
      if Date().timeIntervalSince(since) > Self.forgotten { path = phone.workout != nil ? [.workout] : phone.focus != nil ? [.focus] : [] }
    }
    // From the money on the watch face: straight to a new amount, over whatever was open.
    .onOpenURL { url in
      guard url.host() == "spend" else { return }
      away = nil
      path = []
      DispatchQueue.main.async { path = [.amount] }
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

/// Your alter, as big as the watch allows. A tap and it says something else.
struct AlterView: View {
  @EnvironmentObject private var phone: PhoneLink
  @State private var turn = Calendar.current.component(.hour, from: Date())

  var body: some View {
    Button {
      turn += 1
      phone.play(.click)
    } label: {
      VStack(spacing: 4) {
        if let picture = phone.picture {
          Image(uiImage: picture).resizable().scaledToFit().frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
          Spacer(minLength: 0)
        }
        Text(line)
          .font(.system(.footnote, design: .rounded, weight: .medium))
          .multilineTextAlignment(.center)
          .lineLimit(3)
          .minimumScaleFactor(0.85)
          .frame(maxWidth: .infinity)
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .padding(.horizontal, 6)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(phone.snapshot?.alter.label ?? "Your alter")
    .accessibilityValue(line)
    .accessibilityHint("Says something else")
    .accessibilityAddTraits(.isButton)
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
