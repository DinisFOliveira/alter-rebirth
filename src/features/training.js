/**
 * Training: the program you follow (programs.js, or your own), the workouts you log, 10–20 hard
 * sets per muscle a week, 1–3 reps in reserve, and progressive overload (beat last time).
 *
 * Saved as state.training = {
 *   sessions: { 'YYYY-MM-DD': session },  one workout a day
 *   programs: [program],                   your programs (picked from the library or made by you)
 *   programId,                             the one you follow
 *   custom: { name: { muscle } },          exercises you created
 *   baseline: { name: { kg, reps } },      working weights from an imported plan, before your first log
 *   cheered?: { lift: milestone },         the milestones already celebrated, see strength.js
 *   rests?: { name: seconds },             the rest you changed, by exercise
 *   hurts?,                                joints that hurt, see workoutToday.js
 *   makeup?: 'YYYY-MM-DD',                 the day you chose for a workout you missed, see missed.js
 *   split?, daysPerWeek?                   from an imported plan, before programs existed
 * }
 * program = { id, name, from?, perWeek, days: [{ id, name, exercises: [{ name, sets, reps: [low, high], muscle? }] }] }
 * session = { program, day, name, finished, startedAt, lastAt? (the last set ticked), finishedAt?, goesOn? (see reopened),
 *             watch? (what the Apple Watch measured, see watchWorkout.js),
 *             short?, left?, spared? (see workoutToday.js),
 *             exercises: [{ name, muscle?, planned, reps?, note?, for?, was? (what you swapped it for), moved?, sets: [{ kg, reps, rir?, type?, done? }] }] }
 * A set with done: false is a row not ticked yet; type 'warmup' sets don't count as hard sets.
 * Sessions saved before this (template, sets without `done`) still read the same.
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { BARBELL, EXERCISES, MUSCLES, exKey, harderThan } from './exercises';
import { perObject } from './memo';
import { libraryProgram, programForSplit } from './programs';
import { watchEnd } from './watchWorkout';

export { EXERCISES, MUSCLES };
export const WEEKLY_MAX = 20;

const OTHER = { muscle: 'other', reps: [8, 12], step: 2.5, rest: 120, equip: null };
const validReps = (r) => (Array.isArray(r) && r.length === 2 && r[0] > 0 && r[1] >= r[0] ? r : null);

/**
 * An exercise's details: the library's, or one you created, with a program's or session's own
 * muscle and rep range on top (pass that exercise as `ex`).
 */
export function exerciseInfo(name, training, ex) {
  const lib = EXERCISES[name];
  const custom = training?.custom?.[name];
  const base = lib || (custom ? { ...OTHER, ...custom } : OTHER);
  if (!ex) return base;
  return { ...base, muscle: ex.muscle || base.muscle, reps: validReps(ex.reps) || base.reps };
}

/** Every exercise you can pick: the library's and your own, with muscle and equipment. */
export function allExercises(training) {
  const list = Object.entries(EXERCISES).map(([name, x]) => ({ name, muscle: x.muscle, equip: x.equip, custom: false }));
  for (const [name, x] of Object.entries(training?.custom || {})) {
    if (!EXERCISES[name]) list.push({ name, muscle: x.muscle || 'other', equip: null, custom: true });
  }
  return list;
}

// ---------- Sets ----------

export const isDone = (s) => s.done !== false;
/** A hard set: ticked and not a warm-up. */
export const isWork = (s) => s.done !== false && s.type !== 'warmup';
export const workSets = (ex) => (ex?.sets || []).filter(isWork);
/** Hard sets logged in a session. */
export const countSets = (session) => (session ? session.exercises.reduce((n, e) => n + workSets(e).length, 0) : 0);
/** An exercise's first row still to do, or -1. A warm-up you went past isn't one any more. */
export const openRow = (ex) => ex?.sets.findIndex((s, i) => !isDone(s) && !(s.type === 'warmup' && ex.sets.slice(i).some(isDone))) ?? -1;
/** The set to do after a rest: the next one of that exercise, or of the first exercise still open. Null when all are done. */
export function nextSet(session, index) {
  const list = session?.exercises || [];
  const at = openRow(list[index]) >= 0 ? index : list.findIndex((ex) => openRow(ex) >= 0);
  return at < 0 ? null : { name: list[at].name, set: openRow(list[at]) + 1, of: list[at].sets.length };
}

/** Did a session get any hard set? */
export const hasWork = (session) => !!session?.exercises?.some((e) => e.sets.some(isWork));

/** Estimated one-rep max (Epley). */
export const e1rm = (kg, reps) => (reps > 0 ? kg * (1 + reps / 30) : 0);
/** How good a set is, to find records: the estimated 1RM, or reps for bodyweight sets (any weight beats them). */
export const setScore = (s) => (s.kg > 0 ? e1rm(s.kg, s.reps) : (s.reps || 0) / 1000);
const isKgScore = (score) => score >= 1;

// ---------- Programs ----------

let seq = 0;
export const newId = (prefix = 'p') => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A library program as one of yours (exercises with their sets and rep ranges filled in). */
export function fromLibrary(key, id = newId()) {
  const lib = libraryProgram(key);
  if (!lib) return null;
  return {
    id,
    name: lib.name,
    from: key,
    perWeek: lib.perWeek,
    days: lib.days.map((d, i) => ({
      id: `d${i + 1}`,
      name: d.name,
      exercises: d.ex.map(([name, sets, low, high]) => ({
        name,
        sets,
        reps: low != null ? [low, high ?? low] : [...(EXERCISES[name] || OTHER).reps],
      })),
    })),
  };
}

/** The program you follow: your pick, or (before you picked one) the library one for your plan's split. */
export function activeProgram(training) {
  const mine = training?.programs?.find((p) => p.id === training.programId);
  if (mine) return mine;
  const key = programForSplit(training?.split ?? null, training?.daysPerWeek ?? null);
  const p = fromLibrary(key, `lib-${key}`);
  if (typeof training?.daysPerWeek === 'number') p.perWeek = training.daysPerWeek;
  return p;
}

/** Sessions a week your program asks for. */
export function sessionsPerWeek(training) {
  const n = activeProgram(training).perWeek;
  return typeof n === 'number' && n >= 0 && n <= 7 ? n : 3;
}

// Workouts saved before programs: their template's name.
const LEGACY = {
  upperA: 'Upper A',
  lowerA: 'Lower A',
  upperB: 'Upper B',
  lowerB: 'Lower B',
  fullA: 'Full body A',
  fullB: 'Full body B',
  fullC: 'Full body C',
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
};

/** A session's name: its workout's, like "Upper A". */
export const sessionName = (s) => s?.name || LEGACY[s?.template] || 'Workout';

export const EMPTY_TRAINING = { sessions: {} };

/** A new exercise in a session: `sets` empty rows to fill in. */
export function newExercise(name, sets = 3, reps = null, muscle = null) {
  const ex = { name, planned: sets, sets: Array.from({ length: sets }, () => ({ kg: null, reps: null, done: false })) };
  if (validReps(reps)) ex.reps = reps;
  if (muscle) ex.muscle = muscle;
  return ex;
}

/** A new session for a workout of a program (or an empty one with no day). */
export function makeSession(program, dayId) {
  const d = program?.days?.find((x) => x.id === dayId);
  return {
    program: d ? program.id : null,
    day: d ? d.id : null,
    name: d ? d.name : 'Workout',
    finished: false,
    startedAt: Date.now(),
    exercises: d ? d.exercises.map((e) => newExercise(e.name, e.sets, e.reps, e.muscle)) : [],
  };
}

const sessionDays = (training) => Object.keys(training?.sessions || {}).sort();

const HOUR = 60 * 60 * 1000;
const OPEN_FOR = 6 * HOUR;

/** The day of the workout you're in: today, or yesterday while one started before midnight is still going (or ended after it). */
export function workoutDay(training, nowMs = Date.now()) {
  const now = new Date(nowMs);
  const today = dayKey(now);
  if (training?.sessions?.[today]) return today;
  const yesterday = dayKey(addDays(now, -1));
  const s = training?.sessions?.[yesterday];
  if (!s?.startedAt || nowMs - s.startedAt > OPEN_FOR) return today;
  // Ended just now, also when the watch says it was before midnight: its report stays a while.
  const over = Math.max(s.finishedAt || 0, s.lastAt || 0);
  return !s.finished || nowMs - over < STILL_THERE || dayKey(new Date(over)) === today ? yesterday : today;
}

/** In the middle of a workout: started, not finished, and touched in the last hours. */
export function isTraining(training, nowMs = Date.now()) {
  const s = training?.sessions?.[workoutDay(training, nowMs)];
  return !!s?.startedAt && !s.finished && nowMs - Math.max(s.startedAt, s.lastAt || 0) < OPEN_FOR;
}

/** The last week's workout with sets ticked that you never finished, once it can't still be going: its day, or null. */
export function forgottenWorkout(training, nowMs = Date.now()) {
  const today = dayKey(new Date(nowMs));
  const going = workoutDay(training, nowMs);
  const from = dayKey(addDays(new Date(nowMs), -7));
  return sessionDays(training).find((d) => d >= from && d < today && d !== going && training.sessions[d].finished === false && hasWork(training.sessions[d])) ?? null;
}

/** The hard sets of an exercise in a workout, also when it is in there twice (heavy first, lighter at the end). */
const setsOf = (session, name) => session.exercises.filter((e) => e.name === name).flatMap(workSets);

const STILL_THERE = 30 * 60 * 1000;

/** When a workout ended: now, or at the last set if you only remembered to finish it later. */
export const endOf = (session, nowMs = Date.now()) => (session.lastAt && nowMs - session.lastAt > STILL_THERE ? session.lastAt : nowMs);

/** Which workout of a program a session was: its index in the program's days, or -1. */
export function dayIndexOf(program, session) {
  if (!program || !session) return -1;
  if (session.program === program.id) {
    const i = program.days.findIndex((d) => d.id === session.day);
    if (i >= 0) return i;
  }
  const name = exKey(sessionName(session));
  return program.days.findIndex((d) => exKey(d.name) === name);
}

/** A workout of your own, outside any program (see makeSession). */
const isFree = (session) => session.program === null;

/**
 * The next workout of your program after your last session before `day` (the first one after a change). A
 * workout of your own in between doesn't lose your place.
 */
export function nextDay(training, program, day = dayKey()) {
  if (!program?.days?.length) return null;
  const last = sessionDays(training)
    .filter((d) => d < day && hasWork(training.sessions[d]) && !isFree(training.sessions[d]))
    .pop();
  const i = last ? dayIndexOf(program, training.sessions[last]) : -1;
  return program.days[(i + 1) % program.days.length].id;
}

/**
 * A session once it's finished: rows you never ticked are dropped (filled-in ones count as done, unless
 * `tickedOnly`: the app is the one finishing it), and the exercises left with nothing go too (their names stay in `left`).
 */
export function closed(session, { tickedOnly = false } = {}) {
  const all = session.exercises.map((e) => ({
    ...e,
    sets: e.sets.filter((x) => x.done !== false || (!tickedOnly && x.reps > 0 && x.kg != null)).map((x) => (x.done === false ? { ...x, done: true } : x)),
  }));
  const exercises = all.filter((e) => e.sets.length);
  const undone = all.filter((e) => !e.sets.length).map((e) => e.for ?? e.was ?? e.name);
  const { goesOn, ...rest } = session;
  if (undone.length) rest.left = [...(session.left || []), ...undone];
  const wentOn = goesOn && session.lastAt > session.finishedAt;
  return { ...rest, exercises, finished: true, finishedAt: (!wentOn && session.finishedAt) || watchEnd(session) || endOf(session) };
}

/**
 * A finished workout, open again. Right after finishing it may just go on, and then it ends when the new sets
 * do; hours later it is only being corrected, and keeps the time it took.
 */
export const reopened = (session, nowMs = Date.now()) => ({ ...session, finished: false, goesOn: nowMs - session.finishedAt <= STILL_THERE });

/**
 * What a session says its workout is made of, from now on: [{ name, ex? (the session's own) }]. What was only for that
 * day is undone: exercises left out for time or because it hurt are back, one that stood in for another is that other
 * one, and what was moved (a machine was taken) is in its place.
 */
export function meantExercises(planned, session) {
  const isPlanned = (name) => planned.some((e) => e.name === name);
  const list = [];
  const back = new Set([...(session.left || []), ...(session.spared || [])]);
  for (const ex of session.exercises) {
    const name = ex.for ?? ex.name;
    if (ex.moved && isPlanned(name)) back.add(name);
    else if (!ex.for) list.push({ name, ex });
    else if (isPlanned(name) && !list.some((x) => x.name === name)) list.push({ name });
  }
  planned.forEach(({ name }, i) => {
    const before = planned.slice(0, i).map((e) => e.name);
    if (!back.has(name) || list.filter((x) => x.name === name).length > before.filter((x) => x === name).length) return;
    const places = list.map((x) => (isPlanned(x.name) ? x.name : x.ex?.was));
    list.splice(Math.max(-1, ...before.map((x) => places.lastIndexOf(x))) + 1, 0, { name });
  });
  return list;
}

/** Did a session change its workout's exercises (added, removed or swapped), beyond what was only for that day? */
export function sessionDiffers(program, session) {
  const d = program?.days?.find((x) => x.id === session.day && session.program === program.id);
  if (!d) return false;
  return d.exercises.map((e) => e.name).join('|') !== meantExercises(d.exercises, session).map((e) => e.name).join('|');
}

// ---------- History ----------

/**
 * Your hard sets for an exercise the last time you did it before `day`. Never done yet: the working
 * weight your imported plan gave for it ({ day: null, baseline: true }), or null. `withKg`: the last time you
 * logged the weight, if you ever did, so a workout that was only ticked doesn't hide it.
 */
export function lastTime(training, name, day = dayKey(), { withKg = false } = {}) {
  let ticked = null;
  for (const d of sessionDays(training).reverse()) {
    if (d >= day) continue;
    const ex = training.sessions[d].exercises.find((e) => e.name === name && workSets(e).length);
    if (!ex) continue;
    const found = { day: d, sets: workSets(ex) };
    if (!withKg || found.sets.some((s) => s.kg != null)) return found;
    ticked = ticked || found;
  }
  if (ticked) return ticked;
  const b = training?.baseline?.[name];
  return b && b.reps > 0 ? { day: null, sets: [{ kg: b.kg || 0, reps: b.reps }], baseline: true } : null;
}

/** This many times your best is asked twice: 600 typed for 60 would be the record to beat for ever. */
const ODD = 2.5;
/** Too good to be true. The first kilos on a bodyweight exercise have nothing to be compared with. */
export function isOddSet(set, best) {
  const score = setScore(set);
  return best > 0 && isKgScore(score) === isKgScore(best) && score > best * ODD;
}

/** Best set score (see setScore) for an exercise before `day`. */
export function bestE1rm(training, name, day = dayKey()) {
  let best = 0;
  for (const d of sessionDays(training)) {
    if (d >= day) continue;
    for (const ex of training.sessions[d].exercises) {
      if (ex.name !== name) continue;
      for (const s of workSets(ex)) best = Math.max(best, setScore(s));
    }
  }
  return best;
}

const fmtKgNum = (kg) => `${Math.round(kg * 100) / 100}`;

const BREAK_DAYS = 14;
const LONG_BREAK_DAYS = 28;

/**
 * Weeks without any workout since the last time you did an exercise (0 if you kept training). One that sat out because
 * it hurt was off too, whatever else you trained: it comes back lighter.
 */
export function weeksOff(training, last, day = dayKey(), name = null) {
  if (!last?.day) return 0;
  const days = sessionDays(training).filter((d) => d >= last.day && d < day && hasWork(training.sessions[d]));
  const satOut = (s) => s.spared?.includes(name) || s.exercises.some((e) => e.for === name);
  const longest = name && days.some((d) => satOut(training.sessions[d])) ? daysBetween(last.day, day) : [...days, day].reduce((n, d, i, all) => (i ? Math.max(n, daysBetween(all[i - 1], d)) : 0), 0);
  return longest >= BREAK_DAYS ? Math.floor(longest / 7) : 0;
}

/**
 * Progressive overload: what to aim for today, from last time. After some weeks `off` it eases you back in,
 * and while `cutting` holding your strength is the aim.
 * Returns { text, kg (the weight to use, null if unknown), reps (the reps to aim for), up }.
 */
export function suggestion(name, last, info = exerciseInfo(name), { off = 0, cutting = false } = {}) {
  const [low, high] = info.reps;
  const unit = info.secs ? ' s' : ' reps';
  if (!last) {
    if (info.secs) return { text: `Hold ${low}–${high} s with good form.`, kg: null, reps: low };
    if (info.equip === 'bodyweight' && info.step === 0) return { text: `Do ${low}–${high} reps with 1–3 left in the tank.`, kg: 0, reps: low };
    return { text: `Find a weight you can lift ${low}–${high} times with 1–3 reps left (RIR).`, kg: null, reps: low };
  }
  // Last time only ticked (no weight logged) on a weighted lift: go by the reps alone.
  if (!info.secs && info.equip !== 'bodyweight' && last.sets.every((s) => s.kg == null)) {
    const best = Math.max(...last.sets.map((s) => s.reps || 0));
    if (last.sets.every((s) => s.reps >= high)) return { text: `You hit ${high} reps on every set: time for more weight.`, kg: null, reps: low, up: true };
    return { text: cutting ? `Match ${best} reps. Holding your strength while you cut is the win.` : `Beat ${best} reps: one more rep on at least one set.`, kg: null, reps: best };
  }
  const topKg = Math.max(...last.sets.map((s) => s.kg || 0));
  const top = last.sets.filter((s) => (s.kg || 0) === topKg);
  const best = Math.max(...top.map((s) => s.reps));
  const allTop = top.every((s) => s.reps >= high);
  if (off) {
    const back = `${off} weeks off`;
    if (!(topKg > 0)) return { text: `${back}: stop ${info.secs ? 'well before your limit' : '3 reps early'} today. It comes back fast.`, kg: topKg, reps: Math.min(best, low) };
    const step = info.step || 2.5;
    const kg = Math.max(step, Math.floor((topKg * (off * 7 >= LONG_BREAK_DAYS ? 0.8 : 0.9)) / step) * step);
    return { text: `${back}: start at ${fmtKgNum(kg)} kg. You'll be back at ${fmtKgNum(topKg)} in no time.`, kg, reps: low };
  }
  if (allTop && info.step > 0) {
    const kg = Math.round((topKg + info.step) * 100) / 100;
    return { text: `You hit ${high}${unit} on every set: go up to ${fmtKgNum(kg)} kg.`, kg, reps: low, up: true };
  }
  if (allTop) {
    const next = harderThan(name);
    return { text: next ? `You hit ${high}${unit} on every set. Ready for the next step: ${next}.` : `You hit ${high}${unit} on every set: make it harder (slower, or a harder version) or keep adding.`, kg: topKg, reps: best, up: true };
  }
  // The best set is there already: now it's the others' turn.
  if (best >= high) {
    return { text: `Get every set to ${high}${unit}${topKg > 0 ? ` at ${fmtKgNum(topKg)} kg` : ''}, then ${topKg > 0 ? 'the weight goes up' : 'make it harder'}.`, kg: topKg, reps: high };
  }
  const what = topKg > 0 ? `${fmtKgNum(topKg)} kg × ${best}` : info.secs ? `${best} s` : `${best} reps`;
  if (cutting) return { text: `Match ${what}. Holding your strength while you cut is the win.`, kg: topKg, reps: best };
  return { text: `Beat ${what}: one more${info.secs ? ' second' : ' rep'} on at least one set.`, kg: topKg, reps: best };
}

const BAR_KG = 20;

/**
 * Warm-up sets before the first working set of a big lift (long rest): 40%, 60% and 80% of the
 * working weight for 10, 5 and 3 reps, rounded to the nearest 2.5 kg, never under the empty bar.
 * Empty for small lifts and light weights.
 */
export function warmupSets(name, workKg, info = exerciseInfo(name)) {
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
    if (hasWork(s)) sessions += 1;
    for (const ex of s.exercises) {
      const m = exerciseInfo(ex.name, training, ex).muscle;
      if (m in sets) sets[m] += workSets(ex).length;
    }
  }
  return { sets, sessions, from };
}

/** What a session moved: kg × reps of its hard sets. Holds have seconds, not reps. */
export const sessionKg = perObject((session) => {
  let kg = 0;
  for (const ex of session.exercises) {
    if (EXERCISES[ex.name]?.secs) continue;
    for (const set of ex.sets) if (isWork(set)) kg += (set.kg || 0) * (set.reps || 0);
  }
  return kg;
});

/** How long a workout took: by the watch, which leaves out the pauses, or from start to finish. Null when nobody knows. */
export const sessionMinutes = (s) => s?.watch?.minutes || (s?.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null);

/** Totals for a session: hard sets, volume (kg × reps), new records and minutes it took. */
export function sessionSummary(training, day) {
  const s = training.sessions[day];
  return { sets: countSets(s), volume: Math.round(sessionKg(s)), prs: prsOn(training, day), name: sessionName(s), minutes: sessionMinutes(s) };
}

/** Exercises with a new record on a day (compared with every day before it). */
export const prsOn = (training, day) => (training?.sessions?.[day] ? recordsByDay(training.sessions)[day] : []);

/** Every session's records in one pass, oldest first: { day: [names] }. */
const recordsByDay = perObject((sessions) => {
  const best = Object.create(null);
  const out = {};
  for (const d of Object.keys(sessions).sort()) {
    const { exercises } = sessions[d];
    // An exercise can be in a workout twice: that is still one record.
    out[d] = [...new Set(exercises.filter((ex) => best[ex.name] > 0 && workSets(ex).some((set) => setScore(set) > best[ex.name])).map((ex) => ex.name))];
    for (const ex of exercises) for (const set of workSets(ex)) best[ex.name] = Math.max(best[ex.name] || 0, setScore(set));
  }
  return out;
});

export const STALL_SESSIONS = 3;

/**
 * Stalled: the last 3 times you did this exercise (before `day`), none beat the best from before
 * them. Needs 4 sessions of it. Building back up after dropping the weight isn't a stall.
 */
export function isStalled(training, name, day = dayKey()) {
  const all = sessionDays(training)
    .filter((d) => d < day)
    .map((d) => setsOf(training.sessions[d], name))
    .filter((sets) => sets.length)
    .map((sets) => Math.max(...sets.map(setScore)));
  // Workouts that were only ticked say nothing about the weight.
  const tops = all.some(isKgScore) ? all.filter(isKgScore) : all;
  if (tops.length < STALL_SESSIONS + 1) return false;
  const before = Math.max(...tops.slice(0, -STALL_SESSIONS));
  const recent = tops.slice(-STALL_SESSIONS);
  return Math.max(...recent) <= before && recent[STALL_SESSIONS - 1] <= recent[0];
}

/** What to change when a lift has stalled. */
export const STALL_TIPS = [
  'Eat and sleep first: a stall is usually food or sleep.',
  'Drop the weight by 10% and build back up over 2–3 weeks.',
  'Change the rep range for a month (e.g. 6–8 instead of 8–12), or swap in a similar exercise.',
];

/** Recent sessions with sets, newest first. */
export function recentSessions(training, limit = 8) {
  return sessionDays(training)
    .filter((d) => hasWork(training.sessions[d]))
    .reverse()
    .slice(0, limit);
}

/** Days since the last session with sets (null if never). */
export function daysSinceTraining(training, day = dayKey()) {
  const last = sessionDays(training)
    .filter((d) => d < day && hasWork(training.sessions[d]))
    .pop();
  return last ? daysBetween(last, day) : null;
}

/** Every session with hard sets of an exercise, newest first: [{ day, sets, best }] (best = top set score). */
export function exerciseHistory(training, name) {
  return sessionDays(training)
    .map((d) => {
      const sets = setsOf(training.sessions[d], name);
      return sets.length ? { day: d, sets, best: Math.max(...sets.map(setScore)) } : null;
    })
    .filter(Boolean)
    .reverse();
}
