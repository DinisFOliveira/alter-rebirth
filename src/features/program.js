// The run follows the plan (the year plan, or your own from Settings → Your plan) instead of a fixed number of days.
// A day is "perfect" when every core habit was completed that day.

import { dayKey, daysBetween } from './dates';
import { isPaused } from './pauses';
import { isCustomPlan, phaseFor, phaseInfoFor } from './plan';
import { examsOn } from './wellbeing';

/** Every STREAK_BLOCK perfect days in a row give STREAK_XP bonus XP (see progression.js). */
export const STREAK_BLOCK = 5;
export const STREAK_XP = 50;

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

/** All your core habits on a day: today's, or the ones that applied back then. One turned off for a while isn't in them. */
export const wholeCore = (state, day) => (day >= dayKey() ? coreHabitIds(state) : coreIdsOn(state, day)).filter((id) => !isPaused(state, id, day));

/** Of these core habits, the ones that count on a day: only a few in exams, and never one that isn't in your core. */
export function coreIn(state, day, core) {
  const exams = core.length > 1 ? examsOn(state, day) : null;
  if (!exams) return core;
  const few = core.filter((id) => exams.ids?.includes(id));
  return few.length ? few : core.slice(0, 1);
}

/** The core habits that decide a day. */
export const coreFor = (state, day) => coreIn(state, day, wholeCore(state, day));

/** A day with no core habits isn't judged: it can't be perfect and it isn't a miss. */
export const hasCore = (state, day) => coreFor(state, day).length > 0;

/** The core habits until `day`, when that is a day you changed them; empty otherwise. */
function coreBefore(state, day) {
  const history = state.program?.coreHistory || [];
  const i = history.findIndex((e) => e.from === day);
  return i > 0 ? history[i - 1].ids.filter((id) => !isPaused(state, id, day)) : [];
}

/**
 * True when every core habit for that day was done. On a day you changed them the old ones do too: adding
 * one late doesn't spoil a day you had already finished. `core`: the ones that decide it, when you have them already.
 */
export function isPerfectDay(state, day, core = coreFor(state, day)) {
  const done = state.completions[day] || [];
  const all = (ids) => ids.length > 0 && ids.every((id) => done.includes(id));
  return all(core) || all(coreIn(state, day, coreBefore(state, day)));
}

/**
 * The day you started, or picked your first core habits. It can be perfect, but it's never a miss: you may
 * have come at eleven at night.
 */
export function isFirstDay(state, day) {
  const { judgeFrom, coreHistory = [] } = state.program || {};
  if (day === judgeFrom) return true;
  const i = coreHistory.findIndex((e) => e.from === day);
  return i >= 0 && coreHistory[i].ids.length > 0 && !coreHistory[i - 1]?.ids.length;
}

/** Everything the UI needs about the current cycle. */
export function programStatus(state, today = dayKey()) {
  const core = coreHabitIds(state);
  const phase = phaseFor(state.plan, today);
  const cycle = phase.cycle;
  const doneToday = state.completions[today] || [];
  const todayDone = isPerfectDay(state, today);

  const totalDays = daysBetween(cycle.start, cycle.next);
  return {
    cycle,
    custom: isCustomPlan(state.plan),
    phaseKey: phase.key,
    phase: phaseInfoFor(phase),
    phaseSince: phase.since,
    phaseUntil: phase.until,
    phaseIndex: phase.index ?? null,
    // Your own plan: not started yet, or already over.
    pending: !!phase.pending,
    after: !!phase.after,
    startsIn: phase.pending ? daysBetween(today, cycle.start) : 0,
    phaseDay: Math.max(1, daysBetween(phase.since, today) + 1),
    day: Math.min(totalDays, Math.max(1, daysBetween(cycle.start, today) + 1)),
    totalDays,
    todayDone,
    todayCoreDone: core.filter((id) => doneToday.includes(id)).length,
    coreCount: core.length,
    coreIds: core,
    // The ones that decide today: all of them, but in exams.
    dayIds: coreFor(state, today),
  };
}
