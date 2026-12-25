/**
 * The exercise library: each exercise's muscle (for the weekly sets), rep range, weight step in kg
 * (0: add reps, not weight), rest in seconds, equipment, and `secs` for holds timed in seconds.
 * Exercises you create yourself are saved in state.training.custom (see training.js).
 */

export const EQUIPMENT = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbells',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
};

// muscle, low reps, high reps, step (kg), rest (s), equipment, extra
const X = (muscle, low, high, step, rest, equip, extra) => ({ muscle, reps: [low, high], step, rest, equip, ...extra });

export const EXERCISES = {
  // Chest
  'Bench press': X('chest', 6, 10, 2.5, 180, 'barbell'),
  'Incline bench press': X('chest', 6, 10, 2.5, 180, 'barbell'),
  'Dumbbell bench press': X('chest', 8, 12, 2, 150, 'dumbbell'),
  'Incline dumbbell press': X('chest', 8, 12, 2, 150, 'dumbbell'),
  'Machine chest press': X('chest', 8, 12, 5, 120, 'machine'),
  'Smith machine incline press': X('chest', 8, 12, 2.5, 150, 'machine'),
  'Chest fly': X('chest', 10, 15, 2.5, 90, 'cable'),
  'Pec deck': X('chest', 10, 15, 5, 90, 'machine'),
  'Dumbbell fly': X('chest', 10, 15, 2, 90, 'dumbbell'),
  Dips: X('chest', 6, 12, 2.5, 120, 'bodyweight'),
  'Push-up': X('chest', 8, 20, 0, 90, 'bodyweight'),
  'Decline bench press': X('chest', 6, 10, 2.5, 180, 'barbell'),
  'Smith machine bench press': X('chest', 8, 12, 2.5, 150, 'machine'),
  'Dumbbell floor press': X('chest', 8, 12, 2, 120, 'dumbbell'),
  'Incline machine press': X('chest', 8, 12, 5, 120, 'machine'),
  'Incline dumbbell fly': X('chest', 10, 15, 2, 90, 'dumbbell'),
  'Low-to-high cable fly': X('chest', 10, 15, 2.5, 90, 'cable'),
  'Incline push-up': X('chest', 10, 25, 0, 75, 'bodyweight'),
  'Decline push-up': X('chest', 8, 20, 0, 90, 'bodyweight'),
  'Archer push-up': X('chest', 5, 12, 0, 120, 'bodyweight'),
  'Pseudo planche push-up': X('chest', 5, 12, 0, 120, 'bodyweight'),
  'One-arm push-up': X('chest', 3, 8, 0, 150, 'bodyweight'),
  'Straight-bar dip': X('chest', 5, 15, 0, 120, 'bodyweight'),
  'Ring dip': X('chest', 5, 12, 0, 150, 'bodyweight'),

  // Back
  'Barbell row': X('back', 6, 10, 2.5, 150, 'barbell'),
  'Dumbbell row': X('back', 8, 12, 2, 120, 'dumbbell'),
  'T-bar row': X('back', 8, 12, 2.5, 150, 'machine'),
  'Chest-supported row': X('back', 8, 12, 2, 120, 'machine'),
  'Machine row': X('back', 8, 12, 5, 120, 'machine'),
  'Seated cable row': X('back', 8, 12, 2.5, 120, 'cable'),
  'Lat pulldown': X('back', 8, 12, 2.5, 120, 'cable'),
  'Close-grip lat pulldown': X('back', 8, 12, 2.5, 120, 'cable'),
  'Straight-arm pulldown': X('back', 10, 15, 2.5, 90, 'cable'),
  'Pull-up': X('back', 5, 10, 2.5, 150, 'bodyweight'),
  'Chin-up': X('back', 5, 10, 2.5, 150, 'bodyweight'),
  'Inverted row': X('back', 8, 15, 0, 90, 'bodyweight'),
  Shrug: X('back', 10, 15, 2.5, 90, 'dumbbell'),
  'Pendlay row': X('back', 6, 10, 2.5, 150, 'barbell'),
  'Single-arm cable row': X('back', 10, 15, 2.5, 90, 'cable'),
  'Single-arm lat pulldown': X('back', 10, 15, 2.5, 90, 'cable'),
  'Neutral-grip pull-up': X('back', 5, 10, 2.5, 150, 'bodyweight'),
  'Dumbbell pullover': X('back', 10, 15, 2, 90, 'dumbbell'),
  'Barbell shrug': X('back', 10, 15, 2.5, 90, 'barbell'),
  'Rack pull': X('back', 5, 8, 5, 180, 'barbell'),
  'Machine back extension': X('back', 10, 15, 5, 90, 'machine'),
  Superman: X('back', 12, 20, 0, 45, 'bodyweight'),
  'Scapular pull-up': X('back', 8, 15, 0, 60, 'bodyweight'),
  'Negative pull-up': X('back', 3, 6, 0, 120, 'bodyweight'),
  'Band-assisted pull-up': X('back', 6, 12, 0, 120, 'bodyweight'),
  'Chest-to-bar pull-up': X('back', 3, 8, 0, 180, 'bodyweight'),
  'Archer pull-up': X('back', 3, 8, 0, 180, 'bodyweight'),
  'Muscle-up': X('back', 1, 5, 0, 180, 'bodyweight'),
  'Tuck front lever': X('back', 8, 20, 0, 120, 'bodyweight', { secs: true }),
  'Front lever': X('back', 5, 15, 0, 150, 'bodyweight', { secs: true }),
  'Tuck front lever row': X('back', 4, 10, 0, 150, 'bodyweight'),

  // Shoulders
  'Overhead press': X('shoulders', 6, 10, 2.5, 150, 'barbell'),
  'Dumbbell shoulder press': X('shoulders', 8, 12, 2, 120, 'dumbbell'),
  'Machine shoulder press': X('shoulders', 8, 12, 5, 120, 'machine'),
  'Arnold press': X('shoulders', 8, 12, 2, 120, 'dumbbell'),
  'Lateral raise': X('shoulders', 12, 20, 1, 60, 'dumbbell'),
  'Cable lateral raise': X('shoulders', 12, 20, 1.25, 60, 'cable'),
  'Rear delt fly': X('shoulders', 12, 20, 1, 60, 'dumbbell'),
  'Reverse pec deck': X('shoulders', 12, 20, 2.5, 60, 'machine'),
  'Face pull': X('shoulders', 12, 20, 2.5, 60, 'cable'),
  'Upright row': X('shoulders', 10, 15, 2.5, 90, 'cable'),
  'Pike push-up': X('shoulders', 6, 15, 0, 90, 'bodyweight'),
  'Push press': X('shoulders', 5, 8, 2.5, 150, 'barbell'),
  'Smith machine shoulder press': X('shoulders', 8, 12, 2.5, 120, 'machine'),
  'Front raise': X('shoulders', 12, 15, 1, 60, 'dumbbell'),
  'Machine lateral raise': X('shoulders', 12, 20, 2.5, 60, 'machine'),
  'Cable rear delt fly': X('shoulders', 12, 20, 1.25, 60, 'cable'),
  'Elevated pike push-up': X('shoulders', 5, 12, 0, 120, 'bodyweight'),
  'Wall handstand': X('shoulders', 20, 60, 0, 90, 'bodyweight', { secs: true }),
  'Handstand': X('shoulders', 10, 40, 0, 90, 'bodyweight', { secs: true }),
  'Handstand push-up': X('shoulders', 3, 10, 0, 150, 'bodyweight'),
  'Tuck planche': X('shoulders', 5, 20, 0, 120, 'bodyweight', { secs: true }),

  // Arms
  'Biceps curl': X('arms', 10, 15, 1, 75, 'dumbbell'),
  'Barbell curl': X('arms', 8, 12, 2.5, 90, 'barbell'),
  'EZ-bar curl': X('arms', 8, 12, 2.5, 90, 'barbell'),
  'Hammer curl': X('arms', 10, 15, 2, 75, 'dumbbell'),
  'Incline dumbbell curl': X('arms', 10, 15, 1, 75, 'dumbbell'),
  'Preacher curl': X('arms', 10, 15, 2.5, 75, 'machine'),
  'Cable curl': X('arms', 10, 15, 2.5, 75, 'cable'),
  'Triceps pushdown': X('arms', 10, 15, 2.5, 75, 'cable'),
  'Overhead triceps extension': X('arms', 10, 15, 2.5, 75, 'cable'),
  'Skull crusher': X('arms', 8, 12, 2.5, 90, 'barbell'),
  'Close-grip bench press': X('arms', 6, 10, 2.5, 150, 'barbell'),
  'Bench dip': X('arms', 8, 20, 0, 75, 'bodyweight'),
  'Diamond push-up': X('arms', 6, 20, 0, 75, 'bodyweight'),
  'Concentration curl': X('arms', 10, 15, 1, 60, 'dumbbell'),
  'Spider curl': X('arms', 10, 15, 1, 75, 'dumbbell'),
  'Dumbbell preacher curl': X('arms', 10, 15, 1, 75, 'dumbbell'),
  'Machine curl': X('arms', 10, 15, 2.5, 75, 'machine'),
  'Behind-the-back cable curl': X('arms', 10, 15, 1.25, 75, 'cable'),
  'Rope hammer curl': X('arms', 10, 15, 2.5, 75, 'cable'),
  'Reverse curl': X('arms', 10, 15, 2.5, 75, 'barbell'),
  'Wrist curl': X('arms', 12, 20, 1, 60, 'dumbbell'),
  'Reverse wrist curl': X('arms', 12, 20, 1, 60, 'dumbbell'),
  'Dead hang': X('arms', 20, 60, 0, 60, 'bodyweight', { secs: true }),
  'Dumbbell skull crusher': X('arms', 10, 15, 1, 75, 'dumbbell'),
  'Dumbbell triceps extension': X('arms', 10, 15, 2, 75, 'dumbbell'),
  'Triceps kickback': X('arms', 12, 20, 1, 60, 'dumbbell'),
  'Single-arm pushdown': X('arms', 10, 15, 1.25, 60, 'cable'),
  'Machine triceps extension': X('arms', 10, 15, 2.5, 75, 'machine'),
  'Machine dip': X('arms', 8, 12, 5, 120, 'machine'),
  'Ring curl': X('arms', 6, 12, 0, 90, 'bodyweight'),
  'Bodyweight triceps extension': X('arms', 8, 15, 0, 90, 'bodyweight'),

  // Quads
  Squat: X('quads', 5, 8, 2.5, 180, 'barbell'),
  'Front squat': X('quads', 6, 10, 2.5, 180, 'barbell'),
  'Hack squat': X('quads', 8, 12, 5, 150, 'machine'),
  'Smith machine squat': X('quads', 8, 12, 2.5, 150, 'machine'),
  'Leg press': X('quads', 10, 15, 5, 150, 'machine'),
  'Goblet squat': X('quads', 8, 15, 2, 120, 'dumbbell'),
  'Bulgarian split squat': X('quads', 8, 12, 2, 120, 'dumbbell'),
  'Walking lunge': X('quads', 8, 12, 2, 120, 'dumbbell'),
  'Step-up': X('quads', 8, 12, 2, 90, 'dumbbell'),
  'Leg extension': X('quads', 10, 15, 2.5, 90, 'machine'),
  'Bodyweight squat': X('quads', 15, 30, 0, 75, 'bodyweight'),
  Lunge: X('quads', 10, 20, 0, 75, 'bodyweight'),
  'Box squat': X('quads', 5, 8, 2.5, 180, 'barbell'),
  'Belt squat': X('quads', 8, 12, 5, 150, 'machine'),
  'Pendulum squat': X('quads', 8, 12, 5, 150, 'machine'),
  'Dumbbell squat': X('quads', 10, 15, 2, 120, 'dumbbell'),
  'Barbell lunge': X('quads', 8, 12, 2.5, 120, 'barbell'),
  'Reverse lunge': X('quads', 8, 12, 2, 120, 'dumbbell'),
  'Single-leg leg press': X('quads', 10, 15, 5, 120, 'machine'),
  'Sissy squat': X('quads', 8, 15, 0, 90, 'bodyweight'),
  'Wall sit': X('quads', 30, 60, 0, 60, 'bodyweight', { secs: true }),
  'Assisted pistol squat': X('quads', 5, 12, 0, 90, 'bodyweight'),
  'Pistol squat': X('quads', 3, 10, 0, 120, 'bodyweight'),
  'Jump squat': X('quads', 8, 15, 0, 90, 'bodyweight'),

  // Hamstrings & glutes
  Deadlift: X('hams', 3, 6, 5, 210, 'barbell'),
  'Romanian deadlift': X('hams', 6, 10, 2.5, 180, 'barbell'),
  'Dumbbell Romanian deadlift': X('hams', 8, 12, 2, 120, 'dumbbell'),
  'Single-leg Romanian deadlift': X('hams', 8, 12, 2, 90, 'dumbbell'),
  'Good morning': X('hams', 8, 12, 2.5, 120, 'barbell'),
  'Hip thrust': X('hams', 8, 12, 5, 120, 'barbell'),
  'Glute bridge': X('hams', 12, 25, 0, 75, 'bodyweight'),
  'Leg curl': X('hams', 10, 15, 2.5, 90, 'machine'),
  'Seated leg curl': X('hams', 10, 15, 2.5, 90, 'machine'),
  'Nordic curl': X('hams', 3, 8, 0, 120, 'bodyweight'),
  'Back extension': X('hams', 10, 15, 2.5, 90, 'bodyweight'),
  'Cable kickback': X('hams', 12, 20, 1.25, 60, 'cable'),
  'Hip abduction': X('hams', 12, 20, 5, 60, 'machine'),
  'Kettlebell swing': X('hams', 12, 20, 4, 90, 'kettlebell'),
  'Sumo deadlift': X('hams', 3, 6, 5, 210, 'barbell'),
  'Trap bar deadlift': X('hams', 5, 8, 5, 180, 'barbell'),
  'Stiff-leg deadlift': X('hams', 6, 10, 2.5, 180, 'barbell'),
  'Smith machine Romanian deadlift': X('hams', 8, 12, 2.5, 150, 'machine'),
  'Dumbbell hip thrust': X('hams', 10, 15, 2, 90, 'dumbbell'),
  'Machine hip thrust': X('hams', 8, 12, 5, 120, 'machine'),
  'Single-leg hip thrust': X('hams', 10, 20, 0, 75, 'bodyweight'),
  'Cable pull-through': X('hams', 10, 15, 2.5, 90, 'cable'),
  'Machine glute kickback': X('hams', 10, 15, 5, 60, 'machine'),
  'Standing leg curl': X('hams', 10, 15, 2.5, 75, 'machine'),
  'Glute-ham raise': X('hams', 5, 12, 0, 120, 'bodyweight'),

  // Calves
  'Calf raise': X('calves', 10, 15, 5, 60, 'machine'),
  'Seated calf raise': X('calves', 12, 20, 5, 60, 'machine'),
  'Single-leg calf raise': X('calves', 10, 20, 0, 60, 'bodyweight'),
  'Leg press calf raise': X('calves', 10, 15, 5, 60, 'machine'),
  'Smith machine calf raise': X('calves', 10, 15, 5, 60, 'machine'),
  'Dumbbell calf raise': X('calves', 12, 20, 2, 60, 'dumbbell'),

  // Core
  'Cable crunch': X('core', 10, 15, 2.5, 60, 'cable'),
  'Hanging leg raise': X('core', 10, 15, 0, 60, 'bodyweight'),
  'Ab wheel rollout': X('core', 8, 15, 0, 60, 'bodyweight'),
  Crunch: X('core', 15, 25, 0, 45, 'bodyweight'),
  'Dead bug': X('core', 10, 16, 0, 45, 'bodyweight'),
  'Pallof press': X('core', 10, 15, 2.5, 60, 'cable'),
  Plank: X('core', 30, 60, 0, 60, 'bodyweight', { secs: true }),
  'Side plank': X('core', 20, 45, 0, 45, 'bodyweight', { secs: true }),
  'Machine crunch': X('core', 10, 15, 5, 60, 'machine'),
  'Sit-up': X('core', 12, 25, 0, 45, 'bodyweight'),
  'Decline sit-up': X('core', 10, 20, 0, 60, 'bodyweight'),
  'Reverse crunch': X('core', 12, 20, 0, 45, 'bodyweight'),
  'Lying leg raise': X('core', 10, 20, 0, 45, 'bodyweight'),
  'Hanging knee raise': X('core', 10, 20, 0, 60, 'bodyweight'),
  'Hollow hold': X('core', 20, 45, 0, 45, 'bodyweight', { secs: true }),
  'Bicycle crunch': X('core', 16, 30, 0, 45, 'bodyweight'),
  'Russian twist': X('core', 16, 30, 0, 45, 'bodyweight'),
  'Cable woodchop': X('core', 10, 15, 2.5, 60, 'cable'),
  'Side bend': X('core', 12, 20, 2, 45, 'dumbbell'),
  'Tuck L-sit': X('core', 10, 30, 0, 60, 'bodyweight', { secs: true }),
  'L-sit': X('core', 8, 25, 0, 90, 'bodyweight', { secs: true }),
  'Toes-to-bar': X('core', 5, 12, 0, 90, 'bodyweight'),
  'Dragon flag': X('core', 3, 8, 0, 120, 'bodyweight'),
};

// Exercises that do the same job, so one can stand in for another when its machine is taken.
const MOVES = [
  ['Bench press', 'Dumbbell bench press', 'Machine chest press', 'Dips', 'Push-up', 'Decline bench press', 'Smith machine bench press', 'Dumbbell floor press', 'Incline push-up', 'Archer push-up', 'Pseudo planche push-up', 'One-arm push-up', 'Straight-bar dip', 'Ring dip'],
  ['Incline bench press', 'Incline dumbbell press', 'Smith machine incline press', 'Incline machine press', 'Decline push-up'],
  ['Chest fly', 'Pec deck', 'Dumbbell fly', 'Incline dumbbell fly', 'Low-to-high cable fly'],
  ['Barbell row', 'Dumbbell row', 'T-bar row', 'Chest-supported row', 'Machine row', 'Seated cable row', 'Inverted row', 'Pendlay row', 'Single-arm cable row', 'Tuck front lever row'],
  ['Lat pulldown', 'Close-grip lat pulldown', 'Pull-up', 'Chin-up', 'Neutral-grip pull-up', 'Single-arm lat pulldown', 'Scapular pull-up', 'Negative pull-up', 'Band-assisted pull-up', 'Chest-to-bar pull-up', 'Archer pull-up', 'Muscle-up'],
  ['Overhead press', 'Dumbbell shoulder press', 'Machine shoulder press', 'Arnold press', 'Pike push-up', 'Push press', 'Smith machine shoulder press', 'Elevated pike push-up', 'Handstand push-up'],
  ['Front raise', 'Lateral raise', 'Cable lateral raise', 'Upright row', 'Machine lateral raise'],
  ['Rear delt fly', 'Reverse pec deck', 'Face pull', 'Cable rear delt fly'],
  ['Biceps curl', 'Barbell curl', 'EZ-bar curl', 'Hammer curl', 'Incline dumbbell curl', 'Preacher curl', 'Cable curl', 'Concentration curl', 'Spider curl', 'Dumbbell preacher curl', 'Machine curl', 'Behind-the-back cable curl', 'Rope hammer curl', 'Reverse curl', 'Ring curl'],
  ['Triceps pushdown', 'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Bench dip', 'Diamond push-up', 'Dumbbell skull crusher', 'Dumbbell triceps extension', 'Triceps kickback', 'Single-arm pushdown', 'Machine triceps extension', 'Machine dip', 'Bodyweight triceps extension'],
  ['Squat', 'Front squat', 'Hack squat', 'Smith machine squat', 'Leg press', 'Goblet squat', 'Bodyweight squat', 'Box squat', 'Belt squat', 'Pendulum squat', 'Dumbbell squat', 'Single-leg leg press'],
  ['Bulgarian split squat', 'Walking lunge', 'Step-up', 'Lunge', 'Barbell lunge', 'Reverse lunge'],
  ['Deadlift', 'Romanian deadlift', 'Dumbbell Romanian deadlift', 'Single-leg Romanian deadlift', 'Good morning', 'Back extension', 'Kettlebell swing', 'Sumo deadlift', 'Trap bar deadlift', 'Stiff-leg deadlift', 'Smith machine Romanian deadlift', 'Rack pull', 'Machine back extension', 'Superman'],
  ['Hip thrust', 'Glute bridge', 'Cable kickback', 'Hip abduction', 'Dumbbell hip thrust', 'Machine hip thrust', 'Single-leg hip thrust', 'Cable pull-through', 'Machine glute kickback'],
  ['Leg curl', 'Seated leg curl', 'Nordic curl', 'Standing leg curl', 'Glute-ham raise'],
  ['Calf raise', 'Seated calf raise', 'Single-leg calf raise', 'Leg press calf raise', 'Smith machine calf raise', 'Dumbbell calf raise'],
  ['Cable crunch', 'Hanging leg raise', 'Crunch', 'Machine crunch', 'Sit-up', 'Decline sit-up', 'Reverse crunch', 'Lying leg raise', 'Hanging knee raise', 'Toes-to-bar', 'Dragon flag'],
  ['Straight-arm pulldown', 'Dumbbell pullover'],
  ['Tuck front lever', 'Front lever'],
  ['Wall handstand', 'Handstand', 'Tuck planche'],
  ['Shrug', 'Barbell shrug'],
  ['Wrist curl', 'Reverse wrist curl', 'Dead hang'],
  ['Leg extension', 'Sissy squat', 'Wall sit', 'Assisted pistol squat', 'Pistol squat', 'Jump squat'],
  ['Bicycle crunch', 'Russian twist', 'Cable woodchop', 'Side bend'],
  ['Ab wheel rollout', 'Dead bug', 'Pallof press', 'Plank', 'Side plank', 'Hollow hold', 'Tuck L-sit', 'L-sit'],
];

// With your own weight you get stronger by changing to a harder version, not by adding kilos: from the first one up.
const LADDERS = [
  ['Incline push-up', 'Push-up', 'Archer push-up', 'One-arm push-up'],
  ['Decline push-up', 'Pseudo planche push-up'],
  ['Bench dip', 'Dips', 'Straight-bar dip', 'Ring dip'],
  ['Scapular pull-up', 'Negative pull-up', 'Pull-up', 'Chest-to-bar pull-up', 'Muscle-up'],
  ['Band-assisted pull-up', 'Chin-up', 'Pull-up'],
  ['Neutral-grip pull-up', 'Archer pull-up'],
  ['Inverted row', 'Tuck front lever row'],
  ['Tuck front lever', 'Front lever'],
  ['Pike push-up', 'Elevated pike push-up', 'Handstand push-up'],
  ['Wall handstand', 'Handstand'],
  ['Bodyweight squat', 'Lunge', 'Assisted pistol squat', 'Pistol squat'],
  ['Glute bridge', 'Single-leg hip thrust'],
  ['Hanging knee raise', 'Hanging leg raise', 'Toes-to-bar'],
  ['Crunch', 'Lying leg raise', 'Dragon flag'],
  ['Plank', 'Hollow hold', 'Tuck L-sit', 'L-sit'],
];

/** The next version up of a move with your own weight, or null. */
export function harderThan(name) {
  const ladder = LADDERS.find((l) => l.includes(name) && l[l.length - 1] !== name);
  return ladder ? ladder[ladder.indexOf(name) + 1] : null;
}

/** Do two exercises train the same movement? */
export const sameMove = (a, b) => MOVES.some((m) => m.includes(a) && m.includes(b));

/**
 * Where it can hurt, and what loads that joint most: what sits out while it does (see training.js). It is about
 * load, not about injuries. `muscles`: your own exercises for these count too, there is only their muscle to go by.
 */
export const JOINTS = {
  shoulder: {
    label: 'Shoulder',
    muscles: ['chest', 'shoulders'],
    loads: [
      'Pull-up', 'Chin-up', 'Lat pulldown', 'Close-grip lat pulldown', 'Straight-arm pulldown',
      'Incline dumbbell curl', 'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Bench dip', 'Diamond push-up',
      'Squat', 'Front squat', 'Smith machine squat', 'Good morning', 'Kettlebell swing',
      'Hanging leg raise', 'Ab wheel rollout', 'Plank', 'Side plank',
      'Neutral-grip pull-up', 'Single-arm lat pulldown', 'Dumbbell pullover', 'Dead hang', 'Behind-the-back cable curl', 'Dumbbell skull crusher', 'Dumbbell triceps extension', 'Machine dip', 'Box squat', 'Barbell lunge', 'Hanging knee raise',
      'Scapular pull-up', 'Negative pull-up', 'Band-assisted pull-up', 'Chest-to-bar pull-up', 'Archer pull-up', 'Muscle-up', 'Tuck front lever', 'Front lever', 'Tuck front lever row', 'Ring curl', 'Bodyweight triceps extension', 'L-sit', 'Tuck L-sit', 'Toes-to-bar', 'Dragon flag',
    ],
  },
  elbow: {
    label: 'Elbow',
    muscles: ['arms'],
    loads: [
      'Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Machine chest press', 'Smith machine incline press', 'Dips', 'Push-up',
      'Pull-up', 'Chin-up', 'Overhead press', 'Dumbbell shoulder press', 'Machine shoulder press', 'Arnold press', 'Upright row', 'Pike push-up',
      'Plank', 'Side plank', 'Ab wheel rollout',
      'Decline bench press', 'Smith machine bench press', 'Dumbbell floor press', 'Incline machine press', 'Incline push-up', 'Decline push-up', 'Neutral-grip pull-up', 'Push press', 'Smith machine shoulder press',
      'Scapular pull-up', 'Negative pull-up', 'Band-assisted pull-up', 'Chest-to-bar pull-up', 'Archer pull-up', 'Muscle-up', 'Tuck front lever', 'Front lever', 'Tuck front lever row', 'Archer push-up', 'Pseudo planche push-up', 'One-arm push-up', 'Straight-bar dip', 'Ring dip', 'Elevated pike push-up', 'Wall handstand', 'Handstand', 'Handstand push-up', 'Tuck planche', 'L-sit', 'Tuck L-sit',
    ],
  },
  back: {
    label: 'Lower back',
    muscles: [],
    loads: [
      'Barbell row', 'T-bar row', 'Seated cable row', 'Overhead press',
      'Squat', 'Front squat', 'Smith machine squat', 'Goblet squat',
      'Deadlift', 'Romanian deadlift', 'Dumbbell Romanian deadlift', 'Single-leg Romanian deadlift', 'Good morning', 'Back extension', 'Kettlebell swing',
      'Calf raise', 'Cable crunch', 'Hanging leg raise', 'Crunch', 'Ab wheel rollout',
      'Pendlay row', 'Rack pull', 'Barbell shrug', 'Machine back extension', 'Superman', 'Push press', 'Box squat', 'Dumbbell squat', 'Barbell lunge', 'Sumo deadlift', 'Trap bar deadlift', 'Stiff-leg deadlift', 'Smith machine Romanian deadlift', 'Cable pull-through', 'Smith machine calf raise', 'Machine crunch', 'Sit-up', 'Decline sit-up', 'Reverse crunch', 'Lying leg raise', 'Hanging knee raise', 'Hollow hold', 'Bicycle crunch', 'Russian twist', 'Cable woodchop', 'Side bend',
      'Front lever', 'Tuck front lever', 'Tuck front lever row', 'Toes-to-bar', 'Dragon flag', 'Handstand', 'Handstand push-up',
    ],
  },
  knee: {
    label: 'Knee',
    muscles: ['quads'],
    loads: ['Deadlift', 'Leg curl', 'Seated leg curl', 'Nordic curl', 'Sumo deadlift', 'Trap bar deadlift', 'Standing leg curl', 'Glute-ham raise'],
  },
  wrist: {
    label: 'Wrist',
    muscles: [],
    loads: [
      'Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Smith machine incline press', 'Dips', 'Push-up',
      'Overhead press', 'Dumbbell shoulder press', 'Arnold press', 'Upright row', 'Pike push-up',
      'Biceps curl', 'Barbell curl', 'EZ-bar curl', 'Incline dumbbell curl', 'Preacher curl', 'Cable curl',
      'Skull crusher', 'Close-grip bench press', 'Bench dip', 'Diamond push-up', 'Front squat', 'Kettlebell swing', 'Ab wheel rollout',
      'Decline bench press', 'Smith machine bench press', 'Dumbbell floor press', 'Incline push-up', 'Decline push-up', 'Push press', 'Smith machine shoulder press', 'Concentration curl', 'Spider curl', 'Dumbbell preacher curl', 'Machine curl', 'Behind-the-back cable curl', 'Reverse curl', 'Wrist curl', 'Reverse wrist curl', 'Dead hang', 'Dumbbell skull crusher', 'Barbell lunge',
      'Archer push-up', 'Pseudo planche push-up', 'One-arm push-up', 'Straight-bar dip', 'Ring dip', 'Muscle-up', 'Elevated pike push-up', 'Wall handstand', 'Handstand', 'Handstand push-up', 'Tuck planche', 'Bodyweight triceps extension', 'L-sit', 'Tuck L-sit',
    ],
  },
};

/** Does an exercise for this muscle load a joint? */
export const loadsJoint = (joint, name, muscle) => !!JOINTS[joint] && (JOINTS[joint].loads.includes(name) || JOINTS[joint].muscles.includes(EXERCISES[name]?.muscle ?? muscle));

/** Muscle groups for the weekly sets, in the order the app shows them. */
export const MUSCLES = {
  chest: { label: 'Chest', target: 10 },
  back: { label: 'Back', target: 10 },
  shoulders: { label: 'Shoulders', target: 10 },
  arms: { label: 'Arms', target: 10 },
  quads: { label: 'Quads', target: 10 },
  hams: { label: 'Hamstrings & glutes', target: 10 },
  calves: { label: 'Calves', target: 6 },
  core: { label: 'Core', target: 6 },
};

/** The same muscles in full, for the Complex view. `group` is where each belongs above. The aims are our own judgement. */
export const PARTS = {
  upperChest: { label: 'Upper chest', group: 'chest', target: 6 },
  midChest: { label: 'Mid & lower chest', group: 'chest', target: 8 },
  lats: { label: 'Lats', group: 'back', target: 10 },
  upperBack: { label: 'Upper back', group: 'back', target: 8 },
  traps: { label: 'Traps', group: 'back', target: 4 },
  lowerBack: { label: 'Lower back', group: 'back', target: 4 },
  frontDelts: { label: 'Front delts', group: 'shoulders', target: 6 },
  sideDelts: { label: 'Side delts', group: 'shoulders', target: 8 },
  rearDelts: { label: 'Rear delts', group: 'shoulders', target: 6 },
  biceps: { label: 'Biceps', group: 'arms', target: 8 },
  triceps: { label: 'Triceps', group: 'arms', target: 8 },
  forearms: { label: 'Forearms', group: 'arms', target: 4 },
  quads: { label: 'Quads', group: 'quads', target: 10 },
  hamstrings: { label: 'Hamstrings', group: 'hams', target: 8 },
  glutes: { label: 'Glutes', group: 'hams', target: 8 },
  calves: { label: 'Calves', group: 'calves', target: 6 },
  abs: { label: 'Abs', group: 'core', target: 6 },
  obliques: { label: 'Obliques', group: 'core', target: 4 },
};

// [exercises, the muscles they are for, the ones that help]. The first muscle names the exercise.
const WORKS = [
  ['Bench press|Dumbbell bench press|Machine chest press|Dips|Push-up|Decline bench press|Smith machine bench press|Dumbbell floor press|Incline push-up', 'midChest', 'triceps frontDelts'],
  ['Incline bench press|Incline dumbbell press|Smith machine incline press|Incline machine press|Decline push-up', 'upperChest', 'midChest frontDelts triceps'],
  ['Chest fly|Pec deck|Dumbbell fly', 'midChest', ''],
  ['Barbell row|T-bar row|Pendlay row', 'upperBack lats', 'biceps rearDelts lowerBack'],
  ['Dumbbell row|Chest-supported row|Machine row|Seated cable row|Inverted row|Single-arm cable row', 'upperBack lats', 'biceps rearDelts'],
  ['Lat pulldown|Close-grip lat pulldown|Pull-up|Chin-up|Neutral-grip pull-up|Single-arm lat pulldown', 'lats', 'biceps upperBack'],
  ['Straight-arm pulldown|Dumbbell pullover', 'lats', ''],
  ['Shrug|Barbell shrug', 'traps', 'forearms'],
  ['Overhead press|Dumbbell shoulder press|Machine shoulder press|Arnold press|Pike push-up|Push press|Smith machine shoulder press', 'frontDelts', 'sideDelts triceps'],
  ['Lateral raise|Cable lateral raise|Machine lateral raise', 'sideDelts', ''],
  ['Upright row', 'sideDelts', 'traps'],
  ['Rear delt fly|Reverse pec deck|Face pull|Cable rear delt fly', 'rearDelts', 'upperBack'],
  ['Biceps curl|Barbell curl|EZ-bar curl|Incline dumbbell curl|Preacher curl|Cable curl|Concentration curl|Spider curl|Dumbbell preacher curl|Machine curl|Behind-the-back cable curl', 'biceps', 'forearms'],
  ['Hammer curl|Rope hammer curl', 'biceps forearms', ''],
  ['Triceps pushdown|Overhead triceps extension|Skull crusher|Dumbbell skull crusher|Dumbbell triceps extension|Triceps kickback|Single-arm pushdown|Machine triceps extension', 'triceps', ''],
  ['Close-grip bench press|Bench dip|Diamond push-up|Machine dip', 'triceps', 'midChest frontDelts'],
  ['Squat|Front squat|Hack squat|Smith machine squat|Leg press|Goblet squat|Bodyweight squat|Bulgarian split squat|Walking lunge|Step-up|Lunge|Box squat|Belt squat|Pendulum squat|Dumbbell squat|Barbell lunge|Reverse lunge|Single-leg leg press', 'quads', 'glutes'],
  ['Leg extension|Sissy squat|Wall sit', 'quads', ''],
  ['Deadlift|Sumo deadlift|Trap bar deadlift', 'glutes hamstrings', 'lowerBack traps quads forearms'],
  ['Romanian deadlift|Dumbbell Romanian deadlift|Single-leg Romanian deadlift|Good morning|Stiff-leg deadlift|Smith machine Romanian deadlift', 'hamstrings glutes', 'lowerBack'],
  ['Hip thrust|Glute bridge|Kettlebell swing|Dumbbell hip thrust|Machine hip thrust|Single-leg hip thrust|Cable pull-through', 'glutes', 'hamstrings'],
  ['Cable kickback|Hip abduction|Machine glute kickback', 'glutes', ''],
  ['Leg curl|Seated leg curl|Nordic curl|Standing leg curl|Glute-ham raise', 'hamstrings', ''],
  ['Back extension|Machine back extension|Superman', 'lowerBack', 'glutes hamstrings'],
  ['Calf raise|Seated calf raise|Single-leg calf raise|Leg press calf raise|Smith machine calf raise|Dumbbell calf raise', 'calves', ''],
  ['Cable crunch|Hanging leg raise|Ab wheel rollout|Crunch|Dead bug|Plank|Machine crunch|Sit-up|Decline sit-up|Reverse crunch|Lying leg raise|Hanging knee raise|Hollow hold', 'abs', ''],
  ['Incline dumbbell fly|Low-to-high cable fly', 'upperChest', 'midChest'],
  ['Front raise', 'frontDelts', 'sideDelts'],
  ['Reverse curl', 'forearms biceps', ''],
  ['Wrist curl|Reverse wrist curl|Dead hang', 'forearms', ''],
  ['Rack pull', 'lowerBack traps', 'upperBack glutes hamstrings forearms'],
  ['Bicycle crunch|Russian twist', 'obliques abs', ''],
  ['Archer push-up|Pseudo planche push-up|One-arm push-up|Straight-bar dip|Ring dip', 'midChest', 'triceps frontDelts'],
  ['Negative pull-up|Band-assisted pull-up|Chest-to-bar pull-up|Archer pull-up', 'lats', 'biceps upperBack'],
  ['Scapular pull-up', 'upperBack', 'lats traps'],
  ['Muscle-up', 'lats', 'midChest triceps upperBack biceps'],
  ['Tuck front lever|Front lever|Tuck front lever row', 'lats upperBack', 'abs'],
  ['Elevated pike push-up|Handstand push-up', 'frontDelts', 'triceps sideDelts'],
  ['Wall handstand|Handstand|Tuck planche', 'frontDelts', 'traps abs'],
  ['Ring curl', 'biceps', 'forearms'],
  ['Bodyweight triceps extension', 'triceps', ''],
  ['Assisted pistol squat|Pistol squat|Jump squat', 'quads', 'glutes'],
  ['Tuck L-sit|L-sit|Toes-to-bar|Dragon flag', 'abs', ''],
  ['Pallof press|Side plank|Cable woodchop|Side bend', 'obliques', 'abs'],
];
const partList = (s) => s.split(' ').filter(Boolean);
const WORKED = new Map(WORKS.flatMap(([names, main, help]) => names.split('|').map((n) => [n, { main: partList(main), help: partList(help) }])));

// Your own exercises: their muscle group is known, and their name can say more.
const PART_WORDS = [
  [/tricep|skull|push ?down|kickback|extension/, 'triceps'],
  [/forearm|wrist|grip/, 'forearms'],
  [/bicep|curl/, 'biceps'],
  [/rear|reverse|face/, 'rearDelts'],
  [/lateral|side/, 'sideDelts'],
  [/front|press/, 'frontDelts'],
  [/incline|upper/, 'upperChest'],
  [/shrug|trap/, 'traps'],
  [/lower back|hyper/, 'lowerBack'],
  [/row/, 'upperBack'],
  [/hip|glute|bridge|kickback|abduct/, 'glutes'],
  [/oblique|twist|side/, 'obliques'],
];
const USUAL = { chest: 'midChest', back: 'lats', shoulders: 'sideDelts', arms: 'biceps', quads: 'quads', hams: 'hamstrings', calves: 'calves', core: 'abs' };

/** What an exercise trains in full: { main, help }, keys of PARTS. `muscle` is its group, which counts if you changed it. */
export function partsOf(name, muscle) {
  const known = WORKED.get(name);
  if (known && (!muscle || muscle === EXERCISES[name].muscle)) return known;
  const k = exKey(name);
  const said = PART_WORDS.find(([re, part]) => PARTS[part].group === muscle && re.test(k))?.[1] ?? USUAL[muscle];
  return { main: said ? [said] : [], help: [] };
}

/** The name of what an exercise is for: "Biceps", not "Arms". */
export const muscleLabel = (name, muscle) => PARTS[partsOf(name, muscle).main[0]]?.label ?? MUSCLES[muscle]?.label ?? 'Other';

/** Barbell lifts: their warm-ups never go under the empty bar. */
export const BARBELL = new Set(Object.keys(EXERCISES).filter((n) => EXERCISES[n].equip === 'barbell'));

/** Lower case, no accents or punctuation: for matching names. */
export const exKey = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Names people (and AIs) use for the same exercises.
const ALIASES = [
  [/^(flat )?(barbell )?bench( press)?$/, 'Bench press'],
  [/^incline (barbell )?bench( press)?$/, 'Incline bench press'],
  [/^(flat )?(db|dumbbell) (bench )?press$/, 'Dumbbell bench press'],
  [/^incline (db|dumbbell)( bench)? press$/, 'Incline dumbbell press'],
  [/^(cable )?(chest )?(fly|flye|flyes|flies|crossovers?|cable crossovers?)$/, 'Chest fly'],
  [/^(pec deck|machine fly|pec fly)$/, 'Pec deck'],
  [/^(parallel bar )?dips?$|^chest dips?$/, 'Dips'],
  [/^push ?ups?$|^press ?ups?$/, 'Push-up'],
  [/^(bent over |barbell )rows?$/, 'Barbell row'],
  [/^(one arm |single arm )?(db|dumbbell) rows?$/, 'Dumbbell row'],
  [/^(lat )?pull ?downs?$/, 'Lat pulldown'],
  [/^(seated )?(cable )?rows?$/, 'Seated cable row'],
  [/^pull ?ups?$/, 'Pull-up'],
  [/^chin ?ups?$/, 'Chin-up'],
  [/^(ohp|military press|(standing )?(barbell )?overhead press|shoulder press)$/, 'Overhead press'],
  [/^(seated )?(db|dumbbell) (shoulder |overhead )press$/, 'Dumbbell shoulder press'],
  [/^(db |dumbbell |side |lateral )?(lateral|side) raises?$/, 'Lateral raise'],
  [/^(rear delt|reverse) (fly|flye|raise)s?$/, 'Rear delt fly'],
  [/^face ?pulls?$/, 'Face pull'],
  [/^(db |dumbbell )?(biceps? )?curls?$/, 'Biceps curl'],
  [/^(barbell )curls?$/, 'Barbell curl'],
  [/^hammer curls?$/, 'Hammer curl'],
  [/^(triceps? )?(rope |cable )?push ?downs?$/, 'Triceps pushdown'],
  [/^(overhead |french )(triceps )?extensions?$/, 'Overhead triceps extension'],
  [/^(skull ?crushers?|lying triceps extensions?)$/, 'Skull crusher'],
  [/^(barbell |bb )?(back |high bar |low bar )?squats?$/, 'Squat'],
  [/^leg press(es)?$/, 'Leg press'],
  [/^(split squats?|bulgarians?|rear foot elevated split squats?)$/, 'Bulgarian split squat'],
  [/^(walking )?lunges?$/, 'Walking lunge'],
  [/^leg extensions?$/, 'Leg extension'],
  [/^(conventional )?deadlifts?$/, 'Deadlift'],
  [/^(barbell )?(rdl|romanian deadlifts?)$/, 'Romanian deadlift'],
  [/^(db |dumbbell )(rdl|romanian deadlifts?)$/, 'Dumbbell Romanian deadlift'],
  [/^(barbell )?hip thrusts?$/, 'Hip thrust'],
  [/^(glute )?bridges?$/, 'Glute bridge'],
  [/^(lying |prone )?(leg|hamstring) curls?$/, 'Leg curl'],
  [/^seated (leg|hamstring) curls?$/, 'Seated leg curl'],
  [/^(standing )?calf raises?$|^calves$/, 'Calf raise'],
  [/^(rope )?cable crunch(es)?$/, 'Cable crunch'],
  [/^(hanging )?leg raises?$/, 'Hanging leg raise'],
  [/^(hanging )?knee raises?$/, 'Hanging knee raise'],
  [/^(ab )?(wheel )?rollouts?$/, 'Ab wheel rollout'],
  [/^planks?$/, 'Plank'],
  [/^(sldl|(straight|stiff) leg(ged)? deadlifts?)$/, 'Stiff-leg deadlift'],
  [/^(hex|trap) ?bar deadlifts?$/, 'Trap bar deadlift'],
  [/^bayesian( cable)? curls?$|^behind (the )?back cable curls?$/, 'Behind-the-back cable curl'],
  [/^(glute ham raises?|ghr)$/, 'Glute-ham raise'],
  [/^(cable )?wood ?chop(s|pers?)?$/, 'Cable woodchop'],
  [/^(db |dumbbell |triceps? )kick ?backs?$/, 'Triceps kickback'],
  [/^(ab |abdominal )crunch machine$|^ab machine$/, 'Machine crunch'],
  [/^(standing )?(db |dumbbell )?front raises?$/, 'Front raise'],
  [/^(db |dumbbell )?pull ?overs?$/, 'Dumbbell pullover'],
];

const BY_KEY = new Map(Object.keys(EXERCISES).map((n) => [exKey(n), n]));

/** The library's name for an exercise someone typed (or an AI wrote), or null. */
export function libraryName(raw) {
  const k = exKey(raw);
  if (!k) return null;
  if (BY_KEY.has(k)) return BY_KEY.get(k);
  const alias = ALIASES.find(([re]) => re.test(k));
  if (alias) return alias[1];
  // Plural or singular of a library name.
  const alt = k.endsWith('es') ? k.slice(0, -2) : k.endsWith('s') ? k.slice(0, -1) : `${k}s`;
  return BY_KEY.get(alt) || BY_KEY.get(k.replace(/s$/, '')) || null;
}

/** A muscle group from a word like "glutes", "triceps" or "abs", or null. */
export function muscleOf(raw) {
  const k = exKey(raw);
  if (!k) return null;
  if (MUSCLES[k]) return k;
  if (/chest|pec/.test(k)) return 'chest';
  if (/back|lat|trap|rhomb/.test(k)) return 'back';
  if (/shoulder|delt/.test(k)) return 'shoulders';
  if (/arm|bicep|tricep|forearm/.test(k)) return 'arms';
  if (/quad|thigh/.test(k)) return 'quads';
  if (/ham|glute|butt|posterior/.test(k)) return 'hams';
  if (/calf|calves/.test(k)) return 'calves';
  if (/core|abs|ab|oblique|stomach/.test(k)) return 'core';
  return null;
}

/** A guess at the muscle of an exercise from its name (for ones you create). */
export function guessMuscle(name) {
  const k = exKey(name);
  const rules = [
    [/bench|chest|pec|fly|push ?up|dip/, 'chest'],
    [/curl(?!.*leg)|tricep|skull|pushdown|kickback(?!.*glute)/, 'arms'],
    [/row|pull|chin|lat |shrug/, 'back'],
    [/shoulder|lateral|delt|overhead|military|raise(?!.*(calf|leg|knee))/, 'shoulders'],
    [/squat|lunge|leg press|leg extension|step/, 'quads'],
    [/deadlift|rdl|hip|glute|hamstring|leg curl|nordic|good morning|swing/, 'hams'],
    [/calf|calves/, 'calves'],
    [/crunch|plank|ab |abs|core|sit ?up|leg raise|knee raise|twist|rollout/, 'core'],
  ];
  return (rules.find(([re]) => re.test(` ${k} `)) || [null, 'other'])[1];
}
