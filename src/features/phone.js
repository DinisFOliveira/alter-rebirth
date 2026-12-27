/** What the app calls the phone it is on, and what that phone has. The browser says what the iPhone does. */
import { Platform } from 'react-native';

export const ANDROID = Platform.OS === 'android';
export const PHONE = ANDROID ? 'phone' : 'iPhone';
/** Where it keeps what nobody may read. */
export const VAULT = ANDROID ? 'Keystore' : 'Keychain';
/** How it knows it is you. */
export const UNLOCK = ANDROID ? 'your fingerprint' : 'Face ID';
/** Where the phone and the watch keep what they measured. */
export const HEALTH = ANDROID ? 'Health Connect' : 'Apple Health';
/** Apple Pay payments that log themselves go through Shortcuts. */
export const HAS_SHORTCUTS = !ANDROID;
/** The newest app for Android, made by .github/workflows/android.yml. There is no store or TestFlight to bring it. */
export const NEWEST_APK = 'https://github.com/DinisFOliveira/alter-rebirth/raw/android-apk/alter-rebirth.apk';
/** Which one that is: { build }. */
export const NEWEST_BUILD = 'https://raw.githubusercontent.com/DinisFOliveira/alter-rebirth/android-apk/build.json';
export const isNewer = (mine, newest) => Number(mine) > 0 && Number(newest) > Number(mine);
