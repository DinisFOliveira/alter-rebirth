/**
 * The Apple Watch app (SwiftUI, this folder), added to the Xcode project by @bacons/apple-targets.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: 'watch',
  name: 'AlterWatch',
  displayName: 'Alter',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/images/icon.png',
  colors: { $accent: '#3D7BFF' },
  frameworks: ['SwiftUI', 'WatchConnectivity', 'WidgetKit'],
  // Only to leave the watch face (targets/watch-face) what it shows.
  entitlements: { 'com.apple.security.application-groups': ['group.com.kkiy.alterrebirth'] },
};
