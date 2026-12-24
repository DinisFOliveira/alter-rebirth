/**
 * A workout you start on the Apple Watch opens the one here (pure logic). Apple tells no other app that a workout is
 * going on, but an automation in the Shortcuts app can (see WatchTrain.js and modules/alter-shortcuts).
 */
import { addDays, dayKey, parseDay } from './dates';
import { activeProgram, nextDay, recentSessions, workoutDay } from './training';
import { opensWorkout } from './watchWorkout';

const nameOf = (program, id) => program?.days?.find((d) => d.id === id)?.name ?? 'Workout';

/**
 * What to open for a start at `at`: { day, dayId, name, logKg }, or null when it is old, that day has its workout, or
 * the one from before midnight is still going.
 */
export function startedOnWatch(training, at, now = Date.now()) {
  const day = dayKey(new Date(at));
  if (workoutDay(training, at) !== day || !opensWorkout(training, day, at, now)) return null;
  const program = activeProgram(training);
  const dayId = nextDay(training, program, day);
  const last = recentSessions(training, 1)[0];
  return { day, dayId, name: nameOf(program, dayId), logKg: !last || training.sessions[last].logKg !== false };
}

/** What the iPhone says while the app is closed: the workout that comes next, and the day that already has one (`busy`). */
export function nextUp(training, today) {
  const program = activeProgram(training);
  const busy = training.sessions[today] ? today : null;
  return { name: nameOf(program, nextDay(training, program, busy ? dayKey(addDays(parseDay(today), 1)) : today)), busy };
}
