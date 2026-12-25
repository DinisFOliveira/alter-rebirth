import SwiftUI

/// What is left of today's calories, and how far each macro is: the iPhone's Today widget, and nothing more.
struct FoodView: View {
  @EnvironmentObject private var phone: PhoneLink

  private static let line: CGFloat = isSmall ? 10 : 12

  var body: some View {
    if let food = phone.food {
      VStack(spacing: isSmall ? 6 : 10) {
        ring(food)
        HStack(spacing: isSmall ? 6 : 10) {
          ForEach(food.macros) { MacroBar(macro: $0) }
        }
      }
      .padding(.horizontal, 6)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("Calories")
      .accessibilityValue(food.spoken)
    }
  }

  private func ring(_ food: Snapshot.Food) -> some View {
    ZStack {
      Circle().stroke(Theme.card, lineWidth: Self.line)
      Circle()
        .trim(from: 0, to: max(0, min(1, food.part)))
        .stroke(Color(hex: food.color), style: StrokeStyle(lineWidth: Self.line, lineCap: .round))
        .rotationEffect(.degrees(-90))
      VStack(spacing: 0) {
        Text(food.figure).font(.system(size: isSmall ? 26 : 34, weight: .semibold, design: .rounded)).monospacedDigit()
        Text(food.caption).font(.system(size: isSmall ? 11 : 13)).foregroundStyle(.secondary)
      }
      .lineLimit(1)
      .minimumScaleFactor(0.6)
      .padding(.horizontal, Self.line + 4)
    }
    .padding(Self.line / 2)
    .aspectRatio(1, contentMode: .fit)
    .animation(.snappy, value: food.part)
  }
}

/// The grams you ate. How many it should be is what the bar says.
private struct MacroBar: View {
  let macro: Snapshot.Food.Macro

  var body: some View {
    let color = Color(hex: macro.color)
    VStack(spacing: isSmall ? 2 : 3) {
      Text(macro.label).font(.system(size: isSmall ? 11 : 12)).foregroundStyle(.secondary)
      Text("\(macro.amount) g").font(.system(size: isSmall ? 13 : 15, weight: .semibold, design: .rounded)).monospacedDigit()
      Capsule()
        .fill(color.opacity(0.25))
        .overlay(alignment: .leading) {
          GeometryReader { box in
            if macro.part > 0 {
              Capsule().fill(color).frame(width: max(box.size.height, box.size.width * min(1, macro.part)))
            }
          }
        }
        .frame(height: 5)
    }
    .lineLimit(1)
    .minimumScaleFactor(0.7)
    .frame(maxWidth: .infinity)
  }
}
