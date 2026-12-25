/** Habits ticked by the "Habit done" action while the app was closed (modules/alter-shortcuts), read and put in their day. */
import { dayKey, shiftDay } from './dates';
import { kindOf } from './habitGoals';
import { HABIT_PARTS } from './habitPresets';
import { habitLike } from './sameHabit';
import { onlyTheApp } from './selfTicks';

/** From this hour on, a habit done in parts means its evening one. */
const EVENING = 15;

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

/** What the action lets you pick: the habits only you can tick. */
export const tickable = (state) => state.habits.filter((h) => kindOf(h) !== 'sleep' && !onlyTheApp(h.name)).map((h) => h.name);

/** `day`: the one a notification was about; a "Did it" pressed the next morning is still for the day before. Older than that it doesn't count. */
function dayFor(day, when) {
  const now = dayKey(when);
  if (!day || day >= now) return now;
  return day === shiftDay(now, -1) ? day : null;
}

/** { ticks: [{ habit, day, time, late }], ids }: what came in, oldest first. One for a habit that is gone is left out. `taken`: ids to skip. */
export function readTicks(list, state, taken = new Set()) {
  const all = list.map(parse).filter((x) => x.id && !taken.has(x.id));
  const ticks = all.flatMap(({ at, habit: name, day: about }) => {
    // An automation made before a habit got its short name still says "10k steps".
    const habit = name ? habitLike(state.habits, String(name)) : null;
    const when = new Date(at);
    const day = at > 0 ? dayFor(about, when) : null;
    if (!habit || !day) return [];
    const two = (n) => String(n).padStart(2, '0');
    const time = day === dayKey(when) ? `${two(when.getHours())}:${two(when.getMinutes())}` : '23:59';
    return [{ habit, day, time, late: time >= `${EVENING}:00` }];
  });
  return { ticks, ids: all.map((x) => x.id) };
}

/** The state with them in it, each on the day and at the time it happened. One already ticked changes nothing. */
export function withTicks(state, ticks) {
  const completions = { ...state.completions };
  const parts = { ...state.parts };
  const tickedAt = { ...state.tickedAt };
  let any = false;
  for (const { habit, day, time, late } of ticks) {
    const list = completions[day] || [];
    if (list.includes(habit.id)) continue;
    any = true;
    const all = habit.parts ? HABIT_PARTS[habit.parts] : null;
    if (all) {
      const now = all.find((p) => (p.when === 'evening') === late) || all[0];
      const done = [...new Set([...(parts[day]?.[habit.id] || []), now.key])];
      parts[day] = { ...parts[day], [habit.id]: done };
      if (!all.every((p) => done.includes(p.key))) continue;
    }
    completions[day] = [...list, habit.id];
    tickedAt[day] = { ...tickedAt[day], [habit.id]: time };
  }
  return any ? { completions, parts, tickedAt } : {};
}
