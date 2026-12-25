/**
 * The time of day habits get done (pure logic): state.tickedAt = { day: { habitId: 'HH:MM' } }. It fills itself in,
 * whatever did the tick (a hold, a finished workout, logged food), and only for ticks made on the day itself.
 */
import { fromMin, nowHHMM, toMin } from './clock';
import { dayKey, shiftDay } from './dates';

/** Days of times kept: enough to know your usual hour, without growing for ever. */
export const TIMES_KEPT = 120;

/** `next` with the time of what was ticked today since `prev`; an unticked habit loses its own. */
export function withTickTimes(prev, next, now = new Date()) {
  if (!prev || !next || prev.completions === next.completions) return next;
  const today = dayKey(now);
  const was = prev.completions?.[today] || [];
  const is = next.completions?.[today] || [];
  const added = is.filter((id) => !was.includes(id));
  const removed = was.filter((id) => !is.includes(id));
  if (!added.length && !removed.length) return next;
  const times = { ...(next.tickedAt?.[today] || {}) };
  for (const id of removed) delete times[id];
  // One ticked while the app was closed comes with its own time (see shortcutTicks.js).
  for (const id of added) times[id] ||= nowHHMM(now);
  const first = shiftDay(today, 1 - TIMES_KEPT);
  const kept = Object.fromEntries(Object.entries(next.tickedAt || {}).filter(([d]) => d >= first && d !== today));
  return { ...next, tickedAt: Object.keys(times).length ? { ...kept, [today]: times } : kept };
}

const MIN_TIMES = 5;
const LATEST = 30; // the last month of ticks: a new routine shows soon
const NIGHT = 4 * 60; // 00:30 comes after 23:30, so a day of times starts at 04:00
const SPREAD = 180; // the middle half within three hours, or there is no usual time

/** The minutes since 04:00 at which it was ticked lately, earliest first; empty with too few to say anything. */
function lately(state, habitId) {
  const mins = Object.keys(state.tickedAt || {})
    .sort()
    .map((d) => state.tickedAt[d]?.[habitId])
    .filter((t) => typeof t === 'string')
    .slice(-LATEST)
    .map((t) => (toMin(t) - NIGHT + 1440) % 1440)
    .sort((a, b) => a - b);
  return mins.length < MIN_TIMES ? [] : mins;
}
const partOf = (mins, part) => mins[Math.round((mins.length - 1) * part)];
const toFive = (mins) => Math.round(mins / 5) * 5;

/** The hour a habit usually gets done, 'HH:MM' to the nearest 5 minutes; null with few times, or times all over the day. */
export function usualTime(state, habitId) {
  const mins = lately(state, habitId);
  if (!mins.length || partOf(mins, 0.75) - partOf(mins, 0.25) > SPREAD) return null;
  return fromMin(toFive(partOf(mins, 0.5) + NIGHT));
}

const MOSTLY = 0.8;
const LATER = 15;
/** The hour by which it is done four days in five, and a little: past it, today is not going as usual. Null with few times. */
export function lateTime(state, habitId) {
  const mins = lately(state, habitId);
  if (!mins.length) return null;
  // After midnight belongs to the next day already: the latest it can be is five to.
  return fromMin(Math.min(toFive(partOf(mins, MOSTLY) + NIGHT + LATER), 1440 - 5));
}
