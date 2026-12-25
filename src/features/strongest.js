/**
 * Who is the strongest in each muscle, also when you don't do the same exercises (pure logic).
 *
 * Every muscle is measured in kilos of one lift, its yardstick: "≈ 86 kg" for the chest is what your best set would be
 * worth on the bench. The yardstick itself always counts first, without converting. Without it, your best free weight
 * does, and only then a machine, a cable or your own body, which say the least about someone else's.
 * How much one lift is worth in another is our own judgement, no study. That is why it says ≈.
 */
import { EXERCISES, MUSCLES } from './exercises';
import { e1rm } from './training';

/** What someone usually lifts in each, for every kilo of the first one. Dumbbells by the one in your hand. */
const LIKE = {
  chest: {
    'Bench press': 1, 'Incline bench press': 0.85, 'Dumbbell bench press': 0.42, 'Incline dumbbell press': 0.37, 'Dumbbell fly': 0.24,
    'Machine chest press': 1, 'Smith machine incline press': 0.88, 'Pec deck': 0.85, 'Chest fly': 0.3, Dips: 1.2, 'Push-up': 1.05,
  },
  back: {
    'Barbell row': 1, 'Dumbbell row': 0.5,
    'T-bar row': 1, 'Chest-supported row': 0.9, 'Machine row': 1, 'Seated cable row': 0.95, 'Lat pulldown': 0.95, 'Close-grip lat pulldown': 0.97, 'Pull-up': 1.2, 'Chin-up': 1.25, 'Inverted row': 0.95,
  },
  shoulders: {
    'Overhead press': 1, 'Dumbbell shoulder press': 0.45, 'Arnold press': 0.4, 'Lateral raise': 0.22, 'Rear delt fly': 0.22,
    'Machine shoulder press': 1.05, 'Cable lateral raise': 0.18, 'Reverse pec deck': 0.9, 'Face pull': 0.65, 'Upright row': 0.8, 'Pike push-up': 1.3,
  },
  arms: {
    'Barbell curl': 1, 'EZ-bar curl': 0.97, 'Biceps curl': 0.42, 'Hammer curl': 0.46, 'Incline dumbbell curl': 0.36, 'Skull crusher': 0.95, 'Close-grip bench press': 1.95,
    'Preacher curl': 0.9, 'Cable curl': 1, 'Triceps pushdown': 1.05, 'Overhead triceps extension': 0.9, 'Bench dip': 1.6, 'Diamond push-up': 1.5,
  },
  quads: {
    Squat: 1, 'Front squat': 0.8, 'Goblet squat': 0.4, 'Bulgarian split squat': 0.25, 'Walking lunge': 0.25, 'Step-up': 0.25,
    'Hack squat': 1.1, 'Smith machine squat': 1.02, 'Leg press': 1.8, 'Leg extension': 0.75,
  },
  hams: {
    Deadlift: 1, 'Romanian deadlift': 0.8, 'Dumbbell Romanian deadlift': 0.34, 'Single-leg Romanian deadlift': 0.22, 'Good morning': 0.45, 'Hip thrust': 1.05,
    'Leg curl': 0.42, 'Seated leg curl': 0.48,
  },
  calves: { 'Calf raise': 1, 'Seated calf raise': 0.65, 'Single-leg calf raise': 0.85 },
  core: { 'Cable crunch': 1, 'Hanging leg raise': 0.75, 'Ab wheel rollout': 0.85 },
};
/** Moves with your own weight count as if everyone weighed this, so nobody's weight has to be told, or can be guessed. */
const BODY = 70;
const OWN = { 'Push-up': 0.65, 'Inverted row': 0.6, 'Pike push-up': 0.7, 'Bench dip': 0.6, 'Diamond push-up': 0.65, 'Hanging leg raise': 0.35, 'Ab wheel rollout': 0.45 };
/** More repetitions than this say little about how strong you are: the rest is stamina. */
export const MOST_REPS = 12;
const MOST_OWN = 20;
const FREE = ['barbell', 'dumbbell'];

export const yardOf = (muscle) => Object.keys(LIKE[muscle])[0];
export const labelOf = (muscle) => MUSCLES[muscle].label;
export const PLACES = Object.keys(LIKE);
export const muscleOf = (lift) => PLACES.find((m) => lift in LIKE[m]) || null;

/** Kilos of the yardstick that a set of `lift` is worth. */
function valueOf(muscle, lift, kg, reps) {
  const load = kg > 0 ? e1rm(kg, Math.min(reps, MOST_REPS)) : e1rm(BODY * (OWN[lift] || 1), Math.min(reps, MOST_OWN));
  return load / LIKE[muscle][lift];
}
const trust = (muscle, lift) => (lift === yardOf(muscle) ? 2 : FREE.includes(EXERCISES[lift].equip) ? 1 : 0);

/** The set that counts for someone in a muscle: { lift, kg, reps, value, exact }, or null. `lifts` as in board.js. */
export function bestIn(lifts, muscle) {
  const sets = Object.entries(lifts || {})
    .filter(([lift]) => lift in LIKE[muscle])
    .map(([lift, [kg, reps]]) => ({ lift, kg, reps, value: valueOf(muscle, lift, kg, reps), exact: trust(muscle, lift) === 2 }));
  return sets.sort((a, b) => trust(muscle, b.lift) - trust(muscle, a.lift) || b.value - a.value)[0] || null;
}

/** What a kilo, or a repetition, of someone's line is worth on the yardstick: a function of the numbers in `past`. */
export const onYard = (muscle, lift) => (v) => (EXERCISES[lift].equip === 'bodyweight' ? valueOf(muscle, lift, 0, v) : v / LIKE[muscle][lift]);

/** The set of your own exercise that is worth more than `rival` kilos of the yardstick: { lift, kg, reps }, or null when none would be. */
export function toBeat(best, muscle, rival) {
  const lift = best?.lift || yardOf(muscle);
  const info = EXERCISES[lift];
  const more = (kg, reps) => Math.floor(valueOf(muscle, lift, kg, reps) + 1e-6) > rival;
  if (info.equip === 'bodyweight') {
    const reps = Array.from({ length: MOST_OWN }, (_, i) => i + 1).find((n) => more(0, n));
    return reps ? { lift, kg: 0, reps } : null;
  }
  const reps = best ? Math.min(best.reps, MOST_REPS) : info.reps[0];
  const step = info.step || 2.5;
  // From one step up: no kilos at all would count as your own body.
  let kg = Math.max(step, Math.floor(((rival * LIKE[muscle][lift]) / (1 + reps / 30)) / step) * step);
  while (!more(kg, reps)) kg += step;
  return { lift, kg, reps };
}
