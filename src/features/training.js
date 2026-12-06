/**
 * Training: a split (upper/lower 4 days a week by default; full body or push/pull/legs from your
 * own plan), 10–20 hard sets per muscle a week, 1–3 reps in reserve, and progressive overload
 * (beat last time).
 *
 * Saved as state.training = { sessions: { 'YYYY-MM-DD': session }, split?, daysPerWeek? }, one
 * session per day: session = { template, finished, exercises: [{ name, sets: [{ kg, reps }] }] }.
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';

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
export const WEEKLY_MAX = 20;

// muscle, rep range, weight step in kg, rest in seconds
const E = (muscle, low, high, step, rest) => ({ muscle, reps: [low, high], step, rest });
export const EXERCISES = {
  'Bench press': E('chest', 6, 10, 2.5, 180),
  'Incline dumbbell press': E('chest', 8, 12, 2, 150),
  'Chest fly': E('chest', 10, 15, 2.5, 90),
  'Barbell row': E('back', 6, 10, 2.5, 150),
  'Lat pulldown': E('back', 8, 12, 2.5, 120),
  'Pull-up': E('back', 6, 10, 2.5, 150),
  'Seated cable row': E('back', 8, 12, 2.5, 120),
  'Overhead press': E('shoulders', 6, 10, 2.5, 150),
  'Dumbbell shoulder press': E('shoulders', 8, 12, 2, 120),
  'Lateral raise': E('shoulders', 12, 20, 1, 60),
  'Biceps curl': E('arms', 10, 15, 1, 75),
  'Hammer curl': E('arms', 10, 15, 2, 75),
  'Triceps pushdown': E('arms', 10, 15, 2.5, 75),
  'Overhead triceps extension': E('arms', 10, 15, 2.5, 75),
  Squat: E('quads', 6, 10, 2.5, 180),
  'Leg press': E('quads', 10, 15, 5, 150),
  'Bulgarian split squat': E('quads', 8, 12, 2, 120),
  'Leg extension': E('quads', 10, 15, 2.5, 90),
  'Romanian deadlift': E('hams', 6, 10, 2.5, 180),
  'Hip thrust': E('hams', 8, 12, 5, 120),
  'Leg curl': E('hams', 10, 15, 2.5, 90),
  'Calf raise': E('calves', 10, 15, 5, 60),
  'Cable crunch': E('core', 10, 15, 2.5, 60),
  'Hanging leg raise': E('core', 10, 15, 0, 60),
};

const OTHER = E('other', 8, 12, 2.5, 120);
export const exerciseInfo = (name) => EXERCISES[name] || OTHER;

// [exercise, planned sets]
export const TEMPLATES = [
  {
    key: 'upperA',
    name: 'Upper A',
    exercises: [['Bench press', 4], ['Barbell row', 4], ['Overhead press', 3], ['Lat pulldown', 3], ['Lateral raise', 3], ['Biceps curl', 3], ['Triceps pushdown', 3]],
  },
  {
    key: 'lowerA',
    name: 'Lower A',
    exercises: [['Squat', 4], ['Romanian deadlift', 4], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Cable crunch', 3]],
  },
  {
    key: 'upperB',
    name: 'Upper B',
    exercises: [['Incline dumbbell press', 3], ['Pull-up', 3], ['Seated cable row', 3], ['Dumbbell shoulder press', 3], ['Chest fly', 3], ['Lateral raise', 3], ['Hammer curl', 3], ['Overhead triceps extension', 3]],
  },
  {
    key: 'lowerB',
    name: 'Lower B',
    exercises: [['Leg press', 3], ['Hip thrust', 3], ['Bulgarian split squat', 3], ['Leg extension', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]],
  },
  {
    key: 'fullA',
    name: 'Full body A',
    exercises: [['Squat', 3], ['Bench press', 3], ['Barbell row', 3], ['Leg curl', 3], ['Lateral raise', 3], ['Triceps pushdown', 2], ['Cable crunch', 2]],
  },
  {
    key: 'fullB',
    name: 'Full body B',
    exercises: [['Romanian deadlift', 3], ['Overhead press', 3], ['Lat pulldown', 3], ['Leg press', 3], ['Chest fly', 2], ['Biceps curl', 3], ['Calf raise', 3]],
  },
  {
    key: 'fullC',
    name: 'Full body C',
    exercises: [['Bulgarian split squat', 3], ['Incline dumbbell press', 3], ['Seated cable row', 3], ['Hip thrust', 3], ['Lateral raise', 3], ['Hammer curl', 2], ['Hanging leg raise', 2]],
  },
  {
    key: 'push',
    name: 'Push',
    exercises: [['Bench press', 4], ['Overhead press', 3], ['Incline dumbbell press', 3], ['Lateral raise', 3], ['Triceps pushdown', 3], ['Overhead triceps extension', 3]],
  },
  {
    key: 'pull',
    name: 'Pull',
    exercises: [['Barbell row', 4], ['Pull-up', 3], ['Lat pulldown', 3], ['Seated cable row', 3], ['Biceps curl', 3], ['Hammer curl', 3]],
  },
  {
    key: 'legs',
    name: 'Legs',
    exercises: [['Squat', 4], ['Romanian deadlift', 3], ['Leg press', 3], ['Leg curl', 3], ['Calf raise', 4], ['Hanging leg raise', 3]],
  },
];
export const templateFor = (key) => TEMPLATES.find((t) => t.key === key);

/** The splits a plan can use: their workouts in rotation order, and sessions a week by default. */
export const TRAINING_SPLITS = {
  'upper-lower': { label: 'Upper/lower', templates: ['upperA', 'lowerA', 'upperB', 'lowerB'], days: 4 },
  'full-body': { label: 'Full body', templates: ['fullA', 'fullB', 'fullC'], days: 3 },
  ppl: { label: 'Push/pull/legs', templates: ['push', 'pull', 'legs'], days: 6 },
};
const DEFAULT_SPLIT = 'upper-lower';

/** Your split's key (upper/lower unless your plan says otherwise). */
export const splitOf = (training) => (TRAINING_SPLITS[training?.split] ? training.split : DEFAULT_SPLIT);

/** The workouts of your split, in rotation order. */
export const splitTemplates = (training) => TRAINING_SPLITS[splitOf(training)].templates.map(templateFor);

/** Sessions a week your plan asks for. */
export function sessionsPerWeek(training) {
  const n = training?.daysPerWeek;
  return typeof n === 'number' && n >= 0 && n <= 7 ? n : TRAINING_SPLITS[splitOf(training)].days;
}

export const EMPTY_TRAINING = { sessions: {} };

/** A new session for a template, every exercise with no sets yet. */
export function makeSession(templateKey) {
  const t = templateFor(templateKey);
  return {
    template: templateKey,
    finished: false,
    exercises: (t ? t.exercises : []).map(([name, planned]) => ({ name, planned, sets: [] })),
  };
}

const sessionDays = (training) => Object.keys(training?.sessions || {}).sort();
const hasSets = (session) => session.exercises.some((e) => e.sets.length > 0);

/** The next workout of your split after your last session before `day` (the first one after a change of split). */
export function nextTemplate(training, day = dayKey()) {
  const keys = TRAINING_SPLITS[splitOf(training)].templates;
  const last = sessionDays(training)
    .filter((d) => d < day && hasSets(training.sessions[d]))
    .pop();
  const i = last ? keys.indexOf(training.sessions[last].template) : -1;
  return keys[(i + 1) % keys.length];
}

/** Your sets for an exercise the last time you did it before `day`. */
export function lastTime(training, name, day = dayKey()) {
  const days = sessionDays(training).filter((d) => d < day).reverse();
  for (const d of days) {
    const ex = training.sessions[d].exercises.find((e) => e.name === name && e.sets.length);
    if (ex) return { day: d, sets: ex.sets };
  }
  return null;
}

/** Estimated one-rep max (Epley). */
export const e1rm = (kg, reps) => (reps > 0 ? kg * (1 + reps / 30) : 0);

/** Best estimated 1RM for an exercise before `day`. */
export function bestE1rm(training, name, day = dayKey()) {
  let best = 0;
  for (const d of sessionDays(training)) {
    if (d >= day) continue;
    for (const ex of training.sessions[d].exercises) {
      if (ex.name !== name) continue;
      for (const s of ex.sets) best = Math.max(best, e1rm(s.kg, s.reps));
    }
  }
  return best;
}

/** Progressive overload: what to aim for today, from last time. */
export function suggestion(name, last) {
  const info = exerciseInfo(name);
  const [low, high] = info.reps;
  if (!last) return { text: `Find a weight you can lift ${low}–${high} times with 1–3 reps left.`, kg: null };
  const topKg = Math.max(...last.sets.map((s) => s.kg));
  const top = last.sets.filter((s) => s.kg === topKg);
  if (info.step > 0 && top.every((s) => s.reps >= high)) {
    const kg = Math.round((topKg + info.step) * 10) / 10;
    return { text: `You hit ${high} reps on every set: go up to ${kg} kg.`, kg, up: true };
  }
  const best = Math.max(...top.map((s) => s.reps));
  return { text: `Beat ${topKg} kg × ${best}: one more rep on at least one set.`, kg: topKg };
}

const BARBELL = new Set(['Bench press', 'Barbell row', 'Overhead press', 'Squat', 'Romanian deadlift']);
const BAR_KG = 20;

/**
 * Warm-up sets before the first working set of a big lift (long rest): 40%, 60% and 80% of the
 * working weight for 10, 5 and 3 reps, rounded to the nearest 2.5 kg, never under the empty bar.
 * Empty for small lifts and light weights.
 */
export function warmupSets(name, workKg) {
  const info = exerciseInfo(name);
  if (!(workKg >= 30) || info.rest < 150) return [];
  const min = BARBELL.has(name) ? BAR_KG : 2.5;
  const sets = [];
  for (const [pct, reps] of [[0.4, 10], [0.6, 5], [0.8, 3]]) {
    const kg = Math.max(min, Math.round((workKg * pct) / 2.5) * 2.5);
    if (kg < workKg && !sets.some((s) => s.kg === kg)) sets.push({ kg, reps });
  }
  return sets;
}

/** Monday of the week that `day` is in. */
export function weekStart(day = dayKey()) {
  const d = parseDay(day);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
}

/** Hard sets per muscle in the week of `day`, and how many sessions had sets. */
export function weekVolume(training, day = dayKey()) {
  const from = weekStart(day);
  const to = dayKey(addDays(parseDay(from), 7));
  const sets = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0]));
  let sessions = 0;
  for (const d of sessionDays(training)) {
    if (d < from || d >= to) continue;
    const s = training.sessions[d];
    if (hasSets(s)) sessions += 1;
    for (const ex of s.exercises) {
      const m = exerciseInfo(ex.name).muscle;
      if (m in sets) sets[m] += ex.sets.length;
    }
  }
  return { sets, sessions, from };
}

/** Totals for a session: sets, volume (kg × reps) and new personal records. */
export function sessionSummary(training, day) {
  const s = training.sessions[day];
  let sets = 0;
  let volume = 0;
  const prs = [];
  for (const ex of s.exercises) {
    sets += ex.sets.length;
    for (const set of ex.sets) volume += set.kg * set.reps;
  }
  prs.push(...prsOn(training, day));
  return { sets, volume: Math.round(volume), prs, name: templateFor(s.template)?.name || 'Workout' };
}

/** Exercises with a new estimated-1RM record on a day (compared with every day before it). */
export function prsOn(training, day) {
  const s = training?.sessions?.[day];
  if (!s) return [];
  return s.exercises
    .filter((ex) => {
      const before = bestE1rm(training, ex.name, day);
      return before > 0 && ex.sets.some((set) => e1rm(set.kg, set.reps) > before);
    })
    .map((ex) => ex.name);
}

export const STALL_SESSIONS = 3;

/**
 * Stalled: the last 3 times you did this exercise (before `day`), none beat the best estimated
 * 1RM from before them. Needs 4 sessions of it.
 */
export function isStalled(training, name, day = dayKey()) {
  const tops = sessionDays(training)
    .filter((d) => d < day)
    .map((d) => training.sessions[d].exercises.find((e) => e.name === name && e.sets.length))
    .filter(Boolean)
    .map((ex) => Math.max(...ex.sets.map((s) => e1rm(s.kg, s.reps))));
  if (tops.length < STALL_SESSIONS + 1) return false;
  const before = Math.max(...tops.slice(0, -STALL_SESSIONS));
  return Math.max(...tops.slice(-STALL_SESSIONS)) <= before;
}

/** What to change when a lift has stalled. */
export const STALL_TIPS = [
  'Eat and sleep first: in the bulk, a stall is usually food or sleep.',
  'Drop the weight by 10% and build back up over 2–3 weeks.',
  'Change the rep range for a month (e.g. 6–8 instead of 8–12).',
];

/** Recent sessions with sets, newest first. */
export function recentSessions(training, limit = 8) {
  return sessionDays(training)
    .filter((d) => hasSets(training.sessions[d]))
    .reverse()
    .slice(0, limit);
}

/** Days since the last session with sets (null if never). */
export function daysSinceTraining(training, day = dayKey()) {
  const last = sessionDays(training)
    .filter((d) => d < day && hasSets(training.sessions[d]))
    .pop();
  return last ? daysBetween(last, day) : null;
}
