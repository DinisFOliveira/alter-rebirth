/**
 * Which exercises people do the most, so the lists start with them (pure logic).
 *
 * LOGGED is the real measure, once the app has one: how many times everyone who uses it did each exercise,
 * { 'Bench press': 1234 }. Fill it in and it decides the order by itself. Until then COMMON does: the first ones by
 * how often lifters log them on strengthlevel.com (December 2026), the rest by what most gyms and programs have, which
 * is our own judgement.
 */
import { EXERCISES } from './exercises';

const LOGGED = null;

/** From the most common one down, within each muscle. What isn't here comes after, in the order of the library. */
const COMMON = [
  // Chest
  'Bench press', 'Dumbbell bench press', 'Machine chest press', 'Incline dumbbell press', 'Incline bench press', 'Push-up', 'Pec deck', 'Chest fly', 'Dips', 'Dumbbell fly', 'Smith machine bench press', 'Incline machine press', 'Smith machine incline press', 'Decline bench press',
  // Back
  'Pull-up', 'Lat pulldown', 'Seated cable row', 'Barbell row', 'Dumbbell row', 'Machine row', 'T-bar row', 'Chin-up', 'Close-grip lat pulldown', 'Shrug', 'Barbell shrug', 'Chest-supported row', 'Straight-arm pulldown',
  // Shoulders
  'Overhead press', 'Dumbbell shoulder press', 'Lateral raise', 'Machine shoulder press', 'Face pull', 'Reverse pec deck', 'Rear delt fly', 'Cable lateral raise', 'Arnold press', 'Front raise', 'Machine lateral raise', 'Smith machine shoulder press',
  // Arms
  'Biceps curl', 'Barbell curl', 'Triceps pushdown', 'Hammer curl', 'EZ-bar curl', 'Preacher curl', 'Skull crusher', 'Cable curl', 'Overhead triceps extension', 'Close-grip bench press', 'Incline dumbbell curl', 'Machine curl', 'Dumbbell triceps extension', 'Concentration curl', 'Rope hammer curl', 'Machine dip', 'Triceps kickback',
  // Quads
  'Squat', 'Leg press', 'Leg extension', 'Bulgarian split squat', 'Hack squat', 'Front squat', 'Goblet squat', 'Walking lunge', 'Smith machine squat', 'Bodyweight squat', 'Lunge', 'Step-up',
  // Hamstrings & glutes
  'Deadlift', 'Romanian deadlift', 'Hip thrust', 'Leg curl', 'Seated leg curl', 'Hip abduction', 'Sumo deadlift', 'Dumbbell Romanian deadlift', 'Trap bar deadlift', 'Glute bridge', 'Cable kickback', 'Machine hip thrust', 'Back extension', 'Kettlebell swing',
  // Calves
  'Calf raise', 'Seated calf raise', 'Leg press calf raise', 'Single-leg calf raise', 'Dumbbell calf raise',
  // Core
  'Plank', 'Crunch', 'Sit-up', 'Cable crunch', 'Hanging leg raise', 'Machine crunch', 'Russian twist', 'Hanging knee raise', 'Ab wheel rollout', 'Bicycle crunch', 'Lying leg raise',
];

const NAMES = Object.keys(EXERCISES);
const listed = new Map([...COMMON, ...NAMES.filter((n) => !COMMON.includes(n))].map((n, i) => [n, i]));

/** Sorts names, the most common one first. Your own exercises, which nobody else can have, go before them. */
export const byCommon = (a, b, logged = LOGGED) => (logged?.[b] || 0) - (logged?.[a] || 0) || (listed.get(a) ?? -1) - (listed.get(b) ?? -1) || a.localeCompare(b);
