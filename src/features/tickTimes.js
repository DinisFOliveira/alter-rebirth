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

/** The hour a habit usually gets done, 'HH:MM' to the nearest 5 minutes; null with few times, or times all over the day. */
export function usualTime(state, habitId) {
  const mins = Object.keys(state.tickedAt || {})
    .sort()
    .map((d) => state.tickedAt[d]?.[habitId])
    .filter((t) => typeof t === 'string')
    .slice(-LATEST)
    .map((t) => (toMin(t) - NIGHT + 1440) % 1440)
    .sort((a, b) => a - b);
  if (mins.length < MIN_TIMES) return null;
  const at = (part) => mins[Math.round((mins.length - 1) * part)];
  if (at(0.75) - at(0.25) > SPREAD) return null;
  return fromMin(Math.round((at(0.5) + NIGHT) / 5) * 5);
}
