/** Habits ticked on the habits widget while the app was closed (widgets/HabitsWidget.tsx), read and put in their day. */
import { nowHHMM } from './clock';
import { dayKey } from './dates';
import { kindOf } from './habitGoals';
import { HABIT_PARTS } from './habitPresets';
import { onlyTheApp } from './selfTicks';

/** Is this one yours to tick there? The app does the others itself, and one done on another day of the week is undone in the app. */
export const canTap = (habit, done, doneThatDay) => kindOf(habit) !== 'sleep' && !onlyTheApp(habit.name) && (!done || doneThatDay);

/**
 * What was tapped after `since` (ms), oldest first: [{ id, part, done, day, time, at }]. The widget only keeps the last
 * tap of each circle on a day, so `done` is how it was left. `timeline`: what expo-widgets has stored, an entry for each
 * day; the last one also has the days after it, until the app is opened.
 */
export function readTaps(timeline, since = 0) {
  return (timeline || [])
    .flatMap(({ props }) => (props?.day ? (props.taps || []).map((t) => ({ ...t, day: t.day || props.day })) : []))
    .filter((t) => t.at > since)
    .sort((a, b) => a.at - b.at)
    .map(({ key, done, at, day }) => {
      const [id, part = null] = String(key).split(':');
      const when = new Date(at);
      return { id, part, done: !!done, day, at, time: dayKey(when) === day ? nowHHMM(when) : '23:59' };
    });
}

/** What Android's widget keeps (HabitsWidget.android.tsx), a list of touches with their day, as the timeline above. */
export const tapsTimeline = (shown) => (shown?.taps || []).map((tap) => ({ props: { day: tap.day, taps: [tap] } }));

/** What changes in the state with them in it. Nothing when it knew them all. */
export function withTaps(state, taps) {
  const completions = { ...state.completions };
  const parts = { ...state.parts };
  const tickedAt = { ...state.tickedAt };
  const habitTimers = { ...state.habitTimers };
  let any = false;
  for (const { id, part, done, day, time } of taps) {
    const habit = state.habits.find((h) => h.id === id);
    if (!habit) continue;
    const list = completions[day] || [];
    const all = habit.parts ? HABIT_PARTS[habit.parts] : null;
    let whole = done;
    if (all) {
      const was = parts[day]?.[id] || [];
      const now = !part ? (done ? all.map((p) => p.key) : []) : done ? [...new Set([...was, part])] : was.filter((k) => k !== part);
      if (now.length !== was.length) any = true;
      parts[day] = { ...parts[day], [id]: now };
      whole = all.every((p) => now.includes(p.key));
    }
    if (whole === list.includes(id)) continue;
    any = true;
    completions[day] = whole ? [...list, id] : list.filter((x) => x !== id);
    if (whole) tickedAt[day] = { ...tickedAt[day], [id]: time };
    // Its countdown has nothing left to do.
    delete habitTimers[id];
  }
  return any ? { completions, parts, tickedAt, habitTimers } : {};
}
