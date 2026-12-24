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

  // Calves
  'Calf raise': X('calves', 10, 15, 5, 60, 'machine'),
  'Seated calf raise': X('calves', 12, 20, 5, 60, 'machine'),
  'Single-leg calf raise': X('calves', 10, 20, 0, 60, 'bodyweight'),

  // Core
  'Cable crunch': X('core', 10, 15, 2.5, 60, 'cable'),
  'Hanging leg raise': X('core', 10, 15, 0, 60, 'bodyweight'),
  'Ab wheel rollout': X('core', 8, 15, 0, 60, 'bodyweight'),
  Crunch: X('core', 15, 25, 0, 45, 'bodyweight'),
  'Dead bug': X('core', 10, 16, 0, 45, 'bodyweight'),
  'Pallof press': X('core', 10, 15, 2.5, 60, 'cable'),
  Plank: X('core', 30, 60, 0, 60, 'bodyweight', { secs: true }),
  'Side plank': X('core', 20, 45, 0, 45, 'bodyweight', { secs: true }),
};

// Exercises that do the same job, so one can stand in for another when its machine is taken.
const MOVES = [
  ['Bench press', 'Dumbbell bench press', 'Machine chest press', 'Dips', 'Push-up'],
  ['Incline bench press', 'Incline dumbbell press', 'Smith machine incline press'],
  ['Chest fly', 'Pec deck', 'Dumbbell fly'],
  ['Barbell row', 'Dumbbell row', 'T-bar row', 'Chest-supported row', 'Machine row', 'Seated cable row', 'Inverted row'],
  ['Lat pulldown', 'Close-grip lat pulldown', 'Pull-up', 'Chin-up'],
  ['Overhead press', 'Dumbbell shoulder press', 'Machine shoulder press', 'Arnold press', 'Pike push-up'],
  ['Lateral raise', 'Cable lateral raise', 'Upright row'],
  ['Rear delt fly', 'Reverse pec deck', 'Face pull'],
  ['Biceps curl', 'Barbell curl', 'EZ-bar curl', 'Hammer curl', 'Incline dumbbell curl', 'Preacher curl', 'Cable curl'],
  ['Triceps pushdown', 'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Bench dip', 'Diamond push-up'],
  ['Squat', 'Front squat', 'Hack squat', 'Smith machine squat', 'Leg press', 'Goblet squat', 'Bodyweight squat'],
  ['Bulgarian split squat', 'Walking lunge', 'Step-up', 'Lunge'],
  ['Deadlift', 'Romanian deadlift', 'Dumbbell Romanian deadlift', 'Single-leg Romanian deadlift', 'Good morning', 'Back extension', 'Kettlebell swing'],
  ['Hip thrust', 'Glute bridge', 'Cable kickback', 'Hip abduction'],
  ['Leg curl', 'Seated leg curl', 'Nordic curl'],
  ['Calf raise', 'Seated calf raise', 'Single-leg calf raise'],
  ['Cable crunch', 'Hanging leg raise', 'Crunch'],
  ['Ab wheel rollout', 'Dead bug', 'Pallof press', 'Plank', 'Side plank'],
];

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
    ],
  },
  elbow: {
    label: 'Elbow',
    muscles: ['arms'],
    loads: [
      'Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Machine chest press', 'Smith machine incline press', 'Dips', 'Push-up',
      'Pull-up', 'Chin-up', 'Overhead press', 'Dumbbell shoulder press', 'Machine shoulder press', 'Arnold press', 'Upright row', 'Pike push-up',
      'Plank', 'Side plank', 'Ab wheel rollout',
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
    ],
  },
  knee: {
    label: 'Knee',
    muscles: ['quads'],
    loads: ['Deadlift', 'Leg curl', 'Seated leg curl', 'Nordic curl'],
  },
  wrist: {
    label: 'Wrist',
    muscles: [],
    loads: [
      'Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Smith machine incline press', 'Dips', 'Push-up',
      'Overhead press', 'Dumbbell shoulder press', 'Arnold press', 'Upright row', 'Pike push-up',
      'Biceps curl', 'Barbell curl', 'EZ-bar curl', 'Incline dumbbell curl', 'Preacher curl', 'Cable curl',
      'Skull crusher', 'Close-grip bench press', 'Bench dip', 'Diamond push-up', 'Front squat', 'Kettlebell swing', 'Ab wheel rollout',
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
  ['Bench press|Dumbbell bench press|Machine chest press|Dips|Push-up', 'midChest', 'triceps frontDelts'],
  ['Incline bench press|Incline dumbbell press|Smith machine incline press', 'upperChest', 'midChest frontDelts triceps'],
  ['Chest fly|Pec deck|Dumbbell fly', 'midChest', ''],
  ['Barbell row|T-bar row', 'upperBack lats', 'biceps rearDelts lowerBack'],
  ['Dumbbell row|Chest-supported row|Machine row|Seated cable row|Inverted row', 'upperBack lats', 'biceps rearDelts'],
  ['Lat pulldown|Close-grip lat pulldown|Pull-up|Chin-up', 'lats', 'biceps upperBack'],
  ['Straight-arm pulldown', 'lats', ''],
  ['Shrug', 'traps', 'forearms'],
  ['Overhead press|Dumbbell shoulder press|Machine shoulder press|Arnold press|Pike push-up', 'frontDelts', 'sideDelts triceps'],
  ['Lateral raise|Cable lateral raise', 'sideDelts', ''],
  ['Upright row', 'sideDelts', 'traps'],
  ['Rear delt fly|Reverse pec deck|Face pull', 'rearDelts', 'upperBack'],
  ['Biceps curl|Barbell curl|EZ-bar curl|Incline dumbbell curl|Preacher curl|Cable curl', 'biceps', 'forearms'],
  ['Hammer curl', 'biceps forearms', ''],
  ['Triceps pushdown|Overhead triceps extension|Skull crusher', 'triceps', ''],
  ['Close-grip bench press|Bench dip|Diamond push-up', 'triceps', 'midChest frontDelts'],
  ['Squat|Front squat|Hack squat|Smith machine squat|Leg press|Goblet squat|Bodyweight squat|Bulgarian split squat|Walking lunge|Step-up|Lunge', 'quads', 'glutes'],
  ['Leg extension', 'quads', ''],
  ['Deadlift', 'glutes hamstrings', 'lowerBack traps quads forearms'],
  ['Romanian deadlift|Dumbbell Romanian deadlift|Single-leg Romanian deadlift|Good morning', 'hamstrings glutes', 'lowerBack'],
  ['Hip thrust|Glute bridge|Kettlebell swing', 'glutes', 'hamstrings'],
  ['Cable kickback|Hip abduction', 'glutes', ''],
  ['Leg curl|Seated leg curl|Nordic curl', 'hamstrings', ''],
  ['Back extension', 'lowerBack', 'glutes hamstrings'],
  ['Calf raise|Seated calf raise|Single-leg calf raise', 'calves', ''],
  ['Cable crunch|Hanging leg raise|Ab wheel rollout|Crunch|Dead bug|Plank', 'abs', ''],
  ['Pallof press|Side plank', 'obliques', 'abs'],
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
  [/^(bent over |barbell |pendlay )row$/, 'Barbell row'],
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
  [/^(conventional |sumo )?deadlifts?$/, 'Deadlift'],
  [/^(rdl|romanian deadlifts?|stiff leg(ged)? deadlifts?)$/, 'Romanian deadlift'],
  [/^(db |dumbbell )(rdl|romanian deadlifts?)$/, 'Dumbbell Romanian deadlift'],
  [/^(barbell )?hip thrusts?$/, 'Hip thrust'],
  [/^(glute )?bridges?$/, 'Glute bridge'],
  [/^(lying |prone )?(leg|hamstring) curls?$/, 'Leg curl'],
  [/^seated (leg|hamstring) curls?$/, 'Seated leg curl'],
  [/^(standing )?calf raises?$|^calves$/, 'Calf raise'],
  [/^(rope )?cable crunch(es)?$/, 'Cable crunch'],
  [/^(hanging )?(leg|knee) raises?$/, 'Hanging leg raise'],
  [/^(ab )?(wheel )?rollouts?$/, 'Ab wheel rollout'],
  [/^planks?$/, 'Plank'],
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
