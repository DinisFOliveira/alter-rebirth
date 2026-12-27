/**
 * What the Android app needs in its project and app.json has no place for. It changes nothing on the iPhone.
 *  - The picture and the colour of its notifications. The plugin of expo-notifications does it too, but on the iPhone that one
 *    also asks for push, which this app doesn't use and the Apple profiles don't have.
 *  - AsyncStorage stops at 6 MB by itself: your data, the day's copy and one that couldn't be read need more in a few years.
 *  - Health Connect, where Android phones and watches keep steps and sleep, exists from Android 8 (version 26).
 */
const { withGradleProperties } = require('expo/config-plugins');
const { withNotificationsAndroid } = require('expo-notifications/plugin/build/withNotificationsAndroid');

const WANTED = { AsyncStorage_db_size_in_MB: '100', 'android.minSdkVersion': '26' };

module.exports = (config) => {
  const withPicture = withNotificationsAndroid(config, { icon: './assets/images/android-notification.png', color: '#A855F7', sounds: [] });
  return withGradleProperties(withPicture, (project) => {
    project.modResults = project.modResults.filter((line) => !(line.type === 'property' && line.key in WANTED));
    for (const [key, value] of Object.entries(WANTED)) project.modResults.push({ type: 'property', key, value });
    return project;
  });
};
