/**
 * Sleep, logged in the morning with two taps.
 * state.sleep = { wakeDay: { bed: 'HH:MM', wake: 'HH:MM' } }
 * state.lateNights = { day: 'HH:MM' }: the latest time the app was open between 01:00 and 05:00 (automatic).
 * state.bedTaps = { wakeDay: 'HH:MM' }: when you tapped "Going to sleep" in night mode.
 */
import { addDays, dayKey } from './dates';
import { fromMin, inRange, minutesBetween, roundQuarter, shiftTime, toMin } from './clock';
import { timeOf } from './remindersConfig';

export const SLEEP_GOAL_MIN = 7 * 60;
export const LATE_FROM = '01:00';
export const LATE_TO = '05:00';
const NIGHT_END = '05:00';

/** The night mode sleep screen, switched off for now. Set back to true to bring it back. */
export const NIGHT_SCREEN = false;

/** Night mode starts 45 min after the wind-down reminder (23:15 → 00:00) and ends at 05:00. */
export const nightStart = (state) => shiftTime(timeOf(state.reminders || {}, 'bed'), 45);
export const inNight = (state, hhmm) => inRange(hhmm, nightStart(state), NIGHT_END);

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

/** True if the time is before noon-ish, i.e. it belongs to a morning. */
export const isMorning = (hhmm) => toMin(hhmm) >= toMin('04:00') && toMin(hhmm) < toMin('14:00');
