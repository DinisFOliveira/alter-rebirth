import Foundation

/// Shortcuts gives an app by its name or by its identifier, and people type names in their own way: one name for each.
enum AppNames {
  private static let known = [
    "com.zhiliaoapp.musically": "TikTok",
    "com.burbn.instagram": "Instagram",
    "com.burbn.barcelona": "Threads",
    "com.google.ios.youtube": "YouTube",
    "com.atebits.tweetie2": "X",
    "com.facebook.facebook": "Facebook",
    "com.reddit.reddit": "Reddit",
    "com.toyopagroup.picaboo": "Snapchat",
    "tv.twitch": "Twitch",
    "com.netflix.netflix": "Netflix",
  ]

  static func clean(_ given: String) -> String {
    let text = given.trimmingCharacters(in: .whitespacesAndNewlines)
    let lower = text.lowercased()
    if let name = known[lower] { return name }
    if let name = known.values.first(where: { $0.lowercased() == lower }) { return name }
    return text.isEmpty ? "App" : String(text.prefix(30))
  }
}
