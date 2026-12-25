/**
 * Water: how much today, the goal, and the habit that ticks itself.
 *
 * state.water = { day: ml } is only what was logged in the app or on its watch. It is saved to Apple Health too,
 * so what Health counted from elsewhere (a shortcut, a bottle, another app) is kept apart, in `counts.elsewhere`
 * (see health.js): adding the two never counts a glass twice.
 */
import { dayKey, parseDay, shiftDay } from './dates';

export const GLASS = 250;
export const BOTTLE = 500;

const MOST = 12000; // ml in a day: more than this is a slip of the finger
const ML_PER_KG = 30; // on top of the water in food
const STILL_USED = 7; // days without any before the card goes away again

const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The goal in a water habit's name, in ml: "3L of water" → 3000, "8 glasses of water" → 2000. Null for others. */
export function waterGoal(name) {
  const text = plain(name);
  if (!/\b(water|agua)\b/.test(text)) return null;
  const m = /(\d+(?:[.,]\d+)?)\s*(ml|cl|l|lit(?:er|re|ro)s?|glass(?:es)?|copos?)\b/.exec(text);
  if (!m) return null;
  const unit = m[2];
  const n = parseFloat(m[1].replace(',', '.')) * (unit === 'ml' ? 1 : unit === 'cl' ? 10 : /^[gc]/.test(unit) ? 250 : 1000);
  return n >= 250 && n <= 10000 ? Math.round(n) : null;
}

/** "Drink water", "Hydrate": about water, without saying how much. Not "Water the plants". */
const JUST_WATER = /^\W*(?:(?:drink|beber|stay|more|mais|enough|plenty of)\s+)*(?:water|agua|hydrated?|hydration)\W*$/;
export const isWaterHabit = (habit) => habit.per !== 'week' && (habit.kind === 'water' || waterGoal(habit.name) != null || JUST_WATER.test(plain(habit.name)));

/** A goal for your weight, to the nearest 250 ml, or 2 L until you weigh in. */
function usualGoal(state) {
  const weights = state.body?.weights || {};
  const last = Object.keys(weights).reduce((a, b) => (b > a ? b : a), '');
  return last ? Math.min(3500, Math.max(1500, Math.round((weights[last] * ML_PER_KG) / 250) * 250)) : 2000;
}

/** How much a water habit asks for. */
export const habitWater = (state, habit) => habit.goal ?? waterGoal(habit.name) ?? usualGoal(state);

/** The day's goal in ml: your water habit's, or one for your weight. */
export function waterTarget(state) {
  const habit = state.habits.find(isWaterHabit);
  return habit ? habitWater(state, habit) : usualGoal(state);
}

/** What Health counted that day from anywhere but this app. Counts saved by an older version had nothing of ours in them. */
export const waterElsewhere = (counts, day) => (counts?.day === day ? (counts.elsewhere ?? counts.water ?? 0) : 0);

/** All the water of a day, in ml. `counts` is what Health counted (useHealth), if there is one. */
export const waterOn = (state, day, counts) => (state.water?.[day] || 0) + waterElsewhere(counts, day);

/** A day before Health has counted anything: water in ml, steps, and the rest in minutes. */
export const NO_COUNTS = { steps: 0, water: 0, elsewhere: 0, strength: 0, cardio: 0, stretch: 0, mindful: 0, daylight: 0 };

/** Health's counts with the water of this moment, for whatever shows a habit's progress: works without Health too. */
export function withWater(counts, state, day) {
  const water = waterOn(state, day, counts);
  if (counts?.day !== day) return water ? { ...NO_COUNTS, day, water } : counts;
  return counts.water === water ? counts : { ...counts, water, elsewhere: waterElsewhere(counts, day) };
}

/** Is water something this person cares about? A water habit, or some logged here or in Health this last week. `lastAt`: when Health last got some. */
export function showsWater(state, day, lastAt) {
  if (state.habits.some(isWaterHabit)) return true;
  if (lastAt >= parseDay(shiftDay(day, -STILL_USED)).getTime()) return true;
  return Array.from({ length: STILL_USED }, (_, i) => shiftDay(day, -i)).some((d) => state.water?.[d] > 0);
}

/**
 * The state with `ml` more water on a day (less, when negative: an undo). Going past the goal ticks the water habit
 * and going back under it unticks it, today only like every other habit. `elsewhere` is what Health already counted
 * that day; without it (the watch doesn't know) the next look at Health ticks the habit. `heard`: it was drunk on that
 * day and only gets here now, so the habit is ticked on a past day too.
 */
export function addWater(state, day, ml, elsewhere = 0, heard = false) {
  const had = state.water?.[day] || 0;
  const has = Math.min(MOST, Math.max(0, Math.round(had + ml)));
  if (!Number.isFinite(has) || has === had) return state;
  const water = { ...state.water };
  if (has) water[day] = has;
  else delete water[day];
  const next = { ...state, water };
  if (day !== dayKey() && !heard) return next;

  const list = state.completions[day] || [];
  const crossed = (up) => state.habits.filter(isWaterHabit).filter((h) => {
    const goal = habitWater(state, h);
    const [before, after] = [had + elsewhere >= goal, has + elsewhere >= goal];
    return before !== after && after === up;
  }).map((h) => h.id);
  const on = crossed(true).filter((id) => !list.includes(id));
  const off = crossed(false).filter((id) => list.includes(id));
  if (on.length || off.length) next.completions = { ...state.completions, [day]: [...list.filter((id) => !off.includes(id)), ...on] };
  return next;
}

/** "750 ml", "1.25 L". Rounded down, so it never says the goal is there before it is. */
export const litres = (ml) => (ml < 1000 ? `${Math.floor(ml)} ml` : `${Math.floor(ml / 10) / 100} L`);
