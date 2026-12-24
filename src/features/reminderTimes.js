/** The daily reminders and when each one goes out. Apart from remindersConfig.js because sleep.js needs these times. */
import { fromMin, shiftTime, toMin } from './clock';
import { REVIEW_XP } from './review';

/** `open`: where tapping it leads (see links.js). */
export const REMINDERS = [
  { key: 'weigh', open: 'weigh', label: 'Weigh in', time: '07:30', title: '⚖️ Weigh in', body: 'Before you eat or drink, after the toilet. Tap to write it down.' },
  { key: 'train', open: 'workout', label: 'Train (your usual days)', time: '17:30', title: '🏋️ Gym time', body: "Last time's numbers are waiting to be beaten." },
  { key: 'eat', open: 'diary', label: 'Eat more (bulk, only if far behind)', time: '20:00', title: '🍽️ Calories to go', body: 'You are well short of today in the bulk.' },
  { key: 'food', open: 'diary', label: 'Log food', time: '21:00', title: '📝 Log your food', body: 'Calories and protein for today. 30 seconds, and the plan stays accurate.' },
  { key: 'review', open: 'review', label: 'Review the day', time: '22:00', title: '🌙 Review your day', body: `Mood and energy: 30 seconds, +${REVIEW_XP} XP.` },
  { key: 'core', open: 'habits', label: 'Core check (only if missing)', time: '23:00', title: '⏳ Before today ends', body: 'Check your core habits before midnight.' },
  { key: 'bed', open: 'today', label: 'Wind down', time: '23:15', title: '😴 Phone down soon', body: 'Muscle is built asleep. Aim for 7–9 hours.' },
];

/** Minutes before bed by which these have to come: a warning after you're asleep saves nothing. */
const BEFORE_BED = { food: 90, core: 75, review: 60 };

/** When a reminder goes out: the time you picked or, until you pick one, a usual time that fits your sleep. */
export function timeOf(settings, key) {
  const usual = settings.times?.[key] || REMINDERS.find((r) => r.key === key).time;
  const sleep = settings.schedule;
  if (settings.times?.[key] || !sleep) return usual;
  if (key === 'weigh') return shiftTime(sleep.wake, 15);
  if (!BEFORE_BED[key]) return usual;
  const bed = toMin(sleep.bed) + (toMin(sleep.bed) < 12 * 60 ? 24 * 60 : 0); // 00:30 is after 23:00
  return fromMin(Math.min(toMin(usual), bed - BEFORE_BED[key]));
}
