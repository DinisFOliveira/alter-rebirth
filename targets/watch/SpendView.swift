import SwiftUI

/// What was it for? The ones you use most come first.
struct SpendView: View {
  @EnvironmentObject private var phone: PhoneLink
  @Binding var path: [Page]

  var body: some View {
    ScrollView {
      if let money = phone.snapshot?.money, !phone.isOld {
        Text("\(money.figure) \(money.title)")
          .font(.system(.footnote, design: .rounded, weight: .medium))
          .foregroundStyle(money.over ? Color.orange : Color.secondary)
          .frame(maxWidth: .infinity)
      }
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 58), spacing: 6)], spacing: 6) {
        ForEach(phone.snapshot?.money.categories ?? []) { category in
          Button { path.append(.amount(category.key)) } label: {
            VStack(spacing: 1) {
              Text(category.emoji).font(.title3)
              Text(category.label).font(.system(size: 11)).lineLimit(1).minimumScaleFactor(0.75)
            }
          }
          .buttonStyle(TileStyle())
          .accessibilityLabel(category.label)
        }
      }
    }
    .navigationTitle("Spend")
  }
}

/// How much? One tap on an amount logs it. The row below is for any other one.
struct AmountView: View {
  @EnvironmentObject private var phone: PhoneLink
  let category: String
  @Binding var path: [Page]
  @State private var other = 0.0
  @FocusState private var turning: Bool

  var body: some View {
    let info = phone.snapshot?.money.categories.first { $0.key == category }
    ScrollView {
      VStack(spacing: 6) {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible())], spacing: 6) {
          ForEach(info?.amounts ?? [], id: \.self) { amount in
            Button { log(amount, info) } label: {
              Text(euros(amount)).font(.system(.title3, design: .rounded, weight: .semibold)).minimumScaleFactor(0.7).lineLimit(1)
            }
            .buttonStyle(TileStyle(height: 46))
          }
        }
        HStack(spacing: 4) {
          step(-1, "minus")
          // Tapped, it turns with the crown too, for the cents. The buttons are enough without it.
          Text(euros(rounded))
            .font(.system(.title3, design: .rounded, weight: .semibold))
            .monospacedDigit()
            .minimumScaleFactor(0.6)
            .lineLimit(1)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(RoundedRectangle(cornerRadius: 10).stroke(turning ? Theme.done : .clear, lineWidth: 2))
            .contentShape(Rectangle())
            .focusable()
            .focused($turning)
            .digitalCrownRotation($other, from: 0.1, through: 999, by: 0.1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
          step(1, "plus")
        }
        .padding(.top, 8)
        Button("Log \(euros(rounded))") { log(rounded, info) }
          .buttonStyle(.borderedProminent)
          .tint(Theme.accent)
      }
    }
    .navigationTitle(info?.label ?? "Spend")
    .onAppear {
      if other == 0, let amounts = info?.amounts, !amounts.isEmpty { other = amounts[amounts.count / 2] }
    }
  }

  private var rounded: Double { (other * 100).rounded() / 100 }

  private func step(_ by: Double, _ symbol: String) -> some View {
    Button {
      other = min(999, max(0.1, by < 0 && rounded <= 1 ? rounded - 0.1 : rounded + by))
      phone.play(.click)
    } label: {
      Image(systemName: symbol).font(.headline).frame(width: 44, height: 44).background(Theme.card, in: Circle())
    }
    .buttonStyle(.plain)
    .accessibilityLabel(by < 0 ? "One euro less" : "One euro more")
  }

  private func log(_ amount: Double, _ info: Snapshot.Category?) {
    guard let info, amount > 0 else { return }
    phone.spend(amount, info)
    path.removeAll { $0 != .workout }
  }
}

/// A big flat button that fills its place in a grid.
struct TileStyle: ButtonStyle {
  var height = 52.0

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .frame(maxWidth: .infinity, minHeight: height)
      .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
      .contentShape(Rectangle())
      .opacity(configuration.isPressed ? 0.6 : 1)
      .scaleEffect(configuration.isPressed ? 0.95 : 1)
  }
}
