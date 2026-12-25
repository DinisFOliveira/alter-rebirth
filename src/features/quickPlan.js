/**
 * The three questions of a first start (QuickStart.js): what you want, how many workouts, support or coach.
 * It gives three core habits at most, which one can keep, and one or two extras. No calories: those need your weight,
 * and Train › Calories asks for it when you get there.
 */

import { HABIT_GROUPS, PLAN_HABITS, SLEEP_HABIT, STEPS_HABIT } from './habitPresets';

export const QUICK_GOALS = [
  { key: 'lose', label: 'Lose fat', core: [PLAN_HABITS.logFood, STEPS_HABIT, SLEEP_HABIT], extra: [PLAN_HABITS.weighIn] },
  { key: 'build', label: 'Build muscle', core: [PLAN_HABITS.protein, PLAN_HABITS.logFood, SLEEP_HABIT], extra: ['Creatine'] },
  { key: 'order', label: 'Get my days in order', core: ['#1 priority', 'Phone-free morning', SLEEP_HABIT], extra: ['Read'] },
];

const PROGRAM = { 2: 'fb2', 3: 'fb3', 4: 'ul4', 5: 'ulppl5', 6: 'ppl6' };
export const QUICK_DAYS = [0, 2, 3, 4, 5, 6];

const PRESETS = HABIT_GROUPS.flatMap((g) => g.habits);

/** { habits: [{ name, emoji, stat, per, core }], program (a key of programs.js) or null, days } */
export function quickPlan({ goal, days }) {
  const { core, extra } = QUICK_GOALS.find((g) => g.key === goal) ?? QUICK_GOALS[2];
  const names = [...core, ...(days ? [PLAN_HABITS.gym] : []), ...extra];
  // Gym takes its times a week from `days` (see timesForNew in habitWeek.js).
  const habits = names.map((n) => {
    const [name, emoji, stat, o] = PRESETS.find((h) => h[0] === n);
    return { name, emoji, stat, per: o?.per, core: core.includes(n) };
  });
  return { habits, program: PROGRAM[days] ?? null, days };
}
