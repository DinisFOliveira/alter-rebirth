/** Yesterday, still open: what it is missing, and the habits it can be filled in with (pure logic). */
import { dayKey, shiftDay } from './dates';
import { isWeekly } from './habitPresets';
import { habitDone, isCounted, weekOf } from './habitWeek';
import { habitsOn } from './pauses';
import { isVacation } from './wellbeing';

const SINCE = new Date(2024, 0, 1).getTime();

/** The day a habit was made, from its id (see uid in store.js), or null for the ones the app came with. */
export function bornOn(habit) {
  const at = parseInt(String(habit.id).slice(0, -5), 36);
  return at > SINCE && at <= Date.now() ? dayKey(new Date(at)) : null;
}

/** The habits that existed on a day. One done before it was made here (a backup, a habit brought back) existed too. */
export const habitsThen = (state, day) => habitsOn(state, day).filter((h) => (bornOn(h) ?? day) <= day || state.completions[day]?.includes(h.id));

/**
 * What yesterday can still be filled in with: what wasn't ticked, a day of rest included. Null when the day isn't there to fill
 * in, or was the first one: it is never judged, and it may have started at eleven at night.
 */
export function leftYesterday(state, today) {
  const day = shiftDay(today, -1);
  if (day <= (state.program?.judgeFrom ?? today) || isVacation(state, day)) return null;
  return habitsThen(state, day).filter((h) => (!isWeekly(h) || isCounted(h)) && !habitDone(state, h, day));
}

/** Of those, how many the day did ask for, like the count over the list: one of the week only when its week needed that day. */
export const askedYesterday = (state, left, today) => left.filter((h) => !isWeekly(h) || weekOf(state, h, shiftDay(today, -1)).due).length;
