/**
 * A new phase on one screen (pure logic): what it does to your numbers, the habits that carry it, and when the plan card
 * offers it. A cut you are about to start is worked out as if it began today, so the screen says what the plate will.
 */
import { daysBetween, shiftDay } from './dates';
import { MACROS_HABIT, PLAN_HABITS, STEPS_HABIT, isWeekly } from './habitPresets';
import { followsPlan } from './nutrition';
import { isPaused } from './pauses';
import { DEFAULT_PLAN, cutRecommendation, cutWindow, dayTargets, isCustomPlan, lightestKg, nextPhaseChange, phaseFor, stateOn, weekAverage, withCutStart } from './plan';
import { coreHabitIds } from './program';
import { habitLike } from './sameHabit';
import { hasWork } from './training';

/** Days the card offers a phase that began by itself. */
const NEW_FOR = 7;
/** Less than this between two phases of the same kind is no change. */
const SAME_KCAL = 50;
/** More core habits than this and one more does harm: a plan brings at most as many (planImport.js). */
const MANY_CORE = 6;

/** Did you ever weigh in, or say what you weigh? Without it the plan goes by an example. */
const knowsWeight = (state) => Object.keys(state.body.weights).length > 0 || state.plan.startWeight !== DEFAULT_PLAN.startWeight;

/** The new phase in numbers. `was` and `then` are the targets (dayTargets) of the last day before it and of today in it. */
function changeOf(state, way, was, then, today) {
  const { phase, info } = then;
  const mine = followsPlan(state);
  // As low as anyone should eat, the weight moves slower than the phase wants.
  const paced = mine && !then.lightest && Math.abs(then.kcal - then.maintenance.value - info.adjust) <= 10;
  const next = nextPhaseChange(state, today);
  const now = weekAverage(state.body, today);
  let kg = null;
  if (paced && now && next?.sure) {
    const perWeek = (info.range[0] + info.range[1]) / 2;
    kg = now.kg + (perWeek * daysBetween(today, next.day)) / 7;
    if (perWeek < 0) kg = Math.max(kg, lightestKg(state.plan) ?? 0);
  }
  return {
    way,
    id: `${phase.key} ${phase.since}`,
    from: was.phase.key,
    key: phase.key,
    since: phase.since,
    after: !!phase.after,
    kcal: mine ? [was.kcal, then.kcal] : null,
    protein: mine && knowsWeight(state) ? [was.protein, then.protein] : null,
    lightest: mine && then.lightest,
    range: paced ? info.range : null,
    ends: next ? { day: shiftDay(next.day, -1), sure: next.sure, kg } : null,
  };
}

/**
 * The change of phase there is to show, or null: { way: 'start' (the year plan's cut, yours to start) | 'began' (its date came),
 * id, from, key, since, after (your plan is over), kcal and protein: [before, now], range (kg a week), ends: { day, sure, kg }, lightest }.
 * What nobody can know yet is null.
 */
export function newPhase(state, today) {
  const { plan } = state;
  const phase = phaseFor(plan, today);
  const custom = isCustomPlan(plan);
  if (!custom && phase.key === 'build' && today >= cutWindow(phase.cycle).earliest) {
    const started = { ...state, plan: withCutStart(plan, today) };
    return changeOf(started, 'start', dayTargets(state, today), dayTargets(started, today), today);
  }
  if (phase.pending || (phase.key === 'cut' && !custom && !phase.autoStarted)) return null;
  // You weren't here yet, or had another plan or goal the day before: then this one began with you, not by itself.
  const before = shiftDay(phase.since, -1);
  if (before < (state.program?.startDay || today) || stateOn(state, before) !== state) return null;
  const old = phaseFor(plan, before);
  if (!old.pending && old.since === phase.since) return null; // the first one
  const change = changeOf(state, 'began', dayTargets(state, before), dayTargets(state, today), today);
  return old.key === phase.key && !(change.kcal && Math.abs(change.kcal[1] - change.kcal[0]) >= SAME_KCAL) ? null : change;
}

/** What the plan card offers to open: the cut once its day is here, and a phase that began by itself for a few days, until you have seen it. */
export function phaseOffer(state, today) {
  if (!followsPlan(state)) return null;
  const phase = phaseFor(state.plan, today);
  if (phase.key === 'build' && !isCustomPlan(state.plan) && cutRecommendation(state, today).due) return newPhase(state, today);
  if (daysBetween(phase.since, today) >= NEW_FOR) return null;
  const change = newPhase(state, today);
  return change?.way === 'began' && change.id !== state.prefs?.phaseSeen ? change : null;
}

// Each line is one thing a phase needs, and any of its habits does it. `core`: it should count for the day.
const PROTEIN = { any: [PLAN_HABITS.protein, MACROS_HABIT], core: true };
const SCALE = { any: [PLAN_HABITS.weighIn, PLAN_HABITS.logFood, MACROS_HABIT], core: true };
const NEEDS = {
  build: [PROTEIN, SCALE],
  cut: [PROTEIN, SCALE, { any: [STEPS_HABIT], core: false }],
  maintain: [{ ...SCALE, core: false }],
};

/** The habits that would help in a phase and are missing, or not in your core: [{ name, core }]. Most of the time none. */
export function phaseHabits(state, key, today) {
  const ids = coreHabitIds(state);
  const full = ids.length >= MANY_CORE;
  return NEEDS[key].flatMap(({ any, core }) => {
    const mine = any.map((name) => habitLike(state.habits, name)).filter(Boolean);
    // One counted by the week can't be core, and one you turned off for a while is off because you said so.
    const enough = mine.some((h) => !core || full || ids.includes(h.id) || isWeekly(h) || isPaused(state, h.id, today));
    return enough ? [] : [{ name: mine[0]?.name ?? any[0], core: core && !full }];
  });
}

/** Do you lift, going by your workouts or your habits? */
export const lifts = (state) => Object.values(state.training?.sessions || {}).some(hasWork) || !!habitLike(state.habits, PLAN_HABITS.gym);
