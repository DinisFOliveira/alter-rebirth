/** Habits that go by something you do in the app anyway, so they tick themselves (pure logic). The ticking is in store.js. */
import { BREAKFAST_HABIT, FOCUS_HABITS, MACROS_HABIT, PLAN_HABITS, PHOTO_HABIT, PLAN_TOMORROW_HABIT, REVIEW_HABITS, SLEEP_HABIT, WEEK_REVIEW_HABIT, nameKey } from './habitPresets';
import { minutesOf } from './habitTimers';

const HOW = {
  [PLAN_HABITS.weighIn]: 'when you log your weight',
  [PLAN_HABITS.logFood]: 'when you log a meal',
  [PLAN_HABITS.protein]: 'when you reach the day’s protein',
  [PLAN_HABITS.gym]: 'when you finish a workout',
  [SLEEP_HABIT]: 'after a night that long',
  [MACROS_HABIT]: 'when your protein is there and your calories are within 10% of the goal',
  [REVIEW_HABITS.journal]: 'when you write something in the evening review',
  [REVIEW_HABITS.win]: 'when you pick a win in the evening review',
  [REVIEW_HABITS.three]: 'when you pick three wins in the evening review',
};
/** These happen without the app too, so they also stay in the Shortcuts list and on notification buttons. */
const ALSO = {
  [BREAKFAST_HABIT]: 'when you log food before noon',
  [PLAN_TOMORROW_HABIT]: 'when you pick a habit for tomorrow in the evening review',
  [WEEK_REVIEW_HABIT]: 'when you look at your week to the last page',
  [PHOTO_HABIT]: 'when you take one here',
  ...Object.fromEntries(FOCUS_HABITS.map((name) => [name, 'when your focus blocks of the day add up to its time'])),
};
const byKey = (o) => new Map(Object.entries(o).map(([name, how]) => [nameKey(name), how]));
const BY_KEY = byKey({ ...HOW, ...ALSO });
const ALSO_KEYS = byKey(ALSO);

/** What ticks this habit, as the end of "Ticks itself …", or null when only you do. */
export const howItTicks = (name) => BY_KEY.get(nameKey(name)) || null;
/** Only the app can know this one is done (shortcutTicks.js uses it in place of howItTicks). */
export const onlyTheApp = (name) => BY_KEY.has(nameKey(name)) && !ALSO_KEYS.has(nameKey(name));

const LIVED = [PLAN_HABITS.gym, SLEEP_HABIT].map(nameKey);
/** Ticked by writing something down here: on a day without the app none of them is done, whatever you did. */
export const isLogging = (name) => onlyTheApp(name) && !LIVED.includes(nameKey(name));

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
  return { [REVIEW_HABITS.journal]: wrote, [REVIEW_HABITS.win]: wins >= 1, [REVIEW_HABITS.three]: wins >= 3, [PLAN_TOMORROW_HABIT]: !!entry?.reviewed && !!entry.focusHabit };
}

const NIGHT_OVER = '05:00'; // before it, it is a late snack
const NOON = '12:00';
/** More than a coffee with milk. */
const BREAKFAST_KCAL = 150;
/** Was there breakfast in a day's diary? */
export const hadBreakfast = (list) => (list || []).filter((e) => e.at >= NIGHT_OVER && e.at < NOON).reduce((n, e) => n + e.kcal * e.servings, 0) >= BREAKFAST_KCAL;

/** The habits a day's focus minutes are enough for, as { name: done }. The minutes are shared out, shortest first: an hour can't be both. */
export function focusTicks(habits, minutes) {
  const mine = habits.filter((h) => FOCUS_HABITS.some((n) => nameKey(n) === nameKey(h.name)) && minutesOf(h) > 0).sort((a, b) => minutesOf(a) - minutesOf(b));
  let need = 0;
  return Object.fromEntries(mine.map((h) => [h.name, minutes >= (need += minutesOf(h))]));
}
