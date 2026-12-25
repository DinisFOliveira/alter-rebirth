/** How many times in a row a habit was done (pure logic). */
import { addDays, dayKey, shiftDay } from './dates';
import { weekOf } from './habitWeek';
import { isPaused } from './pauses';
import { coreFor } from './program';
import { examsOn, isVacation } from './wellbeing';

/** Away, a rough day, the habit turned off or, for one they don't ask for, exams: not done, it doesn't end its streak, it only waits. */
export const isDayOff = (state, day, habitId) =>
  !!state.badDays?.[day] || isVacation(state, day) || (!!habitId && isPaused(state, habitId, day)) || (!!habitId && !!examsOn(state, day) && !coreFor(state, day).includes(habitId));
/** The same for a week with a day like that in it, by its Sunday or any other day it ends on. */
export const isWeekOff = (state, end, habitId) => Array.from({ length: 7 }, (_, i) => shiftDay(end, -i)).some((d) => isDayOff(state, d, habitId));

/** Consecutive days the habit was done, ending today (or yesterday if today isn't done yet). */
export function habitStreak(state, habitId, now = new Date()) {
  const done = (k) => (state.completions[k] || []).includes(habitId);
  let d = dayKey(now);
  if (!done(d)) d = shiftDay(d, -1);
  let n = 0;
  for (; done(d) || isDayOff(state, d, habitId); d = shiftDay(d, -1)) if (done(d)) n += 1;
  return n;
}

/** Consecutive weeks a habit was done as many times as it asks for, ending this week (or last week if not there yet). */
export function habitWeekStreak(state, habitId, now = new Date()) {
  const habit = [...state.habits, ...(state.archivedHabits || [])].find((h) => h.id === habitId) || { id: habitId, per: 'week' };
  const done = (k) => weekOf(state, habit, k).met;
  let sunday = dayKey(addDays(now, (7 - now.getDay()) % 7)); // the end of this week
  if (!done(dayKey(now))) sunday = shiftDay(sunday, -7);
  let n = 0;
  for (; done(sunday) || isWeekOff(state, sunday, habitId); sunday = shiftDay(sunday, -7)) if (done(sunday)) n += 1;
  return n;
}
