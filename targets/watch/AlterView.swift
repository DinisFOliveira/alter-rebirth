import SwiftUI

/// Your alter's level, the streak and the calories left.
struct AlterView: View {
  @EnvironmentObject private var phone: PhoneLink

  var body: some View {
    NavigationStack {
      ScrollView {
        if let snapshot = phone.snapshot {
          let alter = snapshot.alter
          VStack(spacing: 10) {
            ZStack {
              Circle().stroke(Theme.card, lineWidth: 8)
              Circle()
                .trim(from: 0, to: alter.part)
                .stroke(Color(hex: alter.color), style: StrokeStyle(lineWidth: 8, lineCap: .round))
                .rotationEffect(.degrees(-90))
              VStack(spacing: 0) {
                Text("LEVEL").font(.system(size: 10, weight: .semibold)).foregroundStyle(.secondary)
                Text("\(alter.level)").font(.system(size: 34, weight: .bold, design: .rounded))
              }
            }
            .frame(width: 92, height: 92)
            .accessibilityElement(children: .combine)
            Text(alter.stage).font(.headline).foregroundStyle(Color(hex: alter.color))
            Text(alter.xp).font(.footnote).foregroundStyle(.secondary)
            HStack(spacing: 6) {
              Tile(figure: "🔥 \(alter.streak)", caption: "in a row")
              Tile(figure: phone.isOld ? "–" : snapshot.food.figure, caption: snapshot.food.caption)
            }
          }
          .navigationTitle(alter.name)
        }
      }
    }
  }
}

private struct Tile: View {
  let figure: String
  let caption: String

  var body: some View {
    VStack(spacing: 1) {
      Text(figure).font(.system(.headline, design: .rounded)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
      Text(caption).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1)
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 8)
    .background(Theme.card, in: RoundedRectangle(cornerRadius: 10))
    .accessibilityElement(children: .combine)
  }
}
