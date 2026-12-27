/**
 * Habits with a time, like "Read, 20 min" (pure logic): a countdown on the habit itself that ticks it
 * when it ends. Several can be waiting, only one runs: starting another pauses it. Kept in
 * state.habitTimers: { [habitId]: { day, total, left, endsAt } }, in ms; endsAt is 0 while paused.
 */
import { presetFor } from './habitPresets';

const MIN = 60 * 1000;
export const MAX_MINUTES = 240;

/** Minutes a habit takes: yours, or its preset's. 0 for a habit without a time (or done in parts). */
export function minutesOf(habit) {
  if (habit.parts) return 0;
  return habit.minutes ?? presetFor(habit.name)?.[3]?.min ?? 0;
}

/** A habit's countdown today: { running, left, total }, or null when it hasn't been started. */
export function timerOf(state, habitId, today, now) {
  const t = state.habitTimers?.[habitId];
  // One left paused on another day starts from the top.
  if (!t || (!t.endsAt && t.day !== today)) return null;
  return { running: !!t.endsAt, left: t.endsAt ? Math.max(0, t.endsAt - now) : t.left, total: t.total };
}

/** The countdown running now: { id, endsAt }, or null. */
export function runningTimer(state) {
  const found = Object.entries(state.habitTimers || {}).find(([, t]) => t.endsAt);
  return found ? { id: found[0], endsAt: found[1].endsAt } : null;
}

export const without = (timers, habitId) => Object.fromEntries(Object.entries(timers || {}).filter(([id]) => id !== habitId));

/** Ticks the habit whose countdown has ended, on the day it was started. Returns what changed in the state. */
export function withFinished(state, now) {
  const run = runningTimer(state);
  if (!run || run.endsAt > now) return {};
  const { day } = state.habitTimers[run.id];
  const list = state.completions[day] || [];
  const tick = state.habits.some((h) => h.id === run.id) && !list.includes(run.id);
  return {
    habitTimers: without(state.habitTimers, run.id),
    completions: tick ? { ...state.completions, [day]: [...list, run.id] } : state.completions,
  };
}

/** Starts, pauses or carries on a habit's countdown; any other one running pauses. */
export function withToggled(state, habit, today, now) {
  const done = withFinished(state, now);
  const s = { ...state, ...done };
  // It had just ended: this tap only finishes it.
  if (state.habitTimers?.[habit.id] && !s.habitTimers[habit.id]) return done;
  const timers = {};
  for (const [id, t] of Object.entries(s.habitTimers || {})) {
    // One started before midnight and paused after it is today's from here on, or its minutes would be lost.
    const paused = t.endsAt ? { ...t, day: today, left: t.endsAt - now, endsAt: 0 } : t;
    if (paused.day === today) timers[id] = paused;
  }
  const mine = s.habitTimers?.[habit.id];
  if (!mine?.endsAt) {
    const total = minutesOf(habit) * MIN;
    if (!total) return done;
    const t = timers[habit.id] || { day: today, total, left: total };
    timers[habit.id] = { ...t, endsAt: now + t.left };
  }
  return { ...done, habitTimers: timers };
}

/** "8:29", or "1:05:00" from an hour up. */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
