/**
 * Local reminders (they work in Expo Go: no push server needed).
 * Each reminder is scheduled for each of the next DAYS_AHEAD days, so today's can be dropped as soon
 * as you've done it (see remindersConfig.js). Every sync cancels everything and schedules again.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { addDays, dayKey } from './dates';
import { nextInbody } from './plan';
import { DAYS_AHEAD, REMINDERS, reminderBody, shouldRemind, timeOf } from './remindersConfig';

export { REMINDERS, timeOf } from './remindersConfig';
export { shiftTime } from './clock';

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

/** Asks for permission if needed. Returns true when reminders can be shown. */
export async function ensurePermission() {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

const at = (day, hhmm) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

async function schedule(state) {
  const settings = state.reminders || {};
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.on) return;
  const now = new Date();
  const today = dayKey(now);
  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    const day = dayKey(addDays(now, i));
    for (const r of REMINDERS) {
      if (settings.off?.[r.key]) continue;
      const date = at(day, timeOf(settings, r.key));
      if (date <= now || !shouldRemind(r.key, state, day, today)) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: reminderBody(r, state, day, today) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
  // The next InBody scan, on its due morning.
  if (!settings.off?.inbody) {
    const date = at(nextInbody(state, today).due, `${INBODY_HOUR}:00`);
    if (date > now) {
      await Notifications.scheduleNotificationAsync({
        content: { title: '📏 InBody day', body: 'Scan in the morning, fasted, then add the result in your year plan.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }
}

// Syncs run one after another, so two quick changes can't interleave their cancel/schedule steps.
let queue = Promise.resolve();

/** Replaces every scheduled reminder with the ones `state` calls for. */
export function syncReminders(state) {
  if (!supported) return Promise.resolve();
  queue = queue.then(() => schedule(state)).catch(() => {});
  return queue;
}
