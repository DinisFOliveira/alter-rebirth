/**
 * Habits counted by the week, Monday to Sunday (pure logic): "Gym, 4 times a week". habit.per is 'week' and habit.times
 * how many (1 when it isn't there). They never decide a day, so a day of rest is not a miss. Changing how many counts
 * from this week on: habit.before = [{ to: Sunday, times }] keeps what the weeks before asked for.
 */
import { parseDay, shiftDay } from './dates';
import { PLAN_HABITS, isWeekly, nameKey } from './habitPresets';

const weekday = (day) => (parseDay(day).getDay() + 6) % 7; // Monday is 0

/** How many times a week a habit asks for, in the week of `day` (this one without it): 1 to 6, or 7 for every day. */
export function timesOf(habit, day = null) {
  if (!isWeekly(habit)) return 7;
  const old = day && (habit.before || []).find((b) => day <= b.to);
  return Math.max(1, Math.min(6, (old ? old.times : habit.times) || 1));
}

/** Counted by the week and more than once: each day is a tick of its own. */
export const isCounted = (habit) => timesOf(habit) > 1 && isWeekly(habit);

/**
 * The week of a habit up to `day`: how many times it was done, how many it asks for, whether that is met, whether it
 * was done on the day itself, and `due`: the week can only still be met if it is done that day too.
 */
export function weekOf(state, habit, day) {
  const did = (d) => !!state.completions[d]?.includes(habit.id);
  const gone = weekday(day);
  let count = 0;
  for (let i = 0; i <= gone; i += 1) if (did(shiftDay(day, -i))) count += 1;
  const times = timesOf(habit, day);
  const today = did(day);
  return { count, times, met: count >= times, today, due: !today && count < times && times - count === 7 - gone };
}

/** Whether a habit has nothing left to ask on a day. */
export const habitDone = (state, habit, day) => {
  if (!isWeekly(habit)) return !!state.completions[day]?.includes(habit.id);
  const { met, today } = weekOf(state, habit, day);
  return met || today;
};

/** The habit asking for `times` a week from the week of `today` on (7: every day). */
export function withTimes(habit, times, today) {
  const { per, times: had, before = [], ...rest } = habit;
  if (!(times < 7)) return rest;
  const to = shiftDay(today, -weekday(today) - 1); // last Sunday
  const now = had || 1;
  const kept = per === 'week' && now !== times && !before.some((b) => b.to === to) ? [...before, { to, times: now }] : before;
  return { ...rest, per: 'week', ...(times > 1 ? { times } : {}), ...(kept.length ? { before: kept } : {}) };
}

export const everyText = (times) => (times >= 7 ? 'Every day' : times === 1 ? 'Once a week' : `${times}× a week`);

export const isGym = (habit) => nameKey(habit.name) === nameKey(PLAN_HABITS.gym);

/** How often a habit you add asks for: what it says, or for Gym the workouts a week of your program. */
export function timesForNew({ name, per, times }, workouts) {
  if (times >= 1 && times <= 7) return times;
  if (per === 'week') return 1;
  return isGym({ name }) && workouts >= 1 && workouts <= 6 ? workouts : 7;
}

/** Gym follows your program when its workouts a week change, unless you had chosen another number. */
export function gymFollows(habits, was, now, today) {
  if (was === now || !(now >= 1 && now <= 6)) return habits;
  return habits.map((h) => (isGym(h) && isWeekly(h) && timesOf(h) === was ? withTimes(h, now, today) : h));
}
