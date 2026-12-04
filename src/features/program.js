// The run follows the yearly plan (build, cut, maintain) instead of a fixed number of days.
// A day is "perfect" when every core habit was completed that day.

import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { PHASE_INFO, cycleFor, phaseFor } from './plan';

/** Bonus XP for perfect days in a cycle. */
export const MILESTONES = [
  { day: 7, xp: 50, label: 'First week' },
  { day: 30, xp: 100, label: 'One month' },
  { day: 100, xp: 250, label: '100 days' },
  { day: 200, xp: 400, label: '200 days' },
];

/** Core habits that still exist; falls back to every habit if none are left. */
export function coreHabitIds(state) {
  const existing = new Set(state.habits.map((h) => h.id));
  const core = (state.program?.coreIds || []).filter((id) => existing.has(id));
  return core.length ? core : state.habits.map((h) => h.id);
}

/** Perfect and missed days in [from, to). */
function countDays(state, core, from, to) {
  let successes = 0;
  let missed = 0;
  const start = parseDay(from);
  const n = Math.max(0, daysBetween(from, to));
  for (let i = 0; i < n; i += 1) {
    const done = state.completions[dayKey(addDays(start, i))] || [];
    if (core.length && core.every((id) => done.includes(id))) successes += 1;
    else missed += 1;
  }
  return { successes, missed };
}

const bonusFor = (successes) => MILESTONES.filter((m) => successes >= m.day).reduce((sum, m) => sum + m.xp, 0);

/** Everything the UI needs about the current cycle. */
export function programStatus(state, today = dayKey()) {
  const core = coreHabitIds(state);
  const tracked = state.program?.startDay || state.plan.firstStart;
  const phase = phaseFor(state.plan, today);
  const cycle = phase.cycle;

  const from = tracked > cycle.start ? tracked : cycle.start;
  const counts = countDays(state, core, from, today);
  const doneToday = state.completions[today] || [];
  const todayDone = core.length > 0 && core.every((id) => doneToday.includes(id));
  const successes = counts.successes + (todayDone ? 1 : 0);

  // Bonus XP from earlier cycles is kept.
  let pastBonus = 0;
  let c = cycleFor(state.plan, state.plan.firstStart);
  while (c.start < cycle.start) {
    const f = tracked > c.start ? tracked : c.start;
    if (f < c.next) pastBonus += bonusFor(countDays(state, core, f, c.next).successes);
    c = cycleFor(state.plan, c.next);
  }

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
    bonusXp: pastBonus + bonusFor(successes),
    penaltyXp: 0,
  };
}
