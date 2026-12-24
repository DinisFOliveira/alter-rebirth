/**
 * Sleep, logged in the morning with two taps.
 * state.sleep = { wakeDay: { bed: 'HH:MM', wake: 'HH:MM' } }
 * state.lateNights = { day: 'HH:MM' }: the latest time the app was open between 01:00 and 05:00 (automatic).
 * state.bedTaps = { wakeDay: 'HH:MM' }: when you tapped "Going to sleep" in night mode.
 */
import { addDays, dayKey } from './dates';
import { fromMin, inRange, minutesBetween, roundQuarter, shiftTime } from './clock';
import { timeOf } from './remindersConfig';

export const SLEEP_GOAL_MIN = 7 * 60;
export const LATE_FROM = '01:00';
export const LATE_TO = '05:00';

/** The night mode sleep screen. Each person can still switch it off in Reminders. */
export const NIGHT_SCREEN = true;

/** Your bedtime, or 45 min after the wind-down reminder until you give one. */
export const nightStart = (state) => state.reminders?.schedule?.bed ?? shiftTime(timeOf(state.reminders || {}, 'bed'), 45);

/**
 * The night screen follows the sleep times you gave (reminders.schedule: { bed, wake }), so without them it
 * never shows. It ends an hour before you get up: waking a little early isn't staying up late.
 */
export function inNight(state, hhmm) {
  const t = state.reminders?.schedule;
  if (!t) return false;
  const long = minutesBetween(t.bed, t.wake);
  return inRange(hhmm, t.bed, long > 3 * 60 ? shiftTime(t.wake, -60) : t.wake);
}

/** Whether your alter is in bed: the night you gave, or seven hours from your usual bedtime until you give one. */
export const isAsleep = (state, hhmm) => (state.reminders?.schedule ? inNight(state, hhmm) : inRange(hhmm, nightStart(state), shiftTime(nightStart(state), 7 * 60)));

/**
 * The reminder settings with new sleep times: the night screen goes on, and wind-down is 30 min before bed.
 * `follow`: they come from the nights in Apple Health and keep up with them; setting them by hand ends that.
 */
export const withSchedule = (settings, { bed, wake }, follow = false) => ({
  ...settings,
  nightOff: false,
  schedule: { bed, wake },
  scheduleFrom: follow ? 'health' : null,
  times: { ...settings.times, bed: shiftTime(bed, -30) },
});

/** Your usual times from the nights of the last two weeks (the middle one of each), or null with fewer than 4. */
export function usualSleep(state, now = new Date()) {
  const nights = Array.from({ length: 14 }, (_, i) => state.sleep?.[dayKey(addDays(now, -i))]).filter(Boolean);
  if (nights.length < 4) return null;
  // Counted from noon, so 23:30 comes before 00:30.
  const middle = (times) => {
    const sorted = times.map((t) => minutesBetween('12:00', t)).sort((a, b) => a - b);
    return roundQuarter(shiftTime('12:00', sorted[Math.floor((sorted.length - 1) / 2)]));
  };
  return { bed: middle(nights.map((n) => n.bed)), wake: middle(nights.map((n) => n.wake)) };
}

/** The settings kept up with your nights when they follow Apple Health. The same object when nothing changes. */
export function followNights(state) {
  const settings = state.reminders;
  const usual = settings?.scheduleFrom === 'health' && !settings.nightOff ? usualSleep(state) : null;
  if (!usual || (usual.bed === settings.schedule?.bed && usual.wake === settings.schedule?.wake)) return settings;
  return withSchedule(settings, usual, true);
}

/** Times to start from when asking for them. */
export const scheduleGuess = (state) => usualSleep(state) || { bed: nightStart(state), wake: shiftTime(nightStart(state), 8 * 60) };

export const sleepMinutes = (entry) => (entry ? minutesBetween(entry.bed, entry.wake) : null);

/** The Review's sleep option for a number of minutes. */
export function sleepBucket(mins) {
  if (mins == null) return null;
  const h = mins / 60;
  if (h < 5) return 'lt5';
  if (h < 6) return '5-6';
  if (h < 7) return '6-7';
  if (h < 8) return '7-8';
  if (h < 9) return '8-9';
  return '9+';
}

/** Best guess for last night, so logging is usually a single tap. */
export function guessSleep(state, day = dayKey(), now = new Date()) {
  const yesterday = dayKey(addDays(now, -1));
  const lastBed = state.sleep?.[yesterday]?.bed;
  // The later of "Going to sleep" and the last time the app was open at night (you may have kept scrolling).
  const seen = [state.bedTaps?.[day], state.lateNights?.[day]].filter(Boolean);
  const night = seen.sort((x, y) => minutesBetween('12:00', y) - minutesBetween('12:00', x))[0];
  const bed = night || lastBed || nightStart(state);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  // Woke up roughly now, but never before you went to bed.
  let wake = fromMin(Math.floor(nowMin / 15) * 15);
  // Asked long after you usually get up: you were up already. After a very late night, 8 hours from bed.
  const usual = state.reminders?.schedule?.wake ?? usualSleep(state, now)?.wake;
  const since = usual ? minutesBetween(usual, wake) : 0;
  if (since > 2 * 60 && since < 12 * 60) {
    const up = minutesBetween(bed, usual) >= 5 * 60 ? usual : shiftTime(bed, 8 * 60);
    if (minutesBetween(bed, up) < minutesBetween(bed, wake)) wake = roundQuarter(up);
  }
  if (minutesBetween(bed, wake) < 60) wake = shiftTime(bed, 8 * 60);
  return { bed: roundQuarter(bed), wake };
}

/** Was last night a late one (in bed after 01:00, or the app was open then)? Returns the time or null. */
export function lateNight(state, day = dayKey()) {
  const bed = state.sleep?.[day]?.bed;
  const times = [state.lateNights?.[day], bed && inRange(bed, LATE_FROM, '07:00') ? bed : null].filter(Boolean);
  // The latest of the two (times here are all after midnight, so they sort as text).
  return times.sort().pop() || null;
}

/** A short verdict on the night, for the morning card. */
export function sleepVerdict(mins, target) {
  if (mins >= SLEEP_GOAL_MIN) return { tone: 'good', text: 'Good night. Your body had time to recover and grow.' };
  if (mins >= 6 * 60) return { tone: 'ok', text: `A bit short. Aim for bed by ${target} tonight.` };
  return {
    tone: 'low',
    text: `Short night. Train if it's a training day, but stop 1–2 reps earlier than usual. Bed by ${target}.`,
  };
}

