/** When a day has nothing left to ask of you, and what the next one starts with (pure logic). */
import { dayKey, shiftDay } from './dates';
import { isWeekly, whenOf } from './habitPresets';
import { habitsOn } from './pauses';
import { coreHabitIds } from './program';
import { progression } from './progression';
import { isReviewed } from './review';
import { isVacation } from './wellbeing';

const FROM = 18; // o'clock: a day finished at noon still has an afternoon
const ORDER = ['morning', 'day', 'evening'];

/** The core is done (or the rough day's minimum) and the day is reviewed: Today can let you go. */
export function dayOver(state, now) {
  const today = dayKey(now);
  if (now.getHours() < FROM || state.timer || !isReviewed(state.journal[today])) return false;
  const { todayPerfect, todayRest } = progression(state, today);
  return todayPerfect || todayRest;
}

/** The habit tomorrow starts with: the one you picked in tonight's review, or else the first of your core. */
export function tomorrowFirst(state, today) {
  const tomorrow = shiftDay(today, 1);
  if (isVacation(state, tomorrow)) return null;
  const habits = habitsOn(state, tomorrow);
  const by = (id) => habits.find((h) => h.id === id);
  const picked = by(state.journal[today]?.focusHabit);
  if (picked) return picked;
  const core = coreHabitIds(state).map(by).filter((h) => h && !isWeekly(h));
  return core.sort((a, b) => ORDER.indexOf(whenOf(a)) - ORDER.indexOf(whenOf(b)))[0] || null;
}
