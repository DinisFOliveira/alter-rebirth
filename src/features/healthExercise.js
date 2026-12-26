/**
 * The workouts of your watch, and of other apps, in the day's exercise (pure logic). They come from Apple Health:
 *   nutrition.exercise[day] = [{ id, name, kcal }] what you typed, and [{ id: 'h…', name, kcal, minutes, at, from: 'health', strength?, guess? }].
 * `guess`: Health gave no calories (it may not be allowed to), so they are worked out from the minutes and your weight.
 * One you took away stays as { id, gone: true }, so it doesn't come back with the next look at Health.
 */
import { nowHHMM } from './clock';
import { dayKey } from './dates';

const SHORT = 1; // minutes: started by mistake
const SAME = 0.1; // typed over from the watch: the same calories, give or take a rounding
const GUESSED = 0.35; // the same, next to a guess

/** What Apple calls them (HKWorkoutActivityType), said in a word or two. The numbers are checked in modules/alter-health/tests. */
export const ACTIVITY = {
  1: 'American football', 2: 'Archery', 3: 'Australian football', 4: 'Badminton', 5: 'Baseball', 6: 'Basketball', 7: 'Bowling', 8: 'Boxing',
  9: 'Climbing', 10: 'Cricket', 11: 'Cross training', 12: 'Curling', 13: 'Cycling', 14: 'Dance', 16: 'Elliptical', 17: 'Horse riding',
  18: 'Fencing', 19: 'Fishing', 20: 'Strength training', 21: 'Golf', 22: 'Gymnastics', 23: 'Handball', 24: 'Hiking', 25: 'Hockey',
  26: 'Hunting', 27: 'Lacrosse', 28: 'Martial arts', 31: 'Paddling', 34: 'Racquetball', 35: 'Rowing', 36: 'Rugby', 37: 'Running',
  38: 'Sailing', 39: 'Skating', 40: 'Snow sports', 41: 'Football', 42: 'Softball', 43: 'Squash', 44: 'Stair climber', 45: 'Surfing',
  46: 'Swimming', 47: 'Table tennis', 48: 'Tennis', 49: 'Track and field', 50: 'Strength training', 51: 'Volleyball', 52: 'Walking',
  53: 'Water fitness', 54: 'Water polo', 55: 'Water sports', 56: 'Wrestling', 57: 'Yoga', 58: 'Barre', 59: 'Core training',
  60: 'Cross-country skiing', 61: 'Skiing', 62: 'Stretching', 63: 'HIIT', 64: 'Jump rope', 65: 'Kickboxing', 66: 'Pilates',
  67: 'Snowboarding', 68: 'Stairs', 69: 'Step training', 72: 'Tai chi', 73: 'Cardio', 74: 'Hand cycling', 75: 'Disc sports',
  76: 'Fitness gaming', 77: 'Dance', 78: 'Dance', 79: 'Pickleball', 80: 'Cooldown',
};

/** How hard each one is, in METs over resting: about the middle of what the Compendium of Physical Activities gives. */
const HARD = {
  4: 4.5, 6: 6, 8: 6.5, 9: 6, 11: 6, 13: 6, 14: 5, 16: 4, 21: 3.5, 22: 3, 23: 7, 24: 5, 28: 7, 34: 6, 35: 6, 36: 7, 37: 8, 39: 6, 41: 7, 43: 7, 44: 7,
  46: 6, 47: 3, 48: 6, 51: 3, 52: 2.5, 57: 1.5, 58: 2, 59: 3, 62: 1.3, 63: 7, 64: 9, 65: 7, 66: 2, 68: 7, 69: 5, 72: 2, 73: 6, 77: 5, 78: 4, 79: 4, 80: 1.5,
};
const guess = (w, kg) => Math.round((HARD[w.type] ?? (w.strength ? 4 : w.cardio ? 6 : w.stretch ? 1.5 : 3)) * kg * (w.minutes / 60));

const nameOf = (w) => ACTIVITY[w.type] || (w.strength ? 'Strength training' : w.cardio ? 'Cardio' : w.stretch ? 'Stretching' : 'Workout');
const shared = (a, b) => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** Two apps can save the same workout: of those that ran at the same time, the one that measured the most. Oldest first. */
const once = (list) =>
  [...list]
    .sort((a, b) => b.kcal - a.kcal)
    .reduce((kept, w) => (kept.some((k) => shared(k, w) > Math.min(k.end - k.start, w.end - w.start) / 2) ? kept : [...kept, w]), [])
    .sort((a, b) => a.start - b.start);

const entryOf = (w, kg) => ({
  id: `h${w.start}`,
  name: nameOf(w),
  kcal: Math.round(w.kcal) || guess(w, kg),
  minutes: Math.round(w.minutes),
  at: nowHHMM(new Date(w.start)),
  from: 'health',
  ...(w.strength ? { strength: true } : {}),
  ...(Math.round(w.kcal) ? {} : { guess: true }),
});

const isTyped = (e) => !e.gone && e.from !== 'health';

/**
 * The nutrition with the workouts Health has for `days` (today first). The very same object when nothing is new.
 * One without calories gets a guess for someone of `kg`, and one you had typed over from the watch already isn't counted twice.
 * `first`: this never ran before, so an earlier day you filled in by hand stays the way you left it.
 */
export function withHealthExercise(nutrition, workouts, days, { first = false, kg = 70 } = {}) {
  // No workouts at all is more often Health not being allowed to say than two weeks without one.
  if (!workouts?.length) return nutrition;
  const found = {};
  for (const w of once(workouts.filter((x) => x.minutes >= SHORT))) (found[dayKey(new Date(w.start))] ??= []).push(entryOf(w, kg));
  const before = nutrition?.exercise || {};
  const gone = new Set(days.flatMap((d) => before[d] || []).filter((e) => e.gone).map((e) => e.id));
  const after = { ...before };
  let changed = false;
  days.forEach((day, back) => {
    const had = before[day] || [];
    const typed = had.filter(isTyped);
    const fresh = first && back > 0 && typed.length ? [] : (found[day] || []).filter((e) => !gone.has(e.id) && !typed.some((x) => Math.abs(x.kcal - e.kcal) <= e.kcal * (e.guess ? GUESSED : SAME)));
    const list = [...fresh, ...had.filter((e) => e.from !== 'health')];
    if (JSON.stringify(list) === JSON.stringify(had)) return;
    changed = true;
    if (list.length) after[day] = list;
    else delete after[day];
  });
  return changed ? { ...nutrition, exercise: after } : nutrition;
}

/** A day's exercise without one of them: gone when you typed it, remembered as taken away when it comes from Health. */
export const withoutExercise = (list, id) => (list || []).flatMap((e) => (e.id !== id ? [e] : e.from === 'health' ? [{ id, gone: true, ...(e.strength ? { strength: true } : {}) }] : []));
