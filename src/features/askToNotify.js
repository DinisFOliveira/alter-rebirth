import { Alert, Linking } from 'react-native';
import { PHONE } from './phone';
import { ensurePermission } from './reminders';

/** Asks for permission if needed. Refused before, iOS doesn't ask again: this says so and offers the way there. True when reminders can be shown. */
export async function askToNotify() {
  if (await ensurePermission()) return true;
  Alert.alert('Notifications are off', `Allow notifications for this app in the ${PHONE}'s Settings to get reminders.`, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => Linking.openSettings() },
  ]);
  return false;
}
