/**
 * How strong you are getting (pure): your main lifts over time and their next round number, everything you
 * have lifted next to things of the same weight, what each muscle got, and the report of a workout.
 * It all comes from the workouts in training.js, except the milestones already celebrated:
 *   state.training.cheered = { 'Bench press': 80, 'Bench press×': 1 }   the highest one per lift; × is times your weight
 */
import { EXERCISES, MUSCLES, PARTS, partsOf } from './exercises';
import { perObject } from './memo';
import { watchText } from './watchWorkout';
import { activeProgram, countSets, e1rm, exerciseInfo, hasWork, isWork, prsOn, sessionKg, sessionMinutes, sessionName, setScore, workSets, WEEKLY_MAX } from './training';

// 60 kg × 10 is 80, but the computer can say 79.99999999.
const EPS = 1e-6;
const floorTo = (n, size) => Math.floor(n / size + EPS) * size;
const byDay = (sessions) => Object.keys(sessions || {}).sort();

// ---------- Muscles ----------

// In full, the sets where a muscle only helps count too, so it takes more to be too much.
const PARTS_MAX = 25;

/** How far a muscle is this week: `part` of its aim (see aimsOf), and whether that's nothing, some, enough or too much. */
export function muscleLoad(key, sets, aim = 0) {
  const target = aim || (MUSCLES[key] || PARTS[key]).target;
  const state = !(sets > 0) ? 'none' : sets > (MUSCLES[key] ? WEEKLY_MAX : PARTS_MAX) ? 'over' : sets >= target ? 'enough' : 'some';
  return { state, part: Math.min(1, (sets || 0) / target) };
}

/** Hard sets per muscle in one workout, the most worked first: [[key, sets]]. */
export function musclesIn(training, session) {
  const sets = {};
  for (const ex of session?.exercises || []) {
    const { muscle } = exerciseInfo(ex.name, training, ex);
    const n = workSets(ex).length;
    if (n && MUSCLES[muscle]) sets[muscle] = (sets[muscle] || 0) + n;
  }
  return Object.entries(sets).sort((a, b) => b[1] - a[1]);
}

/** The last day each muscle got a hard set, up to `day`: { chest: 'YYYY-MM-DD' }. The ones never trained are left out. */
export function lastTrained(training, day) {
  const found = {};
  const all = Object.keys(MUSCLES).length;
  for (const d of byDay(training?.sessions).reverse()) {
    if (d > day) continue;
    for (const [m] of musclesIn(training, training.sessions[d])) found[m] = found[m] || d;
    if (Object.keys(found).length === all) break;
  }
  return found;
}

/** The workouts of your program that train a muscle, with their sets of it: [{ id, name, sets }]. */
export function daysFor(training, muscle) {
  return activeProgram(training)
    .days.map((d) => ({
      id: d.id,
      name: d.name,
      sets: d.exercises.reduce((n, e) => n + (exerciseInfo(e.name, training, e).muscle === muscle ? e.sets || 0 : 0), 0),
    }))
    .filter((d) => d.sets > 0);
}

/** A set counts whole for the muscles it is for, and half for the ones that help. */
const HELP = 0.5;
const addParts = (sets, name, muscle, n) => {
  const { main, help } = partsOf(name, muscle);
  for (const p of main) sets[p] = (sets[p] || 0) + n;
  for (const p of help) sets[p] = (sets[p] || 0) + n * HELP;
};

/** The Complex view of the week that starts on `from`: the sets of every part, and the last day each was trained up to `day`. */
export function partsWeek(training, from, day) {
  const sets = Object.fromEntries(Object.keys(PARTS).map((p) => [p, 0]));
  const last = {};
  for (const d of byDay(training?.sessions)) {
    if (d > day) break;
    const got = {};
    for (const ex of training.sessions[d].exercises) {
      const n = workSets(ex).length;
      if (n) addParts(got, ex.name, exerciseInfo(ex.name, training, ex).muscle, n);
    }
    for (const p of Object.keys(got)) {
      last[p] = d;
      if (d >= from) sets[p] += got[p];
    }
  }
  return { sets, last };
}

/** Like musclesIn, for the Complex view: [[part, sets]], the most worked first. */
export function partsIn(training, session) {
  const sets = {};
  for (const ex of session?.exercises || []) {
    const n = workSets(ex).length;
    if (n) addParts(sets, ex.name, exerciseInfo(ex.name, training, ex).muscle, n);
  }
  return Object.entries(sets).sort((a, b) => b[1] - a[1]);
}

/**
 * The sets a week each muscle has to get: what a full week of your program gives it, and never more than its own target.
 * So a week with every workout done is a week with every muscle done. 0: your program doesn't train it.
 * When the days don't fill whole weeks (three workouts of an A and B), it is the week that gives the least.
 */
export function aimsOf(training, complex = false) {
  const all = complex ? PARTS : MUSCLES;
  const { days, perWeek } = activeProgram(training);
  const given = days.map((d) => {
    const sets = {};
    for (const ex of d.exercises) {
      const { muscle } = exerciseInfo(ex.name, training, ex);
      if (complex) addParts(sets, ex.name, muscle, ex.sets || 0);
      else sets[muscle] = (sets[muscle] || 0) + (ex.sets || 0);
    }
    return sets;
  });
  const weeks = given.map((_, from) => Array.from({ length: perWeek || days.length }, (__, i) => given[(from + i) % given.length]));
  const least = (key) => Math.min(...weeks.map((week) => week.reduce((sum, sets) => sum + (sets[key] || 0), 0)));
  return Object.fromEntries(Object.keys(all).map((key) => [key, weeks.length ? Math.min(all[key].target, least(key)) : 0]));
}

/** 5.5 is 5½: a helping muscle gets half a set. */
export const halfText = (n) => (n % 1 ? `${Math.floor(n) || ''}½` : `${n}`);

/** Like daysFor, for one of PARTS. */
export function daysForPart(training, part) {
  return activeProgram(training)
    .days.map((d) => {
      const got = {};
      for (const e of d.exercises) addParts(got, e.name, exerciseInfo(e.name, training, e).muscle, e.sets || 0);
      return { id: d.id, name: d.name, sets: got[part] || 0 };
    })
    .filter((d) => d.sets > 0);
}

// ---------- Lifts ----------

const BIG_REST = 150; // the lifts that need a long rest are the big ones
const MAX_LIFTS = 5;

/** Every exercise's best of each day, oldest first, in one pass: { name: { kg: [point], reps: [point] } }, point = { day, v, set }. */
const liftLines = perObject((sessions) => {
  const lines = Object.create(null);
  const add = (list, day, v, set) => {
    const last = list[list.length - 1];
    if (last?.day !== day) list.push({ day, v, set });
    else if (v > last.v) Object.assign(last, { v, set });
  };
  for (const day of byDay(sessions)) {
    for (const ex of sessions[day]?.exercises || []) {
      for (const s of ex.sets) {
        if (!isWork(s) || !(s.reps > 0)) continue;
        const line = (lines[ex.name] ||= { kg: [], reps: [] });
        if (s.kg > 0) add(line.kg, day, e1rm(s.kg, s.reps), s);
        else add(line.reps, day, s.reps, s);
      }
    }
  }
  return lines;
});

/**
 * One exercise over time: { name, unit, points }. Weighted lifts go by their estimated 1RM, bodyweight ones
 * by reps. Null for holds, for sets only ticked, and for bodyweight moves with weight added (kilos on a belt
 * and reps without it don't fit on one line).
 */
export function liftOf(training, name) {
  const line = liftLines(training?.sessions || {})[name];
  const info = exerciseInfo(name, training);
  if (!line || info.secs) return null;
  if (info.equip === 'bodyweight') return line.kg.length ? null : { name, unit: 'reps', points: line.reps };
  return line.kg.length ? { name, unit: 'kg', points: line.kg } : null;
}

/** The size of a lift's round numbers, and the first one worth a party. */
function stepsOf(info, unit) {
  if (unit === 'reps') return { size: 5, first: 5 };
  if (info.equip === 'dumbbell' || info.equip === 'kettlebell') return { size: 5, first: 10 };
  return info.rest >= 120 ? { size: 20, first: 40 } : { size: 10, first: 20 };
}

/** The last round number a lift reached (0 for none). */
const roundBelow = (v, { size, first }) => (floorTo(v, size) >= first ? floorTo(v, size) : 0);
const roundAbove = (v, { size, first }) => Math.max(first, floorTo(v, size) + size);

// Lifts people measure against their own weight, and the multiples worth reaching.
const BODY_TIMES = { 'Bench press': [1, 1.5], Squat: [1, 1.5, 2], Deadlift: [1, 1.5, 2, 2.5] };

const weighIns = perObject(byDay);

/** Your weight around a day: the last weigh-in until then, or the first one after. Null if you never weighed in. */
export function weightOn(weights, day) {
  if (!weights) return null;
  const days = weighIns(weights);
  // Asked for every day you ever did a lift, so it looks in halves.
  let lo = 0;
  let hi = days.length;
  while (lo < hi) {
    const at = (lo + hi) >> 1;
    if (days[at] <= day) lo = at + 1;
    else hi = at;
  }
  return days.length ? weights[days[Math.max(0, lo - 1)]] : null;
}

/** What a lift reaches next: { value, times? } with `times` when that's a multiple of your own weight. */
function nextGoal(lift, info, best, bodyKg) {
  const round = roundAbove(best, stepsOf(info, lift.unit));
  const times = bodyKg > 0 && lift.unit === 'kg' ? BODY_TIMES[lift.name]?.find((t) => t * bodyKg > best + EPS) : null;
  return times && times * bodyKg <= round ? { value: Math.round(times * bodyKg * 10) / 10, times } : { value: round };
}

/** A line's points cut down to `max` for drawing, keeping the best of each stretch and both ends. */
function thinned(points, max = 40) {
  if (points.length <= max) return points;
  const inner = points.slice(1, -1);
  const size = inner.length / (max - 2);
  const picked = Array.from({ length: max - 2 }, (_, i) =>
    inner.slice(Math.floor(i * size), Math.floor((i + 1) * size)).reduce((a, b) => (b.v > a.v ? b : a))
  );
  return [points[0], ...picked, points[points.length - 1]];
}

/**
 * The main lifts of your program that have a past, the big ones first: [{ name, unit, points, best, since,
 * change, next }]. After switching programs, big lifts from before fill up a list that would be too short.
 */
export function mainLifts(training, weights, day, limit = MAX_LIFTS) {
  const planned = [...new Set(activeProgram(training).days.flatMap((d) => d.exercises.map((e) => e.name)))];
  const rest = (name) => exerciseInfo(name, training).rest;
  const past = Object.keys(liftLines(training?.sessions || {})).filter((n) => !planned.includes(n));
  const bySize = (names) => names.filter((n) => rest(n) >= BIG_REST).sort((a, b) => rest(b) - rest(a));
  const has = (n) => !!liftOf(training, n);
  const names = bySize(planned).filter(has);
  if (names.length < 3) names.push(...planned.filter((n) => !names.includes(n) && has(n)).sort((a, b) => rest(b) - rest(a)), ...bySize(past).filter(has));
  const bodyKg = weightOn(weights, day);
  return names.slice(0, limit).map((name) => {
    const lift = liftOf(training, name);
    const best = Math.max(...lift.points.map((p) => p.v));
    return {
      ...lift,
      points: thinned(lift.points),
      best,
      since: lift.points[0].day,
      change: best - lift.points[0].v,
      next: nextGoal(lift, exerciseInfo(name, training), best, bodyKg),
    };
  });
}

/**
 * The round numbers a big lift passed for the first time in a day's workout: [{ key, name, unit, value, times?, set }].
 * The first time you ever do a lift is where it starts, not something you passed.
 */
export function milestonesOn(training, weights, day) {
  const out = [];
  for (const name of new Set((training?.sessions?.[day]?.exercises || []).map((e) => e.name))) {
    const info = exerciseInfo(name, training);
    const lift = info.rest >= BIG_REST ? liftOf(training, name) : null;
    const at = lift ? lift.points.findIndex((p) => p.day === day) : -1;
    if (at < 1) continue;
    const { v, set } = lift.points[at];
    const earlier = lift.points.slice(0, at);
    const before = Math.max(...earlier.map((p) => p.v));
    if (!(v > before)) continue;
    const base = { name, unit: lift.unit, set };
    const now = weightOn(weights, day);
    const times = now && lift.unit === 'kg' ? BODY_TIMES[name]?.filter((t) => v + EPS >= t * now).pop() : null;
    // Your weight moves too: lifting it back when you were lighter was the first time.
    if (times && !earlier.some((p) => p.v + EPS >= times * weightOn(weights, p.day))) out.push({ ...base, key: `${name}×`, value: times, times });
    const steps = stepsOf(info, lift.unit);
    const round = roundBelow(v, steps);
    if (round > roundBelow(before, steps)) out.push({ ...base, key: name, value: round });
  }
  return out;
}

/** The milestones of a day that had no party yet, the ones about your own weight first. */
export const freshMilestones = (training, weights, day) =>
  milestonesOn(training, weights, day)
    .filter((m) => !(training.cheered?.[m.key] >= m.value))
    .sort((a, b) => (b.times ? 1 : 0) - (a.times ? 1 : 0));

/** `cheered` with these milestones in it. */
export const withCheered = (cheered, milestones) => ({
  ...cheered,
  ...Object.fromEntries(milestones.map((m) => [m.key, Math.max(cheered?.[m.key] || 0, m.value)])),
});

const plain = (n) => `${Math.round(n * 100) / 100}`;
/** "Bench press: 80 kg", "Squat: your own weight", "Deadlift: 2 × your weight". */
export const milestoneText = ({ name, unit, value, times }) =>
  `${name}: ${times ? (times === 1 ? 'your own weight' : `${times} × your weight`) : `${value} ${unit}`}`;
/** Where a milestone comes from: the set, and that it's an estimate. */
export const milestoneFrom = ({ unit, set }) => (unit === 'kg' ? `Your estimated max, from ${plain(set.kg)} kg × ${set.reps}` : 'In one set');

// ---------- Everything you lifted ----------

/** Things and what they weigh in tonnes (typical ones, rounded), each a step further than the last. */
export const HEAVY = [
  [0.5, '🎹', 'a grand piano'],
  [1.3, '🚗', 'a small car'],
  [2.2, '🦏', 'a white rhino'],
  [4, '🐘', 'an Asian elephant'],
  [6, '🐘', 'an African elephant'],
  [8, '🦖', 'a T. rex'],
  [13, '🚌', 'a school bus'],
  [18, '🚒', 'a fire engine'],
  [30, '🐋', 'a humpback whale'],
  [40, '🚛', 'a loaded lorry'],
  [78, '🚀', 'an empty space shuttle'],
  [150, '🐳', 'a big blue whale'],
  [183, '✈️', 'an empty jumbo jet'],
  [204, '🗽', 'the Statue of Liberty'],
  [420, '🛰️', 'the International Space Station'],
  [575, '🛫', 'a full A380 at take-off'],
  [800, '🚄', 'a full Eurostar train'],
  [1420, '🚀', 'a Falcon Heavy at lift-off'],
  [1900, '🌲', 'the biggest tree on Earth'],
  [2900, '🌕', 'a Moon rocket at lift-off'],
  [5000, '🚀', 'a Starship at lift-off'],
  [7300, '🔩', 'the iron in the Eiffel Tower'],
  [10100, '🗼', 'the whole Eiffel Tower'],
  [14500, '🏛️', 'the Leaning Tower of Pisa'],
  [52000, '🚢', 'the Titanic'],
].map(([tonnes, emoji, name]) => ({ tonnes, emoji, name }));

/** Everything lifted up to and including a day (all of it without one), in kg. */
export function totalLifted(training, day = '9999') {
  let kg = 0;
  for (const [d, s] of Object.entries(training?.sessions || {})) if (d <= day) kg += sessionKg(s);
  return kg;
}

/** The last thing on the ladder you lifted (null before the first), the next one (null after the last) and how far that is. */
export function ladder(kg) {
  const t = kg / 1000 + EPS;
  const last = HEAVY.filter((x) => t >= x.tonnes).pop() ?? null;
  const next = HEAVY.find((x) => x.tonnes > t) ?? null;
  const from = last?.tonnes ?? 0;
  return { last, next, progress: next ? (t - from) / (next.tonnes - from) : 1 };
}

/** "640 kg", "12.4 tonnes", "1,240 tonnes": rounded down, so it never says 13 before it is. */
export function weightText(kg) {
  if (kg < 1000) return `${Math.floor(kg)} kg`;
  const t = kg / 1000;
  const text = t < 100 ? `${Math.floor(t * 10 + EPS) / 10}` : Math.floor(t + EPS).toLocaleString('en-GB');
  return `${text} ${text === '1' ? 'tonne' : 'tonnes'}`;
}

// ---------- A workout, once it is done ----------

/** The last time you did the same workout before a day, or null. One of your own, or one cut short for time, has nothing to compare with. */
function sameBefore(training, day) {
  const s = training.sessions[day];
  const name = sessionName(s);
  if (s.program === null || s.short) return null;
  const at = byDay(training.sessions)
    .filter((d) => d < day && hasWork(training.sessions[d]) && !training.sessions[d].short && sessionName(training.sessions[d]) === name)
    .pop();
  return at ? { day: at, sets: countSets(training.sessions[at]), kg: sessionKg(training.sessions[at]) } : null;
}

/**
 * All there is to say about a workout: { name, minutes, sets, reps, kg, muscles: [[key, sets]], last,
 * records: [{ name, set, secs }], milestones, passed (a thing on the ladder, or null) }.
 */
export function workoutReport(training, weights, day) {
  const s = training?.sessions?.[day];
  if (!s) return null;
  const sets = s.exercises.flatMap((e) => (EXERCISES[e.name]?.secs ? [] : workSets(e)));
  const kg = sessionKg(s);
  const before = totalLifted(training, day) - kg;
  const reached = ladder(before + kg).last;
  const milestones = milestonesOn(training, weights, day);
  const records = [...new Set(prsOn(training, day))].map((name) => ({
    name,
    secs: !!EXERCISES[name]?.secs,
    set: s.exercises.filter((e) => e.name === name).flatMap(workSets).reduce((a, b) => (setScore(b) > setScore(a) ? b : a)),
  }));
  return {
    name: sessionName(s),
    minutes: sessionMinutes(s),
    watch: s.watch ? watchText(s.watch) : '',
    sets: countSets(s),
    reps: sets.reduce((n, x) => n + (x.reps || 0), 0),
    kg,
    muscles: musclesIn(training, s),
    last: sameBefore(training, day),
    records,
    milestones,
    passed: kg > 0 && reached !== ladder(before).last ? reached : null,
  };
}
