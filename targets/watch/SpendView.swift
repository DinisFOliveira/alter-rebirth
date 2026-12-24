import SwiftUI

/// Logs a spend in two moves: turn the crown to the amount, tap what it was for.
struct SpendView: View {
  @EnvironmentObject private var phone: PhoneLink
  @FocusState private var crown: Bool
  @State private var amount = 0.0
  @State private var logged: String?

  private let columns = [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())]

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(spacing: 8) {
          Text(logged ?? euros(amount))
            .font(.system(size: logged == nil ? 38 : 20, weight: .semibold, design: .rounded))
            .monospacedDigit()
            .minimumScaleFactor(0.6)
            .lineLimit(1)
            .foregroundStyle(logged == nil ? Color.primary : Theme.done)
            .frame(height: 44)
            .focusable()
            .focused($crown)
            .digitalCrownRotation(
              $amount, from: 0, through: 500, by: 0.5, sensitivity: .medium, isContinuous: false,
              isHapticFeedbackEnabled: true)
            .accessibilityLabel("Amount")
          Text(hint).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
          LazyVGrid(columns: columns, spacing: 6) {
            ForEach(phone.snapshot?.money.categories ?? []) { category in
              Button {
                log(category)
              } label: {
                Text(category.emoji).font(.title3)
              }
              .buttonStyle(.bordered)
              .disabled(amount <= 0)
              .accessibilityLabel(category.label)
            }
          }
        }
      }
      .navigationTitle("Spend")
    }
    .onAppear { crown = true }
  }

  private var hint: String {
    if amount > 0 { return "Tap what it was for" }
    guard let money = phone.snapshot?.money, !phone.isOld else { return "Turn the crown" }
    return "\(money.figure) \(money.over ? "over today" : money.caption)"
  }

  private func euros(_ value: Double) -> String {
    value == value.rounded() ? "€\(Int(value))" : String(format: "€%.2f", value)
  }

  private func log(_ category: Snapshot.Category) {
    phone.spend(amount, category.key)
    withAnimation { logged = "✓ \(euros(amount)) \(category.label)" }
    amount = 0
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) { withAnimation { logged = nil } }
  }
}
