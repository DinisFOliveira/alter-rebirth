/**
 * A program's workout as it fits today. What loads a joint that hurts is swapped for something that doesn't, and
 * short on time only the first lifts stay. The program never changes: the session itself remembers what was only
 * for today, `for` (the exercise this one stands in for), `spared` (left out because it hurts) and `left` (no time),
 * so nothing is offered to be kept (sessionDiffers) and the targets of next time stay right (weeksOff).
 *
 * training.hurts = { joint: { from, until, also?: [names you said it of], physio?: it still hurt after two weeks } }
 */
import { byCommon } from './common';
import { dayKey, shiftDay } from './dates';
import { EXERCISES, JOINTS, loadsJoint, sameMove } from './exercises';
import { exerciseInfo, isDone, isWork, makeSession, newExercise } from './training';

/** The times to choose from when there isn't enough of it, in minutes. */
const SHORT = [45, 30];
const SET_SECONDS = 40; // doing one set, and getting to the next machine after the last

/** Rest between sets of an exercise, in seconds: what you last changed it to, or the library's. */
export const restOf = (training, name) => training?.rests?.[name] ?? exerciseInfo(name, training).rest;

const minutesOf = (training, ex) => (ex.planned * (restOf(training, ex.name) + SET_SECONDS)) / 60;

/** An exercise with the last note you left on it: a note stays until you change it ('' took it away). */
export function withNote(training, ex) {
  const { note: _, ...bare } = ex;
  const sessions = training?.sessions || {};
  for (const day of Object.keys(sessions).sort().reverse()) {
    const before = sessions[day].exercises.find((e) => e.name === ex.name && e.note != null);
    if (before) return before.note ? { ...bare, note: before.note } : bare;
  }
  return bare;
}

// ---------- When something hurts ----------

const HURT_DAYS = 14;

/** The joint that hurts and that an exercise loads, or null. */
export const hurtBy = (training, ex) =>
  Object.keys(training?.hurts || {}).find((j) => training.hurts[j]?.also?.includes(ex.name) || loadsJoint(j, ex.name, exerciseInfo(ex.name, training, ex).muscle)) ?? null;

/** Two weeks went by: the joint to ask about, or null. It is asked once. */
export const hurtToAsk = (training, today = dayKey()) => Object.keys(training?.hurts || {}).find((j) => JOINTS[j] && !training.hurts[j]?.physio && !(training.hurts[j]?.until > today)) ?? null;

// Not something to learn from an app that swaps it in by itself: only for who does them already.
const TRICKY = ['Good morning', 'Deadlift', 'Kettlebell swing', 'Nordic curl', 'Ab wheel rollout', 'Upright row', 'Pike push-up', 'Sumo deadlift', 'Stiff-leg deadlift', 'Rack pull', 'Push press', 'Pendlay row', 'Box squat', 'Sissy squat', 'Glute-ham raise', 'Decline push-up',
  'Archer push-up', 'Pseudo planche push-up', 'One-arm push-up', 'Straight-bar dip', 'Ring dip', 'Scapular pull-up', 'Negative pull-up', 'Band-assisted pull-up', 'Chest-to-bar pull-up', 'Archer pull-up', 'Muscle-up', 'Tuck front lever', 'Front lever', 'Tuck front lever row', 'Elevated pike push-up', 'Wall handstand', 'Handstand', 'Handstand push-up', 'Tuck planche', 'Ring curl', 'Bodyweight triceps extension', 'Assisted pistol squat', 'Pistol squat', 'Jump squat', 'Tuck L-sit', 'L-sit', 'Toes-to-bar', 'Dragon flag'];
const LEGS = ['quads', 'hams'];
// Listed as a cable exercise, but at home it's a dumbbell: it says nothing about the machines you have.
const ANYWHERE = 'Overhead triceps extension';

/**
 * What to do instead of an exercise: the same movement, or else the same muscle (for legs, the other half of them),
 * that loads nothing that hurts, with the equipment your program uses. One you have done before comes first.
 */
function standIn(training, program, ex, taken, known) {
  const { muscle, equip } = exerciseInfo(ex.name, training, ex);
  const used = new Set((program?.days || []).flatMap((d) => d.exercises.filter((e) => e.name !== ANYWHERE).map((e) => EXERCISES[e.name]?.equip)));
  const gym = !used.size || ['barbell', 'machine', 'cable'].some((e) => used.has(e));
  const rank = (name) => {
    const other = EXERCISES[name].muscle;
    if (sameMove(name, ex.name)) return 0;
    // A curl is no replacement for a triceps exercise, though both are arms.
    if (other === muscle) return muscle === 'arms' ? null : 1;
    return LEGS.includes(muscle) && LEGS.includes(other) ? 2 : null;
  };
  // Two rows in a workout are normal; a second fly or a third deadlift isn't worth doing just to fill the place.
  const crowded = (name) => rank(name) > 0 && muscle !== 'back' && [...taken].some((x) => sameMove(x, name));
  const order = (name) => rank(name) * 4 + (known.has(name) ? 0 : 2) + (EXERCISES[name].equip === equip ? 0 : 1);
  const fits = (name) => {
    const needs = EXERCISES[name].equip;
    return rank(name) != null && !taken.has(name) && !crowded(name) && (gym || needs === 'bodyweight' || used.has(needs)) && (known.has(name) || !TRICKY.includes(name)) && !hurtBy(training, { name });
  };
  return Object.keys(EXERCISES).filter(fits).sort((a, b) => order(a) - order(b) || byCommon(a, b))[0] ?? null;
}

/** A workout's exercises without what hurts: { exercises, spared (the ones with nothing to do instead) }. Sets already done stay. */
function eased(training, program, exercises) {
  if (!Object.keys(training?.hurts || {}).length) return { exercises, spared: [] };
  const taken = new Set(exercises.map((e) => e.name));
  const known = new Set(Object.values(training.sessions || {}).flatMap((s) => s.exercises.map((e) => e.name)));
  const spared = [];
  const list = exercises.flatMap((ex) => {
    const open = ex.sets.filter((s) => !isDone(s) && s.type !== 'warmup').length;
    if (!open || !hurtBy(training, ex)) return [ex];
    const kept = ex.sets.some(isWork) ? [{ ...ex, sets: ex.sets.filter(isDone) }] : [];
    const planned = ex.for ?? ex.name;
    const name = standIn(training, program, ex, taken, known);
    if (!name) {
      if (!kept.length) spared.push(planned);
      return kept;
    }
    taken.add(name);
    return [...kept, withNote(training, { ...newExercise(name, open, [...EXERCISES[name].reps]), for: planned })];
  });
  return { exercises: list, spared };
}

const withSpared = (session, spared) => (spared.length ? { ...session, spared: [...new Set([...(session.spared || []), ...spared])] } : session);

/** "It hurts", said of an exercise: for two weeks what loads that joint sits out, starting with what is left of the workout on `day`. */
export function withHurt(training, program, day, joint, name) {
  const was = training.hurts?.[joint];
  const also = was?.also || [];
  const more = loadsJoint(joint, name, exerciseInfo(name, training).muscle) || also.includes(name) ? also : [...also, name];
  const hurt = { from: was?.from ?? day, until: shiftDay(day, HURT_DAYS), ...(more.length ? { also: more } : {}) };
  const next = { ...training, hurts: { ...training.hurts, [joint]: hurt } };
  const session = training.sessions[day];
  if (!session || session.finished) return next;
  const { exercises, spared } = eased(next, program, session.exercises);
  return { ...next, sessions: { ...training.sessions, [day]: withSpared({ ...session, exercises }, spared) } };
}

/** It's fine again: its exercises are back from the next workout on. */
export function withoutHurt(training, joint) {
  const hurts = { ...training.hurts };
  delete hurts[joint];
  return { ...training, hurts };
}

// ---------- The workout of today ----------

function fitted(training, program, dayId, minutes) {
  const session = makeSession(program, dayId);
  const { exercises, spared } = eased(training, program, session.exercises);
  let total = 0;
  const over = minutes ? exercises.findIndex((ex) => (total += minutesOf(training, ex)) > minutes) : -1;
  // Whole exercises, never fewer sets: with fewer it would look like every set went well, and the weight would go up too soon.
  const n = over < 0 ? exercises.length : Math.max(1, over);
  const fit = withSpared({ ...session, exercises: exercises.slice(0, n) }, spared);
  return n < exercises.length ? { ...fit, short: minutes, left: exercises.slice(n).map((ex) => ex.for ?? ex.name) } : fit;
}

/** The session for a workout of your program (or an empty one, with no day), as it fits today. `minutes`: all the time you have. */
export function todaysWorkout(training, program, dayId, minutes = null) {
  const session = fitted(training, program, dayId, minutes);
  return { ...session, exercises: session.exercises.map((ex) => withNote(training, ex)) };
}

/** The times that would make a workout shorter: none when it is short already. */
export function shortTimes(training, program, dayId) {
  const sizes = [null, ...SHORT].map((m) => fitted(training, program, dayId, m).exercises.length);
  return SHORT.filter((_, i) => sizes[i + 1] < sizes[i]);
}
