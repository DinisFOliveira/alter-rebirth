// The 66-Day Rebirth: a fixed-length program built on your core habits.
// A day "counts" when every core habit was completed that day.

import { addDays, dayKey, daysBetween, parseDay } from './dates';

export const PROGRAM_DAYS = 66;

export const PHASES = [
  {
    name: 'Break',
    from: 1,
    to: 22,
    color: '#FF7A59',
    desc: 'The hardest part. You are breaking old patterns, so show up every single day.',
  },
  {
    name: 'Build',
    from: 23,
    to: 44,
    color: '#5CA8FF',
    desc: 'It is starting to feel normal. Keep stacking days.',
  },
  {
    name: 'Become',
    from: 45,
    to: 66,
    color: '#FFC845',
    desc: 'Your habits are turning automatic. This is who you are now.',
  },
];

/** Bonus XP unlocked by the number of completed days. */
export const MILESTONES = [
  { day: 7, xp: 50, label: 'First week' },
  { day: 22, xp: 100, label: 'Break cleared' },
  { day: 44, xp: 150, label: 'Build cleared' },
  { day: 66, xp: 300, label: 'Reborn' },
];

export const HARD_MODE_PENALTY = 30;
export const HARD_MODE_LIVES = 3;

/** Core habits that still exist; falls back to every habit if none are left. */
export function coreHabitIds(state) {
  const existing = new Set(state.habits.map((h) => h.id));
  const core = (state.program?.coreIds || []).filter((id) => existing.has(id));
  return core.length ? core : state.habits.map((h) => h.id);
}

/** Everything the UI needs about the current run, or null when no run is active. */
export function programStatus(state, today = dayKey()) {
  const p = state.program;
  if (!p) return null;

  const core = coreHabitIds(state);
  const doneOn = (k) => state.completions[k] || [];
  const dayDone = (k) => core.length > 0 && core.every((id) => doneOn(k).includes(id));

  const elapsed = Math.max(0, daysBetween(p.startDay, today)); // 0 on the first day
  const day = Math.min(elapsed + 1, PROGRAM_DAYS);

  // Fully finished days inside the program window.
  const start = parseDay(p.startDay);
  const pastCount = Math.min(elapsed, PROGRAM_DAYS);
  let successes = 0;
  let missed = 0;
  for (let i = 0; i < pastCount; i += 1) {
    if (dayDone(dayKey(addDays(start, i)))) successes += 1;
    else missed += 1;
  }
  const inWindow = elapsed < PROGRAM_DAYS;
  const todayDone = inWindow && dayDone(today);
  if (todayDone) successes += 1;

  const failed = !!p.hardMode && missed >= HARD_MODE_LIVES;
  const completed = !failed && (elapsed >= PROGRAM_DAYS || successes >= PROGRAM_DAYS);
  const phase = PHASES.find((ph) => day >= ph.from && day <= ph.to) || PHASES[PHASES.length - 1];

  return {
    day,
    successes,
    missed,
    todayDone,
    todayCoreDone: core.filter((id) => doneOn(today).includes(id)).length,
    coreCount: core.length,
    coreIds: core,
    hardMode: !!p.hardMode,
    livesLeft: Math.max(0, HARD_MODE_LIVES - missed),
    failed,
    completed,
    phase,
    bonusXp: MILESTONES.filter((m) => successes >= m.day).reduce((sum, m) => sum + m.xp, 0),
    penaltyXp: p.hardMode ? Math.min(missed, HARD_MODE_LIVES) * HARD_MODE_PENALTY : 0,
  };
}
