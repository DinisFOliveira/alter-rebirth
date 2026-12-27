/** The first week in the app, when some things have nothing to show yet or haven't been explained (pure logic). */
import { daysBetween } from './dates';
import { MACROS_HABIT, PLAN_HABITS, nameKey } from './habitPresets';
import { countSets } from './training';

const FIRST_WEEK = 7;

/** Is this someone's first week? Never for one with older days, wherever they came from. */
export function isNewcomer(state, today) {
  if (daysBetween(state.program?.startDay ?? today, today) >= FIRST_WEEK) return false;
  return !Object.keys(state.completions || {}).some((d) => daysBetween(d, today) >= FIRST_WEEK);
}

const has = (state, names) => state.habits.some((h) => names.map(nameKey).includes(nameKey(h.name)));

/** Is food part of what you came for? */
export const eats = (state) =>
  !!state.nutrition?.goal || Object.keys(state.body.food).length > 0 || has(state, [PLAN_HABITS.logFood, PLAN_HABITS.protein, PLAN_HABITS.weighIn, MACROS_HABIT]);

/** Have you logged a set yet? */
export const hasTrained = ({ training }) => Object.values(training.sessions || {}).some((s) => countSets(s) > 0);

/** Is the program yours: chosen, or trained with? Until then it is only a proposal. */
export const ownProgram = (state) => {
  const { programs, programId, daysPerWeek, split } = state.training;
  return !!programs?.some((p) => p.id === programId) || daysPerWeek != null || !!split || hasTrained(state);
};

/** Is training part of what you came for? */
export const trains = (state) => ownProgram(state) || has(state, [PLAN_HABITS.gym]);
