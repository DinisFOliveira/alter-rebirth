/**
 * What the watch app shows on the watch face and in the Smart Stack. It lives inside the watch app, so its App ID
 * starts with the watch app's, and reads what that one leaves in the App Group.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: 'watch-widget',
  name: 'AlterFace',
  displayName: 'Alter',
  bundleIdentifier: '.watchkitapp.face',
  deploymentTarget: '10.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: { 'com.apple.security.application-groups': ['group.com.kkiy.alterrebirth'] },
};
