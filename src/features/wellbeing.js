/**
 * Bad days and support.
 * - A "minimum day" (state.badDays[day] = true) is one per week: only the minimum habits count.
 *   Done, the day is not a miss: no strike, no penalty, the streak just pauses (no multiplier).
 * - A low mood several days in a row points you to people who can help.
 */
import { addDays, dayKey, parseDay } from './dates';
import { PLAN_HABITS, nameKey } from './habitPresets';

export const MINIMUM_HABITS = [PLAN_HABITS.weighIn, PLAN_HABITS.logFood];
export const BAD_DAY_EVERY = 7; // at most one minimum day per 7 days
export const LOW_MOOD = 2; // moods 1–2 are "very low" and "low"
export const LOW_MOOD_DAYS = 3;

export const SUPPORT_LINES = [
  { name: 'National support line', detail: 'Psychologists and nurses, free, 24 h', tel: '1411', show: '1411' },
  { name: 'SNS 24', detail: 'Health line with psychological support, 24 h', tel: '808242424', show: '808 24 24 24' },
  { name: 'SOS Voz Amiga', detail: 'Someone to talk to when you feel alone, every day 15:30 to 00:30', tel: '213544545', show: '213 544 545' },
  { name: '112', detail: 'Emergency: if you are in danger', tel: '112', show: '112' },
];

/** The habits that make a minimum day (falls back to the first core habit). */
export function minimumIds(state) {
  const ids = state.habits.filter((h) => MINIMUM_HABITS.some((n) => nameKey(n) === nameKey(h.name))).map((h) => h.id);
  return ids.length ? ids : (state.program?.coreIds || []).slice(0, 1);
}

/** Their names, for a sentence: "Weigh in and Log food". */
export function minimumNames(state) {
  const ids = minimumIds(state);
  return state.habits
    .filter((h) => ids.includes(h.id))
    .map((h) => h.name)
    .join(' and ');
}

export function minimumDone(state, day) {
  const done = state.completions[day] || [];
  const ids = minimumIds(state);
  return ids.length > 0 && ids.every((id) => done.includes(id));
}

/** A minimum day with the minimum done: it doesn't count as a miss. */
export const isRestDay = (state, day) => !!state.badDays?.[day] && minimumDone(state, day);

/**
 * Vacation mode: state.vacations = [{ from, to }] (to = null while it's on). Vacation days are never
 * judged: nothing is lost, and there are no multipliers or streak bonuses either.
 */
export const isVacation = (state, day) => (state.vacations || []).some((v) => day >= v.from && (!v.to || day <= v.to));

/** The vacation going on now, if any. */
export const currentVacation = (state) => (state.vacations || []).find((v) => !v.to) || null;

/** This many days in a row with nothing in them look like a break (ill, away), not like days that went badly. */
export const AWAY_DAYS = 3;

/**
 * The days you were away, just before you came back: { from, to, days }, or null when there's nothing to ask.
 * It is asked for up to 3 days, until prefs.awayAnswered says how that break counted.
 */
export function awayGap(state, today = dayKey()) {
  const back = (n) => dayKey(addDays(parseDay(today), -n));
  const start = state.program?.judgeFrom || today;
  const empty = (d) =>
    d > start &&
    !isVacation(state, d) &&
    !state.completions[d]?.length &&
    !state.journal[d] &&
    !state.training?.sessions?.[d] &&
    !state.nutrition?.diary?.[d]?.length;
  let end = 1;
  while (end <= 3 && !empty(back(end))) end += 1;
  if (end > 3) return null;
  let days = 0;
  while (empty(back(end + days))) days += 1;
  const to = back(end);
  return days >= AWAY_DAYS && state.prefs?.awayAnswered !== to ? { from: back(end + days - 1), to, days } : null;
}

/** Whether a minimum day can be used on `day`, and if not, in how many days. */
export function badDayAvailable(state, day = dayKey()) {
  for (let i = 1; i < BAD_DAY_EVERY; i += 1) {
    if (state.badDays?.[dayKey(addDays(parseDay(day), -i))]) return { ok: false, inDays: BAD_DAY_EVERY - i };
  }
  return { ok: true, inDays: 0 };
}

/** Days in a row (ending today or yesterday) with a reviewed mood of 1–2. */
export function lowMoodDays(state, today = dayKey()) {
  const low = (d) => {
    const m = state.journal[d]?.mood;
    return m > 0 && m <= LOW_MOOD;
  };
  let d = parseDay(today);
  if (!low(today)) d = addDays(d, -1);
  let n = 0;
  while (low(dayKey(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}
