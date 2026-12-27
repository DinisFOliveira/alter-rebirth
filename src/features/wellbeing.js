/**
 * Bad days, time off and support.
 * - A "minimum day" (state.badDays[day] = { ids }, or true in older ones) is one per week: only the minimum habits count.
 *   Done, the day is not a miss: no strike, no penalty, the streak just pauses (no multiplier).
 * - A low mood several days in a row points you to people who can help.
 */
import { addDays, dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { PLAN_HABITS, isWeekly, nameKey } from './habitPresets';
import { isPaused } from './pauses';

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

/**
 * The habits that make a minimum day (falls back to the first core habit). A rough day keeps the ones it had when you
 * said so. The older ones didn't, so a habit you had never done by then doesn't count: you added it later. One that is
 * off isn't in the list to be done, and one counted by the week can't decide a day. What you did counts, off or deleted since.
 */
export function minimumIds(state, day = dayKey()) {
  const past = day < dayKey();
  const did = (id) => !!state.completions[day]?.includes(id);
  const on = (id) => did(id) || !isPaused(state, id, day);
  const kept = (state.badDays?.[day]?.ids || []).filter((id) => on(id) && (past || did(id) || state.habits.some((h) => h.id === id)));
  if (kept.length) return kept;
  const had = (id) => !past || Object.keys(state.completions).some((d) => d <= day && state.completions[d].includes(id));
  const ids = state.habits.filter((h) => MINIMUM_HABITS.some((n) => nameKey(n) === nameKey(h.name)) && had(h.id) && on(h.id) && (past || !isWeekly(h))).map((h) => h.id);
  return ids.length ? ids : (state.program?.coreIds || []).filter(on).slice(0, 1);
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
  const ids = minimumIds(state, day);
  return ids.length > 0 && ids.every((id) => done.includes(id));
}

/** A minimum day with the minimum done: it doesn't count as a miss. */
export const isRestDay = (state, day) => !!state.badDays?.[day] && minimumDone(state, day);

/**
 * Time off: state.vacations = [{ from, to, why, ids }], both days in it, and it ends by itself. On holiday or ill no day
 * is judged: nothing is lost, and there are no multipliers or streak bonuses either. In exams days are judged by `ids`
 * alone, the few core habits you keep (see coreFor in program.js). Older ones have no `why`, and no `to` while they are on.
 */
export const TIME_OFF = [
  { key: 'holiday', icon: '🏖️', name: 'Holiday', days: 7 },
  { key: 'ill', icon: '🤒', name: 'Ill', days: 3 },
  { key: 'exams', icon: '📚', name: 'Exams', days: 14 },
];
export const MAX_TIME_OFF = 60; // days: longer than that is no break, it's another plan

const covers = (v, day) => day >= v.from && (!v.to || day <= v.to);

/** A day that isn't judged: a holiday, or you were ill. */
export const isVacation = (state, day) => (state.vacations || []).some((v) => v.why !== 'exams' && covers(v, day));

/** The exams a day is in, if any. A holiday in the middle of them comes first. */
export const examsOn = (state, day) => (isVacation(state, day) ? null : (state.vacations || []).find((v) => v.why === 'exams' && covers(v, day)) || null);

/** The time off going on or, without one, the next: { from, to, why }, or null. */
export function timeOffNow(state, today = dayKey()) {
  const [next] = (state.vacations || []).filter((v) => !v.to || v.to >= today).sort((a, b) => (a.from < b.from ? -1 : 1));
  return next ? { ...next, why: next.why || 'holiday' } : null;
}

/** How many days of [from, to) you had said would be off. A break told about afterwards isn't in it, nor one from before there were reasons. */
export function daysOff(state, from, to) {
  const said = (state.vacations || []).filter((v) => v.why && v.why !== 'exams');
  let n = 0;
  if (said.length) for (let d = from; d < to; d = shiftDay(d, 1)) if (said.some((v) => covers(v, d))) n += 1;
  return n;
}

/** state.vacations without what is off from today on: the days gone by keep it. */
export const withoutTimeOff = (state, today) =>
  (state.vacations || []).filter((v) => v.from < today).map((v) => (v.to && v.to < today ? v : { ...v, to: shiftDay(today, -1) }));

/** With this time off instead of the one on now or still to come. It never reaches back: a day that is over was judged already. */
export function withTimeOff(state, { from, to, why }, today) {
  const start = from < today ? today : from;
  const last = shiftDay(start, MAX_TIME_OFF - 1);
  const end = !to || to > last ? last : to < start ? start : to;
  const past = withoutTimeOff(state, today);
  // The one on now, with another end, goes on as the same one.
  const same = start === today ? past.find((v) => v.why === why && v.to === shiftDay(today, -1)) : null;
  if (same) return past.map((v) => (v === same ? { ...v, to: end } : v));
  return [...past, { from: start, to: end, why, ...(why === 'exams' ? { ids: examIds(state, today) } : {}) }];
}

const EXAM_HABITS = [...MINIMUM_HABITS, 'Study'].map(nameKey);

/** The core habits that still count in exams: the minimum ones and Study or, with none of them in your core, the one you do most. */
export function examIds(state, today) {
  const core = (state.program?.coreIds || []).map((id) => state.habits.find((h) => h.id === id)).filter(Boolean);
  const few = core.filter((h) => EXAM_HABITS.includes(nameKey(h.name)));
  if (few.length || !core.length) return few.map((h) => h.id);
  const times = (h) => Array.from({ length: 28 }, (_, i) => shiftDay(today, -1 - i)).filter((d) => state.completions[d]?.includes(h.id)).length;
  return [core.reduce((a, b) => (times(b) > times(a) ? b : a)).id];
}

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

/** Whether a minimum day can be used on `day`, and if not, in how many days. For yesterday, today counts too: never two in a week. */
export function badDayAvailable(state, day = dayKey()) {
  const near = Object.keys(state.badDays || {}).filter((d) => d !== day && state.badDays[d] && Math.abs(daysBetween(d, day)) < BAD_DAY_EVERY);
  return near.length ? { ok: false, inDays: BAD_DAY_EVERY - daysBetween(near.sort().pop(), day) } : { ok: true, inDays: 0 };
}

/** state.badDays with a day called rough, or taken back. The habits it asks for stay with it. */
export function withBadDay(state, day, on) {
  const badDays = { ...state.badDays };
  delete badDays[day];
  if (on && badDayAvailable(state, day).ok) badDays[day] = { ids: minimumIds({ ...state, badDays }, day) };
  return badDays;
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
