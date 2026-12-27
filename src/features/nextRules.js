/** The one thing to do now for your alter, why this one and where (pure logic; the row is NextHabit.js). */
import { nowHHMM, toMin } from './clock';
import { addDays } from './dates';
import { chosen, nextUp, promiseNow } from './guide';
import { habitKey } from './habitGoals';
import { MACROS_HABIT, PLAN_HABITS, REVIEW_HABITS, SLEEP_HABIT, nameKey, whenOf } from './habitPresets';
import { isNewcomer } from './newcomer';
import { coreFor, coreHabitIds, isFirstDay, isPerfectDay } from './program';
import { progression } from './progression';
import { needsGoal } from './selfTicks';
import { isAsleep } from './sleep';
import { dayKey, habitParts } from './store';
import { usualTime } from './tickTimes';
import { isVacation } from './wellbeing';

const EVENING = '17:00';
const NIGHT_CARD = [4, 14]; // the hours Today asks about last night (SleepCard.js)
const PART = { morning: 8 * 60, day: 13 * 60, evening: 20 * 60 }; // for the ones without a usual time

// Where a habit that ticks itself gets done.
const DOORS = new Map(
  [
    [PLAN_HABITS.weighIn, 'weigh'],
    [PLAN_HABITS.logFood, 'log'],
    [PLAN_HABITS.protein, 'log'],
    [MACROS_HABIT, 'log'],
    [PLAN_HABITS.gym, 'workout'],
    [SLEEP_HABIT, 'today'],
    ...Object.values(REVIEW_HABITS).map((name) => [name, 'review']),
  ].map(([name, to]) => [nameKey(name), to])
);

const isSleep = (habit) => habitKey(habit) === nameKey(SLEEP_HABIT);

/** Where the habit gets done, or null when a tick is all it takes. */
function doorOf(state, habit, { hour, first }) {
  if (habitParts(habit)) return 'habits';
  if (isSleep(habit) && (first || hour < NIGHT_CARD[0] || hour >= NIGHT_CARD[1])) return null;
  return needsGoal(habit.name) && !state.nutrition?.goal ? null : DOORS.get(habitKey(habit)) ?? null;
}

/** Why this one: what you said or chose yourself, or the hour you usually do it. */
function whyOf(state, now, habit, word, last) {
  if (word?.habit.id === habit.id) return `You said ${word.time}`;
  if (state.journal?.[dayKey(addDays(now, -1))]?.focusHabit === habit.id) return 'You picked it in your review'; // last night, or this morning
  if (chosen(state, dayKey(now)).includes(habit.id)) return 'Your pick for this week';
  if (last) return 'Do it and today is perfect';
  const at = usualTime(state, habit.id);
  return at ? `You usually do it at ${at}` : 'One of your core habits';
}

/**
 * The one thing to do now for your alter: { title, why }, with { habit, small, door } while something is left. null on days that ask
 * nothing. The rule: your core habits in the order you usually do them, and the first one not done yet (see nextUp, which
 * your coach asks for too). What you promised or chose yourself comes first.
 */
export function nextCore(state, now) {
  const day = dayKey(now);
  if (!state.habits.length) return { emoji: '👋', title: 'Start here', why: 'Pick your first habits', door: 'today' };
  if (isVacation(state, day) || state.badDays?.[day]) return null;
  const ids = coreFor(state, day);
  if (!ids.length && coreHabitIds(state).length) return { emoji: '✅', title: 'Nothing today', why: 'Your core habits are off', door: 'habits' };
  if (!ids.length) return { emoji: '🎯', title: 'Pick your core habits', why: 'They decide your day', door: 'habits' };
  if (isPerfectDay(state, day)) {
    // One made core after the day was already perfect doesn't take it back.
    const more = ids.some((id) => !(state.completions[day] || []).includes(id));
    return { emoji: '✅', title: 'Perfect day', why: more ? 'It stays perfect' : ids.length > 1 ? `All ${ids.length} done` : 'Nothing left', door: 'habits' };
  }
  // On the way back after a relapse one or two are enough.
  const { restart, todayNear } = progression(state, day);
  if (restart && todayNear) return { emoji: '✅', title: 'Today is safe', why: 'Anything more is extra', door: 'habits' };

  const done = state.completions[day] || [];
  // One you promised for later waits for its time, unless it is all there is.
  const word = promiseNow(state, now);
  const later = word && !word.broken ? word.habit : null;
  const no = [...(state.prefs?.dropped?.day === day ? state.prefs.dropped.ids : []), ...(later ? [later.id] : [])];
  const open = state.habits.filter((h) => ids.includes(h.id) && !done.includes(h.id));
  const usual = (h) => usualTime(state, h.id);
  // On your first day the night is over before the app came: it goes last.
  const first = isFirstDay(state, day) && isNewcomer(state, day);
  const place = (h) => (first && isSleep(h) ? 24 * 60 : usual(h) ? toMin(usual(h)) : PART[whenOf(h)]);
  const mine = chosen(state, day);
  const waiting = open.filter((h) => !no.includes(h.id)).sort((a, b) => mine.includes(b.id) - mine.includes(a.id) || place(a) - place(b));
  const habit = (word?.broken ? word.habit : nextUp(state, now, no) ?? waiting[0]) ?? later;
  if (!habit) return null; // you said "not today" to all that is left

  const time = nowHHMM(now);
  const night = now.getHours() < 12 && isAsleep(state, time);
  const tonight = time < EVENING && (usual(habit) ? usual(habit) >= EVENING : whenOf(habit) === 'evening');
  const left = waiting.length + (later ? 1 : 0);
  const need = restart ? restart.need - restart.done : 0;
  // What is enough takes the whole line: next to anything else it was cut off.
  const enough = need ? (need === 1 ? 'ONE IS ENOUGH TODAY' : 'TWO ARE ENOUGH TODAY') : null;
  const count = left > 1 ? `${left} LEFT` : null;
  const small = night ? 'WHEN YOU WAKE UP' : enough ?? [habit === later ? 'LATER TODAY' : tonight ? 'FOR TONIGHT' : left === 1 && ids.includes(habit.id) ? 'LAST ONE TODAY' : 'DO THIS NEXT', count].filter(Boolean).join(' · ');
  const door = night ? 'habits' : doorOf(state, habit, { hour: now.getHours(), first });
  return { habit, small, title: habit.name, why: whyOf(state, now, habit, word, open.length === 1), door };
}
