/** A training day that went by without a workout: which day instead? Only while the week can't be made up on your usual days. */
import { parseDay, shiftDay } from './dates';
import { usualTrainingDays } from './remindersConfig';
import { daysSinceTraining, hasWork, sessionsPerWeek, weekVolume } from './training';
import { isVacation } from './wellbeing';

const CHOICES = 3;
// From Friday to Monday is three days, and a week that goes well.
const QUIET_DAYS = 3;

/**
 * { missed (the day, or null when you have no usual days yet), since (days since the last workout), days (to choose
 * from, this week) }, or null when there's nothing to ask: you have trained since, you chose a day that is still to
 * come (training.makeup), or a new week began.
 */
export function missedWorkout(state, today) {
  const { training } = state;
  const { sessions, from } = weekVolume(training, today);
  const open = sessionsPerWeek(training) - sessions;
  const trained = (d) => hasWork(training.sessions[d]);
  const makeup = training.makeup || '';
  const sunday = shiftDay(from, 6);
  if (open <= 0 || trained(today) || isVacation(state, today) || (makeup >= today && makeup <= sunday)) return null;

  const week = Array.from({ length: 7 }, (_, i) => shiftDay(from, i));
  const usual = usualTrainingDays(state, today);
  const isUsual = (d) => !!usual?.has(parseDay(d).getDay());
  const ahead = week.filter((d) => d >= today);
  // Trained since: that is over.
  const gone = week.filter((d) => d < today && !week.some((x) => x >= d && x < today && trained(x)));
  const missed = gone.filter((d) => (isUsual(d) || d === makeup) && !isVacation(state, d)).pop() ?? null;
  const since = daysSinceTraining(training, today);
  if (missed ? ahead.filter(isUsual).length >= open : usual || since == null || since <= Math.max(QUIET_DAYS, Math.ceil(7 / sessionsPerWeek(training)))) return null;
  const days = ahead.filter((d) => !isUsual(d)).slice(0, CHOICES);
  return days.length ? { missed, since, days } : null;
}
