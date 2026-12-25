/**
 * How strong everyone is in each muscle, also when nobody does the same exercises (pure logic).
 *
 * A kilo doesn't cost the same everywhere: who benches 100 kg moves some 236 on the leg press and 17 in each hand on a
 * lateral raise. TYPICAL says how much, so any set becomes points: 100 is as strong as that person, in every exercise
 * and in every muscle. A muscle goes by your best exercise for it, and gets up to 7% more when others back it up. Doing
 * more never takes points away.
 */
import { EXERCISES, PARTS, partsOf } from './exercises';
import { e1rm } from './training';

/**
 * The most that someone who benches 100 kg usually lifts once, in kilos. Dumbbells by the one in your hand. For your own
 * body, see OWN. The big ones follow the averages that lifters log on strengthlevel.com (men, intermediate, December
 * 2026); the ones between them are our own judgement, from the closest of those. What isn't here, like a crunch or a plank, is about stamina and gives no points.
 */
const TYPICAL = {
  'Bench press': 100, 'Decline bench press': 105, 'Smith machine bench press': 103, 'Dumbbell bench press': 40, 'Dumbbell floor press': 40, 'Machine chest press': 101,
  'Incline bench press': 90, 'Incline dumbbell press': 37, 'Smith machine incline press': 92, 'Incline machine press': 95,
  'Chest fly': 34, 'Low-to-high cable fly': 28, 'Pec deck': 92, 'Dumbbell fly': 25, 'Incline dumbbell fly': 23,
  Dips: 110, 'Straight-bar dip': 105, 'Ring dip': 98, 'Archer push-up': 62, 'Pseudo planche push-up': 60, 'One-arm push-up': 52, 'Push-up': 85, 'Incline push-up': 80, 'Decline push-up': 88,

  'Barbell row': 91, 'Pendlay row': 88, 'Dumbbell row': 44, 'T-bar row': 90, 'Chest-supported row': 78, 'Machine row': 92, 'Seated cable row': 88, 'Single-arm cable row': 44, 'Inverted row': 80,
  'Lat pulldown': 85, 'Close-grip lat pulldown': 87, 'Single-arm lat pulldown': 42, 'Straight-arm pulldown': 42, 'Dumbbell pullover': 40, 'Pull-up': 98, 'Chin-up': 101, 'Neutral-grip pull-up': 100, 'Chest-to-bar pull-up': 88, 'Archer pull-up': 78, 'Muscle-up': 76,
  Shrug: 44, 'Barbell shrug': 125, 'Rack pull': 188, 'Machine back extension': 110, 'Back extension': 58,

  'Overhead press': 65, 'Push press': 84, 'Dumbbell shoulder press': 31, 'Arnold press': 27, 'Machine shoulder press': 70, 'Smith machine shoulder press': 72, 'Pike push-up': 70, 'Elevated pike push-up': 75, 'Handstand push-up': 78, 'Front raise': 17,
  'Lateral raise': 17, 'Cable lateral raise': 13, 'Machine lateral raise': 48, 'Upright row': 52,
  'Rear delt fly': 16, 'Cable rear delt fly': 12, 'Reverse pec deck': 58, 'Face pull': 44,

  'Barbell curl': 47, 'EZ-bar curl': 45, 'Biceps curl': 22, 'Concentration curl': 18, 'Spider curl': 17, 'Dumbbell preacher curl': 18, 'Incline dumbbell curl': 17,
  'Preacher curl': 42, 'Machine curl': 45, 'Cable curl': 46, 'Behind-the-back cable curl': 17,
  'Hammer curl': 24, 'Rope hammer curl': 46, 'Reverse curl': 36, 'Wrist curl': 23, 'Reverse wrist curl': 12,
  'Skull crusher': 44, 'Dumbbell skull crusher': 17, 'Dumbbell triceps extension': 32, 'Triceps kickback': 15, 'Close-grip bench press': 88,
  'Triceps pushdown': 56, 'Single-arm pushdown': 22, 'Overhead triceps extension': 48, 'Machine triceps extension': 60, 'Machine dip': 95, 'Bench dip': 75, 'Diamond push-up': 72, 'Bodyweight triceps extension': 60, 'Ring curl': 50,

  Squat: 136, 'Box squat': 136, 'Front squat': 108, 'Smith machine squat': 140, 'Hack squat': 158, 'Belt squat': 135, 'Pendulum squat': 120, 'Leg press': 236, 'Single-leg leg press': 120,
  'Goblet squat': 46, 'Dumbbell squat': 44, 'Bulgarian split squat': 32, 'Walking lunge': 31, 'Reverse lunge': 31, 'Barbell lunge': 80, 'Step-up': 31, 'Leg extension': 103, 'Pistol squat': 80,

  Deadlift: 160, 'Sumo deadlift': 162, 'Trap bar deadlift': 170, 'Romanian deadlift': 127, 'Stiff-leg deadlift': 120, 'Smith machine Romanian deadlift': 128, 'Good morning': 75,
  'Dumbbell Romanian deadlift': 48, 'Single-leg Romanian deadlift': 32, 'Hip thrust': 146, 'Machine hip thrust': 154, 'Dumbbell hip thrust': 60, 'Cable pull-through': 66,
  'Cable kickback': 25, 'Machine glute kickback': 70, 'Hip abduction': 110, 'Kettlebell swing': 46,
  'Leg curl': 66, 'Seated leg curl': 77, 'Standing leg curl': 35, 'Nordic curl': 50, 'Glute-ham raise': 47,

  'Calf raise': 143, 'Smith machine calf raise': 143, 'Leg press calf raise': 205, 'Dumbbell calf raise': 50, 'Seated calf raise': 95, 'Single-leg calf raise': 112,
  'Cable crunch': 68, 'Machine crunch': 70, 'Hanging leg raise': 37, 'Hanging knee raise': 30, 'Ab wheel rollout': 44, 'Toes-to-bar': 38, 'Dragon flag': 50, 'Cable woodchop': 42, 'Pallof press': 32, 'Side bend': 44,
};

/** Moves with your own weight count as if everyone weighed this, so nobody's weight has to be told, or can be guessed. */
const BODY = 70;
/** How much of it each one moves. A pull-up or a dip moves it all. */
const OWN = {
  'Push-up': 0.65, 'Incline push-up': 0.5, 'Decline push-up': 0.72, 'Inverted row': 0.6, 'Pike push-up': 0.7, 'Bench dip': 0.6, 'Diamond push-up': 0.65,
  'Archer push-up': 0.65, 'Pseudo planche push-up': 0.65, 'One-arm push-up': 0.7, 'Elevated pike push-up': 0.8, 'Handstand push-up': 0.95, 'Bodyweight triceps extension': 0.6, 'Ring curl': 0.5, 'Pistol squat': 0.9,
  'Toes-to-bar': 0.4, 'Dragon flag': 0.6, 'Hanging leg raise': 0.35, 'Hanging knee raise': 0.25, 'Ab wheel rollout': 0.45, 'Back extension': 0.5, 'Nordic curl': 0.6, 'Glute-ham raise': 0.5,
};
/** More repetitions than this say little about how strong you are: the rest is stamina. */
export const MOST_REPS = 12;
const MOST_OWN = 20;
/** An exercise as good as this part of your best one backs it up, and this many can. */
const BACKED = 0.9;
const MOST = 3;
/** Where an exercise only helps, it says less: a leg press tells something about your glutes too. */
const HELPS = 0.7;

export const PLACES = Object.keys(PARTS);
export const labelOf = (part) => PARTS[part].label;
const own = (lift) => EXERCISES[lift].equip === 'bodyweight';
const counts = (lift) => Object.hasOwn(TYPICAL, lift);
/** The muscles an exercise gives points to. */
export const placesOf = (lift) => (counts(lift) ? partsOf(lift).main : []);

/**
 * What a set is worth, to compare it with others of that exercise: kilos of an estimated max, or repetitions with your own
 * weight. Kilos on a belt become the repetitions they are as hard as.
 */
export function worth(lift, [kg, reps]) {
  if (!own(lift)) return e1rm(kg, Math.min(reps, MOST_REPS));
  if (!(kg > 0)) return reps;
  const body = BODY * (OWN[lift] || 1);
  return 30 * (e1rm(body + kg, Math.min(reps, MOST_REPS)) / body - 1);
}
/** What it is worth in points: many repetitions in a row are stamina, not strength. */
export const capped = (lift, v, kg = 0) => (own(lift) && !(kg > 0) ? Math.min(v, MOST_OWN) : v);

/** "60 kg × 8", "12 reps", and "+20 kg × 6" with a belt. */
export const setText = (lift, kg, reps) => (kg > 0 ? `${own(lift) ? '+' : ''}${Math.round(kg * 100) / 100} kg × ${reps}` : `${reps} rep${reps === 1 ? '' : 's'}`);

/** The points of an exercise, by what your best set of it is worth. */
export const pointsFor = (lift, v) => ((own(lift) ? e1rm(BODY * (OWN[lift] || 1), v) : v) / TYPICAL[lift]) * 100;

/** Someone's points in a muscle: { points, from: [{ lift, points }] }, the exercise that says the most first, or null. `best`: { lift: v }. */
export function pointsIn(best, part) {
  const from = Object.keys(best)
    .filter(counts)
    .flatMap((lift) => {
      const { main, help } = partsOf(lift);
      const share = main.includes(part) ? 1 : help.includes(part) ? HELPS : 0;
      return share ? [{ lift, points: pointsFor(lift, best[lift]) * share }] : [];
    })
    .sort((a, b) => b.points - a.points || a.lift.localeCompare(b.lift));
  if (!from.length) return null;
  const least = from[0].points * BACKED;
  const sum = Array.from({ length: MOST }, (_, i) => Math.max(from[i]?.points || 0, least)).reduce((a, b) => a + b, 0);
  return { points: sum / (1 + (MOST - 1) * BACKED), from: from.slice(0, MOST).filter((x) => x.points >= least) };
}

const whole = (points) => Math.floor(points + 1e-6);

/**
 * The next set that gives you more than `rival` points in a muscle: { lift, kg, reps }, or null when none in reach would.
 * Of your own exercises, the one that has to grow the least. `sets`: { lift: [kg, reps] }.
 */
export function toBeat(sets, best, part, rival) {
  const mine = pointsIn(best, part);
  const lifts = mine ? mine.from.map((x) => x.lift) : [];
  const tries = lifts.flatMap((lift) => {
    const [kg0, reps0] = sets[lift];
    const wins = (v) => whole(pointsIn({ ...best, [lift]: v }, part).points) > rival;
    if (own(lift) && !(kg0 > 0)) {
      for (let reps = reps0 + 1; reps <= MOST_OWN; reps += 1) if (wins(reps)) return [{ lift, kg: 0, reps, more: reps / reps0 }];
      return [];
    }
    const reps = Math.min(reps0, MOST_REPS);
    const step = EXERCISES[lift].step || 2.5;
    for (let kg = Math.floor(kg0 / step) * step + step; kg <= kg0 * 2 + step; kg += step) if (wins(worth(lift, [kg, reps]))) return [{ lift, kg, reps, more: kg / kg0 }];
    return [];
  });
  return tries.sort((a, b) => a.more - b.more)[0] || null;
}
