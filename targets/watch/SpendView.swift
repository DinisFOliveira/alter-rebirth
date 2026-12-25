import SwiftUI

/// An amount as two counters, euros and cents, both whole numbers: there is no fraction to go wrong. What you type goes
/// to the one that is on, and so does the crown. Typed like on the iPhone: 1 2 . 5 is 12.50.
struct Amount: Equatable {
  enum Part { case euros, cents }

  static let most = 9999
  private(set) var euros = 0
  private(set) var cents = 0
  private(set) var part = Part.euros
  /// Digits typed since this counter was turned on. The first one starts it again.
  private var typed = 0

  /// All of it in cents.
  var total: Int { euros * 100 + cents }

  mutating func turnOn(_ next: Part) {
    part = next
    typed = 0
  }

  mutating func press(_ digit: Int) {
    switch part {
    case .euros:
      let next = typed == 0 ? digit : euros * 10 + digit
      if next > Amount.most { return }
      euros = next
      typed += 1
    case .cents:
      if typed > 1 { return }
      cents = typed == 0 ? digit * 10 : cents + digit
      typed += 1
    }
  }

  mutating func erase() {
    switch part {
    case .euros:
      euros /= 10
      typed = 1
    case .cents:
      if typed == 2 {
        cents = cents / 10 * 10
        typed = 1
      } else if cents > 0 || typed == 1 {
        cents = 0
        typed = 0
      } else {
        // Nothing left here: back to the euros, right after their last digit.
        part = .euros
        typed = 1
      }
    }
  }

  /// The crown. Cents go round, so 4.99 is one notch back from 4.00.
  mutating func turn(by steps: Int) {
    switch part {
    case .euros: euros = min(Amount.most, max(0, euros + steps))
    case .cents: cents = ((cents + steps) % 100 + 100) % 100
    }
    typed = 0
  }
}

/// How much? The same as on the iPhone: first the amount, then what it was for, and it's logged.
struct AmountView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]
  @State private var amount = Amount()
  @State private var crown = 0.0
  /// Where the crown was the last time it counted.
  @State private var turned = 0
  @FocusState private var turning: Bool

  var body: some View {
    VStack(spacing: 0) {
      HStack(spacing: 2) {
        counter(.euros)
        // The crown belongs to one view, so this one hears it for both counters.
        Text(".")
          .font(numbers)
          .focusable()
          .focused($turning)
          .digitalCrownRotation(
            $crown, from: -100_000, through: 100_000, by: 1, sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: true)
          .accessibilityHidden(true)
        counter(.cents)
        Button {
          amount.erase()
          phone.play(.click)
        } label: {
          Image(systemName: "delete.left").font(.system(size: isSmall ? 17 : 20, weight: .medium))
        }
        .buttonStyle(KeyStyle(color: .clear))
        .frame(width: isSmall ? 36 : 46)
        .accessibilityLabel("Delete the last digit")
      }
      .frame(height: isSmall ? 34 : 42)
      .padding(.bottom, 2)
      HStack(spacing: 0) {
        digit(1)
        digit(2)
        digit(3)
        key(".", name: "Decimal point") { amount.turnOn(.cents) }
      }
      HStack(spacing: 0) {
        digit(4)
        digit(5)
        digit(6)
        digit(0)
      }
      HStack(spacing: 0) {
        digit(7)
        digit(8)
        digit(9)
        next
      }
      // The corners of the screen are round, and a picture from the simulator doesn't show it.
      .padding(.horizontal, isSmall ? 2 : 6)
    }
    .padding(.horizontal, 1)
    .padding(.bottom, isSmall ? 2 : 10)
    // The keys need the room more than the edge does.
    .ignoresSafeArea(edges: .bottom)
    .navigationTitle("Spend")
    .onAppear { turning = true }
    .onChange(of: crown) { _, now in
      let at = Int(now.rounded())
      if at == turned { return }
      amount.turn(by: at - turned)
      turned = at
    }
  }

  private var numbers: Font { .system(size: isSmall ? 23 : 29, weight: .semibold, design: .rounded) }

  /// One of the two numbers. Tapped, it is the one you type in and the crown turns.
  private func counter(_ part: Amount.Part) -> some View {
    let on = amount.part == part
    let number: String = part == .euros ? "€\(amount.euros)" : (amount.cents < 10 ? "0" : "") + "\(amount.cents)"
    return Button {
      amount.turnOn(part)
      turning = true
      phone.play(.click)
    } label: {
      Text(number)
        .font(numbers)
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .foregroundStyle(amount.total == 0 ? Color.secondary : Color.primary)
        .frame(maxWidth: part == .euros ? CGFloat.infinity : (isSmall ? 42 : 52), maxHeight: .infinity)
        .background(Theme.card, in: RoundedRectangle(cornerRadius: 10))
        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(on ? Theme.done : Color.clear, lineWidth: 2) }
        .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityLabel(part == .euros ? "Euros" : "Cents")
    .accessibilityValue("\(part == .euros ? amount.euros : amount.cents)")
  }

  private func digit(_ number: Int) -> some View {
    key("\(number)", name: "\(number)") { amount.press(number) }
  }

  private func key(_ text: String, name: String, action: @escaping () -> Void) -> some View {
    Button {
      action()
      phone.play(.click)
    } label: {
      Text(text).font(.system(size: isSmall ? 21 : 26, weight: .medium, design: .rounded))
    }
    .buttonStyle(KeyStyle())
    .accessibilityLabel(name)
  }

  /// With nothing typed yet it offers what you spent lately.
  private var next: some View {
    let empty = amount.total == 0
    let nothing = empty && (phone.snapshot?.money.again ?? []).isEmpty
    return Button {
      path.append(empty ? Page.again : Page.category(amount.total))
    } label: {
      Image(systemName: empty ? "clock.arrow.circlepath" : "arrow.right").font(.system(size: isSmall ? 18 : 22, weight: .bold))
    }
    .buttonStyle(KeyStyle(color: empty ? Theme.card : Theme.accent))
    .disabled(nothing)
    .opacity(nothing ? 0.35 : 1)
    .accessibilityLabel(empty ? "Spend it again" : "What was it for?")
  }
}

/// What was it for? A tap logs it. All of them at once and always in the same place, like on the iPhone. The last square
/// says what this spend leaves for today.
struct CategoryView: View {
  @EnvironmentObject private var phone: PhoneLink
  let cents: Int

  var body: some View {
    let categories = phone.snapshot?.money.categories ?? []
    let rows = categories.count / 3 + 1
    VStack(spacing: 0) {
      ForEach(0..<rows, id: \.self) { row in
        HStack(spacing: 0) {
          ForEach(0..<3, id: \.self) { column in
            square(row * 3 + column, categories, last: rows * 3 - 1)
          }
        }
        .padding(.horizontal, row == rows - 1 ? (isSmall ? 2 : 6) : 0)
      }
    }
    .padding(.horizontal, 1)
    .padding(.bottom, isSmall ? 2 : 10)
    .ignoresSafeArea(edges: .bottom)
    .navigationTitle(euros(cents))
  }

  @ViewBuilder
  private func square(_ at: Int, _ categories: [Snapshot.Category], last: Int) -> some View {
    if at < categories.count {
      let category = categories[at]
      Button { phone.spend(cents, on: category) } label: {
        VStack(spacing: 0) {
          Text(category.emoji).font(.system(size: isSmall ? 20 : 26))
          Text(category.label)
            .font(.system(size: isSmall ? 11 : 13, weight: .medium, design: .rounded))
            .lineLimit(1)
            .minimumScaleFactor(0.75)
            .padding(.horizontal, 2)
        }
      }
      .buttonStyle(KeyStyle())
      .accessibilityLabel(category.label)
    } else if at == last {
      after
    } else {
      Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  private var after: some View {
    VStack(spacing: 0) {
      if let left = phone.left {
        note(wholeEuros(left - cents), left - cents < 0 ? "over today" : "left after", left - cents < 0 ? Color.orange : Theme.done)
      } else if let spent = phone.spentToday {
        note(wholeEuros(spent + cents), "today", Color.secondary)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .accessibilityElement(children: .combine)
  }

  @ViewBuilder
  private func note(_ figure: String, _ text: String, _ color: Color) -> some View {
    Text(figure).font(.system(size: isSmall ? 17 : 21, weight: .bold, design: .rounded)).foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.6)
    Text(text).font(.system(size: isSmall ? 10 : 12, design: .rounded)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
  }
}

/// What you spent lately, the ones you repeat most first: the same coffee, in one tap.
struct AgainView: View {
  @EnvironmentObject private var phone: PhoneLink

  var body: some View {
    List(phone.snapshot?.money.again ?? []) { spend in
      Button { phone.spend(again: spend) } label: {
        HStack(spacing: 8) {
          Text(spend.emoji).font(.title3)
          VStack(alignment: .leading, spacing: 0) {
            Text(euros(spend.cents)).font(.system(.title3, design: .rounded, weight: .semibold)).monospacedDigit()
            Text(spend.label).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
          }
        }
        .frame(minHeight: 46)
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("\(euros(spend.cents)) \(spend.label)")
      .accessibilityAddTraits(.isButton)
    }
    .navigationTitle("Again")
  }
}

/// Logged: how much, and what today still has. It goes away by itself or with a tap. Undo takes you back to where you
/// were, with the amount still typed.
struct ReceiptView: View {
  @EnvironmentObject private var phone: PhoneLink
  let receipt: PhoneLink.Receipt
  let close: () -> Void
  @State private var shown = false
  /// Not in the first half second: Undo comes up where a category was, and a tap there can be a double one.
  @State private var armed = false

  var body: some View {
    VStack(spacing: 1) {
      Spacer(minLength: 0)
      Text(receipt.emoji).font(.system(size: isSmall ? 30 : 38)).scaleEffect(shown ? 1 : 0.3)
      Text(euros(receipt.cents))
        .font(.system(size: isSmall ? 34 : 42, weight: .bold, design: .rounded))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.6)
      if let left = phone.left {
        Text(left < 0 ? "\(wholeEuros(left)) over today" : "\(wholeEuros(left)) left today")
          .font(.system(.headline, design: .rounded))
          .foregroundStyle(left < 0 ? Color.orange : Theme.done)
      }
      if let spent = phone.spentToday {
        Text("\(euros(spent)) spent today").font(.footnote).foregroundStyle(.secondary)
      }
      Spacer(minLength: 0)
      Button("Undo") { if armed { phone.undoReceipt() } }.buttonStyle(.bordered)
    }
    .padding(.horizontal, 8)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(.black)
    .contentShape(Rectangle())
    .onTapGesture { if armed { finish() } }
    .onAppear { withAnimation(.spring(duration: 0.4, bounce: 0.5)) { shown = true } }
    .task {
      do {
        try await Task.sleep(for: .seconds(0.5))
        armed = true
        try await Task.sleep(for: .seconds(3.5))
      } catch { return }
      finish()
    }
  }

  private func finish() {
    close()
    phone.closeReceipt()
  }
}

/// A key: it fills its place, the finger can land anywhere in it, and it lights up when it is pressed.
struct KeyStyle: ButtonStyle {
  var color = Theme.card

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(configuration.isPressed ? Color.white.opacity(0.45) : color, in: RoundedRectangle(cornerRadius: isSmall ? 10 : 13))
      .padding(1.5)
      .contentShape(Rectangle())
  }
}
