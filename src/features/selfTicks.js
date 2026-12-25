/** Habits that go by something you do in the app anyway, so they tick themselves (pure logic). The ticking is in store.js. */
import { MACROS_HABIT, PLAN_HABITS, REVIEW_HABITS, SLEEP_HABIT, nameKey } from './habitPresets';

const HOW = {
  [PLAN_HABITS.weighIn]: 'when you log your weight',
  [PLAN_HABITS.logFood]: 'when you log a meal',
  [PLAN_HABITS.protein]: 'when you reach the day’s protein',
  [PLAN_HABITS.gym]: 'when you finish a workout',
  [SLEEP_HABIT]: 'after a night of 7 hours or more',
  [MACROS_HABIT]: 'when your protein is there and your calories are within 10% of the goal',
  [REVIEW_HABITS.journal]: 'when you write something in the evening review',
  [REVIEW_HABITS.win]: 'when you pick a win in the evening review',
  [REVIEW_HABITS.three]: 'when you pick three wins in the evening review',
};
const BY_KEY = new Map(Object.entries(HOW).map(([name, how]) => [nameKey(name), how]));

/** What ticks this habit, as the end of "Ticks itself …", or null when only you do. */
export const howItTicks = (name) => BY_KEY.get(nameKey(name)) || null;

const BY_GOAL = [PLAN_HABITS.protein, MACROS_HABIT].map(nameKey);
/** Ticked by reaching a food goal, so it needs one first. */
export const needsGoal = (name) => BY_GOAL.includes(nameKey(name));

const OFF = 0.1;
/** Did the day's food reach its targets? `goal`: calories, workout included. Too much counts as little as too few. */
export const macrosHit = (food, protein, goal) => food?.protein != null && food.protein >= protein && goal > 0 && Math.abs((food.kcal || 0) - goal) <= goal * OFF;

/** The habits an evening review does: { name: done }. Wins the app found that you never looked at aren't picked. */
export function reviewTicks(entry) {
  const wins = entry?.reviewed && !entry.unseenWins ? entry.wins?.length || 0 : 0;
  const wrote = !!entry?.reviewed && [entry.improve, entry.upset].some((t) => t?.trim());
  return { [REVIEW_HABITS.journal]: wrote, [REVIEW_HABITS.win]: wins >= 1, [REVIEW_HABITS.three]: wins >= 3 };
}
