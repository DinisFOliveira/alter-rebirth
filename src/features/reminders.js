/**
 * Local reminders for the plan (they work in Expo Go: no push server needed).
 * Saved as state.reminders = { on, times: { key: 'HH:MM' }, off: { key: true } }.
 * Every change cancels everything and schedules again, so the phone always matches the settings.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { nextInbody } from './plan';
import { dayKey } from './dates';

export const REMINDERS = [
  { key: 'weigh', label: 'Weigh in', time: '07:30', title: '⚖️ Weigh in', body: 'Before you eat or drink, after the toilet. Log it on Today.' },
  { key: 'train', label: 'Train', time: '17:30', title: '🏋️ Gym time', body: '4 sessions a week. Open Train: last time\'s numbers are waiting to be beaten.' },
  { key: 'food', label: 'Log food', time: '21:00', title: '📝 Log your food', body: 'Calories and protein for today. 30 seconds, and the plan stays accurate.' },
  { key: 'review', label: 'Review the day', time: '22:00', title: '🌙 Review your day', body: 'Check your core habits before midnight, or it counts as a missed day.' },
  { key: 'bed', label: 'Wind down', time: '23:15', title: '😴 Phone down soon', body: 'Sleep is when the bulk turns into muscle. Aim for 7–9 hours.' },
];
const INBODY_HOUR = 9;

export const supported = Platform.OS === 'ios' || Platform.OS === 'android';

if (supported) {
  // Show reminders even while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export const timeOf = (settings, key) => settings.times?.[key] || REMINDERS.find((r) => r.key === key).time;

/** Moves a 'HH:MM' time by some minutes, wrapping round midnight. */
export function shiftTime(hhmm, minutes) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Asks for permission if needed. Returns true when reminders can be shown. */
export async function ensurePermission() {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Replaces every scheduled reminder with the ones in `settings`. */
export async function syncReminders(settings, state) {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.on) return;
  for (const r of REMINDERS) {
    if (settings.off?.[r.key]) continue;
    const [hour, minute] = timeOf(settings, r.key).split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
  }
  // The next InBody scan, on its due morning.
  if (!settings.off?.inbody) {
    const due = nextInbody(state, dayKey()).due;
    const [y, m, d] = due.split('-').map(Number);
    const date = new Date(y, m - 1, d, INBODY_HOUR, 0);
    if (date.getTime() > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        content: { title: '📏 InBody day', body: 'Scan in the morning, fasted, then add the result in your year plan.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
}
