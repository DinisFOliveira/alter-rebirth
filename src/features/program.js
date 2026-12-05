// The run follows the yearly plan (build, cut, maintain) instead of a fixed number of days.
// A day is "perfect" when every core habit was completed that day.

import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { PHASE_INFO, phaseFor } from './plan';

/** Bonus XP for perfect days in a cycle. */
export const MILESTONES = [
  { day: 7, xp: 50, label: 'First week' },
  { day: 30, xp: 100, label: 'One month' },
  { day: 100, xp: 250, label: '100 days' },
  { day: 200, xp: 400, label: '200 days' },
];

/** Today's core habits (the ones that still exist). Can be empty: then the day isn't judged. */
export function coreHabitIds(state) {
  const existing = new Set(state.habits.map((h) => h.id));
  return (state.program?.coreIds || []).filter((id) => existing.has(id));
}

/**
 * The core habits that applied on a past day. Changing your core habits only counts from the
 * day you change them, so old days are never judged again with new rules.
 */
export function coreIdsOn(state, day) {
  const history = state.program?.coreHistory || [];
  let ids = null;
  for (const entry of history) if (entry.from <= day) ids = entry.ids;
  return ids || state.program?.coreIds || [];
}

/** The core habits that decide a day: today's, or the ones that applied back then. */
export const coreFor = (state, day) => (day >= dayKey() ? coreHabitIds(state) : coreIdsOn(state, day));

/** A day with no core habits isn't judged: it can't be perfect and it isn't a miss. */
export const hasCore = (state, day) => coreFor(state, day).length > 0;

/** True when every core habit for that day was done. */
export function isPerfectDay(state, day) {
  const core = coreFor(state, day);
  const done = state.completions[day] || [];
  return core.length > 0 && core.every((id) => done.includes(id));
}

/** Perfect and missed days in [from, to). */
function countDays(state, from, to) {
  let successes = 0;
  let missed = 0;
  const start = parseDay(from);
  const n = Math.max(0, daysBetween(from, to));
  for (let i = 0; i < n; i += 1) {
    if (isPerfectDay(state, dayKey(addDays(start, i)))) successes += 1;
    else missed += 1;
  }
  return { successes, missed };
}

/** Everything the UI needs about the current cycle. */
export function programStatus(state, today = dayKey()) {
  const core = coreHabitIds(state);
  const tracked = state.program?.startDay || state.plan.firstStart;
  const phase = phaseFor(state.plan, today);
  const cycle = phase.cycle;

  const from = tracked > cycle.start ? tracked : cycle.start;
  const counts = countDays(state, from, today);
  const doneToday = state.completions[today] || [];
  const todayDone = isPerfectDay(state, today);
  const successes = counts.successes + (todayDone ? 1 : 0);

  return {
    cycle,
    phaseKey: phase.key,
    phase: PHASE_INFO[phase.key],
    phaseSince: phase.since,
    phaseDay: Math.max(1, daysBetween(phase.since, today) + 1),
    day: Math.max(1, daysBetween(cycle.start, today) + 1),
    totalDays: daysBetween(cycle.start, cycle.next),
    successes,
    missed: counts.missed,
    todayDone,
    todayCoreDone: core.filter((id) => doneToday.includes(id)).length,
    coreCount: core.length,
    coreIds: core,
  };
}
