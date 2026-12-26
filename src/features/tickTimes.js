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
  // One ticked while the app was closed comes with its own time (see widgetTicks.js and shortcutTicks.js).
  for (const id of added) times[id] ||= nowHHMM(now);
  const first = shiftDay(today, 1 - TIMES_KEPT);
  const kept = Object.fromEntries(Object.entries(next.tickedAt || {}).filter(([d]) => d >= first && d !== today));
  return { ...next, tickedAt: Object.keys(times).length ? { ...kept, [today]: times } : kept };
}

const MIN_TIMES = 5;
const LATEST = 30; // the last month of ticks: a new routine shows soon
const NIGHT = 4 * 60; // 00:30 comes after 23:30, so a day of times starts at 04:00
const SPREAD = 180; // the middle half within three hours, or there is no usual time

/** The minutes since 04:00 at which it was ticked, the latest day last. */
const timesOf = (state, habitId) =>
  Object.keys(state.tickedAt || {})
    .sort()
    .map((d) => state.tickedAt[d]?.[habitId])
    .filter((t) => typeof t === 'string')
    .slice(-LATEST)
    .map((t) => (toMin(t) - NIGHT + 1440) % 1440);
const partOf = (mins, part) => mins[Math.round((mins.length - 1) * part)];
const toFive = (mins) => Math.round(mins / 5) * 5;

/** The hour a habit usually gets done, 'HH:MM' to the nearest 5 minutes; null with few times, or times all over the day. */
export function usualTime(state, habitId) {
  const mins = timesOf(state, habitId).sort((a, b) => a - b);
  if (mins.length < MIN_TIMES || partOf(mins, 0.75) - partOf(mins, 0.25) > SPREAD) return null;
  return fromMin(toFive(partOf(mins, 0.5) + NIGHT));
}

/** How many times in a row at about the same hour make it a habit's hour. */
export const IN_A_ROW = 4;
const LOOKED_AT = IN_A_ROW + 1; // once it has its hour, one odd day doesn't take it away
const WITHIN = 120; // an hour to each side
const AFTER = 15;

/**
 * The hour to ask about a habit, 'HH:MM': a little after you have usually done it. Only for one you did at about the same
 * hour `IN_A_ROW` times in a row; null for the others, since any hour would be a guess.
 */
export function hourOf(state, habitId) {
  const mins = timesOf(state, habitId).slice(-LOOKED_AT).sort((a, b) => a - b);
  // The most of them that fit in the two hours: all, or all but the earliest or the latest.
  const fits = [mins, mins.slice(1), mins.slice(0, -1)].find((m) => m.length >= IN_A_ROW && m[m.length - 1] - m[0] <= WITHIN);
  if (!fits) return null;
  // After midnight belongs to the next day already: the latest it can be is five to.
  return fromMin(Math.min(toFive(fits[fits.length - 1] + NIGHT + AFTER), 1440 - 5));
}
