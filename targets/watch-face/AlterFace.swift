import SwiftUI
import WidgetKit

struct FaceEntry: TimelineEntry {
  let date: Date
  let face: Face
}

/// The watch app says when there is something new; the only thing that happens by itself is midnight.
struct FaceProvider: TimelineProvider {
  func placeholder(in context: Context) -> FaceEntry { FaceEntry(date: Date(), face: .example) }

  func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) {
    completion(FaceEntry(date: Date(), face: context.isPreview ? .example : Face.saved(on: Date())))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
    let now = Date()
    // Two hours into tomorrow and back to its start: a day can have 23 or 25 hours.
    let tomorrow = Calendar.current.startOfDay(for: Calendar.current.startOfDay(for: now).addingTimeInterval(26 * 3600))
    completion(Timeline(entries: [now, tomorrow].map { FaceEntry(date: $0, face: Face.saved(on: $0)) }, policy: .never))
  }
}

/// How many core habits are left. A tap opens the day.
struct DayFace: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DayFace", provider: FaceProvider()) { entry in
      DayFaceView(face: entry.face).containerBackground(.clear, for: .widget)
    }
    .configurationDisplayName("Today")
    .description("What is left for a perfect day.")
    .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
  }
}

/// What today can still spend. A tap goes straight to the amount.
struct SpendFace: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SpendFace", provider: FaceProvider()) { entry in
      SpendFaceView(face: entry.face).containerBackground(.clear, for: .widget).widgetURL(URL(string: "alter-rebirth://spend"))
    }
    .configurationDisplayName("Log a spend")
    .description("What today can still spend. Tap to type an amount.")
    .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline])
  }
}

@main
struct AlterFaces: WidgetBundle {
  var body: some Widget {
    DayFace()
    SpendFace()
  }
}
