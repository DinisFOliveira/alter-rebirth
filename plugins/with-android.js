/**
 * What the Android app needs in its project and app.json has no place for. It changes nothing on the iPhone.
 *  - The picture and the colour of its notifications. The plugin of expo-notifications does it too, but on the iPhone that one
 *    also asks for push, which this app doesn't use and the Apple profiles don't have.
 *  - AsyncStorage stops at 6 MB by itself: your data, the day's copy and one that couldn't be read need more in a few years.
 *  - Health Connect, where Android phones and watches keep steps and sleep, exists from Android 8 (version 26).
 *  - The alter's pictures are big: in the memory a normal app gets, Android throws some away while they are being drawn.
 *  - Two fingers on a page you can pull down, and the first one leaves: Google's part that moves the page asks where that finger is
 *    and closes the app. That one touch is let go instead.
 */
const { AndroidConfig, withAndroidManifest, withGradleProperties, withMainActivity } = require('expo/config-plugins');
const { withNotificationsAndroid } = require('expo-notifications/plugin/build/withNotificationsAndroid');

const DOOR = 'class MainActivity : ReactActivity() {';
const TOUCHES = `
  // From plugins/with-android.js: a finger that already left the screen must not close the app.
  override fun dispatchTouchEvent(event: android.view.MotionEvent): Boolean =
    try {
      super.dispatchTouchEvent(event)
    } catch (gone: IllegalArgumentException) {
      if (gone.message?.contains("pointerIndex") != true) throw gone
      true
    }
`;

const WANTED = { AsyncStorage_db_size_in_MB: '100', 'android.minSdkVersion': '26' };

module.exports = (config) => {
  const withPicture = withNotificationsAndroid(config, { icon: './assets/images/android-notification.png', color: '#A855F7', sounds: [] });
  const withMemory = withAndroidManifest(withPicture, (project) => {
    AndroidConfig.Manifest.getMainApplicationOrThrow(project.modResults).$['android:largeHeap'] = 'true';
    return project;
  });
  const withTouches = withMainActivity(withMemory, (project) => {
    const { contents, language } = project.modResults;
    if (contents.includes('override fun dispatchTouchEvent')) return project;
    if (language !== 'kt' || !contents.includes(DOOR)) throw new Error('with-android: MainActivity is not as expected, look at it again');
    project.modResults.contents = contents.replace(DOOR, () => DOOR + TOUCHES);
    return project;
  });
  return withGradleProperties(withTouches, (project) => {
    project.modResults = project.modResults.filter((line) => !(line.type === 'property' && line.key in WANTED));
    for (const [key, value] of Object.entries(WANTED)) project.modResults.push({ type: 'property', key, value });
    return project;
  });
};
