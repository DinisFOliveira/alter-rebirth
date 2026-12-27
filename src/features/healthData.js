/**
 * What goes to and from Apple Health, worked out from the app's state. Nothing here talks to Health:
 * see health.js for that.
 */
import { fmtDuration, minutesBetween, nowHHMM, toMin } from './clock';
import { addDays, dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { PLAN_HABITS, nameKey } from './habitPresets';
import { goalOf, isAvoiding, kindOf, stepGoal } from './habitGoals';
import { minutesOf } from './habitTimers';
import { dayDiary } from './nutrition';
import { shortDate } from './plan';
import { isCounted } from './habitWeek';
import { HEALTH } from './phone';
import { isWeekly } from './store';
import { sessionName } from './training';
import { habitWater, isWaterHabit, litres, NO_COUNTS, waterElsewhere, waterGoal } from './water';

export { stepGoal, waterGoal };

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

/** The last `n` days up to today, newest first. */
export const lastDays = (today, n) => Array.from({ length: n }, (_, i) => dayKey(addDays(parseDay(today), -i)));

/** Start of a day, and its end or now, in ms. */
export function dayRange(day, now = Date.now()) {
  const start = parseDay(day);
  start.setHours(0, 0, 0, 0);
  const next = new Date(start);
  next.setDate(next.getDate() + 1);
  return { from: start.getTime(), to: Math.min(next.getTime(), now) };
}

/** The first weigh-in of each day (the morning one), to 0.1 kg like the app: { day: kg }. */
export function weightsByDay(samples) {
  const out = {};
  for (const { at, kg } of samples) {
    const day = dayKey(new Date(at));
    if (out[day] == null && kg >= 30 && kg <= 300) out[day] = Math.round(kg * 10) / 10;
  }
  return out;
}

/** Days between two scans: the plan reads them every two weeks, and a scale's daily guesses would only add noise. */
const SCAN_GAP = 14;

/**
 * Body fat readings that count as an InBody result: [{ day, fatPct, weight }]. Never within two weeks of a scan
 * you already have, never without a weigh-in that day, and never one from `seen` (days brought in before,
 * so a deleted one stays deleted).
 */
export function scansToAdd(samples, { weights, inbody, seen = [], from }) {
  const have = inbody.map((m) => m.day);
  const out = [];
  for (const { at, pct } of samples) {
    const day = dayKey(new Date(at));
    const weight = weights[day];
    if (day < from || weight == null || pct < 3 || pct > 60 || seen.includes(day)) continue;
    if ([...have, ...out.map((m) => m.day)].some((d) => Math.abs(daysBetween(d, day)) < SCAN_GAP)) continue;
    out.push({ day, fatPct: Math.round(pct * 10) / 10, weight });
  }
  return out;
}

const awakeMax = 90 * MIN; // awake for longer than this ends the night
const nightMin = 3 * HOUR; // shorter than this is a nap

/** Joins stretches into blocks: [{ start, end, zone }]. Stretches from the watch and the iPhone may overlap. */
function blocks(samples) {
  const out = [];
  for (const { start, end, zone } of [...samples].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && start - last.end <= awakeMax) last.end = Math.max(last.end, end);
    else out.push({ start, end, zone });
  }
  return out;
}

/** The clock on the wall where you slept (`zone`: minutes east of UTC, when Health noted it), so a trip doesn't move the nights before it. */
const wallClock = (ms, zone) => new Date(zone == null ? ms : ms + (zone + new Date(ms).getTimezoneOffset()) * MIN);

/** The longest block that ended on each day; naps don't count. */
function nights(samples) {
  const out = {};
  for (const b of blocks(samples)) {
    const day = dayKey(wallClock(b.end, b.zone));
    const long = b.end - b.start;
    if (long >= nightMin && long < 20 * HOUR && !(out[day] && out[day].end - out[day].start >= long)) out[day] = b;
  }
  return out;
}

/** Nights by the day you woke up: { day: { bed, wake, from: 'health' } }. Time in bed only counts without sleep data. */
export function sleepByDay(samples) {
  const found = { ...nights(samples.filter((s) => !s.asleep)), ...nights(samples.filter((s) => s.asleep)) };
  const time = (ms, zone) => nowHHMM(wallClock(ms, zone));
  return Object.fromEntries(Object.entries(found).map(([day, b]) => [day, { bed: time(b.start, b.zone), wake: time(b.end, b.zone), from: 'health' }]));
}

const NIGHT_SETTLES = 3; // days: the watch hands a night over in pieces, and late

/**
 * The nights to bring in, out of `found` (see sleepByDay), for the days in `days` (today first). Yours stay, and one
 * from Health only changes while it may still be arriving: later the same night can only come back cut short.
 */
export function nightsToAdd(found, have = {}, days) {
  const settling = new Set(days.slice(0, NIGHT_SETTLES));
  const out = {};
  for (const day of days) {
    const night = found[day];
    const mine = have[day];
    if (!night) continue;
    if (!mine || (settling.has(day) && mine.from === 'health' && (mine.bed !== night.bed || mine.wake !== night.wake))) out[day] = night;
  }
  return out;
}

/** Minutes in some stretches ({ start, end, and `minutes` when there were pauses }). What two apps recorded at the same time counts once. */
export function minutesIn(stretches) {
  let until = 0;
  let total = 0;
  for (const { start, end, minutes } of [...stretches].sort((a, b) => a.start - b.start)) {
    const fresh = end - Math.max(start, until);
    if (fresh <= 0) continue;
    total += (minutes ?? (end - start) / MIN) * (fresh / (end - start));
    until = end;
  }
  return total;
}

/**
 * What today adds up to: { day, steps, water, elsewhere, strength, cardio, stretch, mindful, daylight }, water in ml and
 * the rest in minutes. `water` has the app's own in it, `elsewhere` doesn't. What Health didn't answer (null) stays as it was.
 */
export function todayCounts({ steps, water, workouts, mindful, daylight }, { today, own = 0, before }) {
  const { from } = dayRange(today);
  const was = before?.day === today ? { ...NO_COUNTS, ...before } : NO_COUNTS;
  const ended = (list) => list.filter((x) => x.end >= from);
  const trained = (kind) => (workouts ? Math.round(minutesIn(ended(workouts).filter((w) => w[kind]))) : was[kind]);
  const elsewhere = water ? Math.round(water.filter((w) => w.at >= from).reduce((n, w) => n + w.ml, 0)) : waterElsewhere(was, today);
  return {
    day: today,
    steps: steps ? Math.round(steps.total) : was.steps,
    water: elsewhere + own,
    elsewhere,
    strength: trained('strength'),
    cardio: trained('cardio'),
    stretch: trained('stretch'),
    mindful: mindful ? Math.round(minutesIn(ended(mindful))) : was.mindful,
    daylight: daylight ? Math.round(daylight.total) : was.daylight,
  };
}

const newest = (list, at) => list?.reduce((a, b) => (!a || b[at] >= a[at] ? b : a), null);

/** The newest thing of each kind Health gave us: { kind: { at, text } }. Kinds with nothing are left out. */
export function lastCame({ weights, fat, nights, steps, water, workouts, mindful, daylight }, today) {
  const { from } = dayRange(today);
  const out = {};
  const put = (kind, at, text) => {
    if (at) out[kind] = { at, text };
  };
  const weight = newest(weights, 'at');
  put('weight', weight?.at, weight && `${Math.round(weight.kg * 10) / 10} kg`);
  const scan = newest(fat, 'at');
  put('fat', scan?.at, scan && `${Math.round(scan.pct * 10) / 10}%`);
  const day = Object.keys(nights || {}).sort().pop();
  if (day) put('sleep', parseDay(day).getTime() + toMin(nights[day].wake) * MIN, fmtDuration(minutesBetween(nights[day].bed, nights[day].wake)));
  put('steps', steps?.at, steps?.at >= from ? Math.round(steps.total).toLocaleString('en-US') : '');
  const sip = newest(water, 'at');
  // The whole day's, up to the newest one.
  put('water', sip?.at, sip && litres(water.filter((w) => w.at >= dayRange(dayKey(new Date(sip.at))).from).reduce((n, w) => n + w.ml, 0)));
  const workout = newest(workouts, 'end');
  put('workout', workout?.end, workout && `${Math.round(workout.minutes)} min${workout.kcal > 0 ? ` · ${Math.round(workout.kcal)} kcal` : ', no kcal'}`);
  const calm = newest(mindful, 'end');
  put('mindful', calm?.end, calm && `${Math.max(1, Math.round((calm.end - calm.start) / MIN))} min`);
  put('daylight', daylight?.at, daylight?.at >= from ? `${Math.round(daylight.total)} min` : '');
  return out;
}

/** The newest day whose data was saved in Health, from what was sent ({ day: value }), or null. Only the day is known, not the hour. */
export const lastSaved = (sent) =>
  Object.keys(sent || {})
    .filter((d) => sent[d])
    .sort()
    .pop() ?? null;

/** "04:09", "Yesterday", "12 Dec". */
export function whenCame(at, now) {
  const day = dayKey(new Date(at));
  const today = dayKey(now);
  return day === today ? nowHHMM(new Date(at)) : day === shiftDay(today, -1) ? 'Yesterday' : shortDate(day);
}

const WORKOUT_MIN = 20; // a shorter workout doesn't tick Gym

/** Habits other apps and the watch measure in minutes: which count, and how it reads. */
const TIMED = [
  { count: 'strength', says: 'training', is: (name) => nameKey(name) === nameKey(PLAN_HABITS.gym) || /\b(gym|weights|strength|lifting)\b/i.test(name), min: WORKOUT_MIN },
  { count: 'cardio', says: 'cardio', is: (name) => /\b(cardio|run|running|jog|cycling|bike ride|swim|swimming)\b/i.test(name), min: 20 },
  { count: 'stretch', says: 'stretching', is: (name) => /\b(stretch|stretching|yoga|pilates|mobility)\b/i.test(name), min: 5 },
  { count: 'mindful', says: 'mindfulness', is: (name) => /\b(meditate|meditation|breathe|breathing|mindfulness)\b/i.test(name), min: 5 },
  { count: 'daylight', says: 'daylight', is: (name) => /\b(sunlight|daylight|get outside|outside)\b/i.test(name), min: 10 },
];

/** About the gym or a run without being it: "Wash gym clothes", "Pack my running shoes", "Phone outside the bedroom". */
const AROUND_IT = /^(?:wash|pack|clean|plan|prep|prepare|lay|log|book|buy|watch|check|pay|cancel)\b|\b(?:clothes|kit|bag|gear|shoes|errands?|membership|phone|screens?|plants?|photos?)\b/i;

/** { count, says, min }: the minutes Health must count to tick a habit, or null for habits it can't measure. */
export function minuteGoal(habit) {
  const name = habit.name || '';
  const found = isAvoiding(habit) || AROUND_IT.test(name) ? null : TIMED.find((t) => t.is(name));
  return found ? { count: found.count, says: found.says, min: minutesOf(habit) || found.min } : null;
}

/** What Health counted today for a habit it measures: "6,240 steps", "1.75 L of water", "42 min of training". Null for the rest. */
export function countedToday(habit, counts, today) {
  if (counts?.day !== today) return null;
  // Nothing yet, or not measured at all: nothing to show.
  if (kindOf(habit) === 'steps') return counts.steps ? `${counts.steps.toLocaleString('en-US')} steps` : null;
  if (isWaterHabit(habit)) return counts.water ? `${litres(counts.water)} of water` : null;
  const timed = minuteGoal(habit);
  const minutes = Math.floor((timed && counts[timed.count]) || 0);
  return minutes ? `${minutes} min of ${timed.says}` : null;
}

/** Today's habits that what Health counted completes, ticked or not. */
export function reachedIds(state, counts) {
  const reached = (goal, n) => goal != null && n >= goal;
  const timed = (h) => {
    const goal = minuteGoal(h);
    return !!goal && counts[goal.count] >= goal.min;
  };
  const drunk = (h) => isWaterHabit(h) && reached(habitWater(state, h), counts.water);
  return state.habits.filter((h) => (!isWeekly(h) || isCounted(h)) && ((kindOf(h) === 'steps' && reached(goalOf(state, h).value, counts.steps)) || drunk(h) || timed(h))).map((h) => h.id);
}

/** The ones that aren't ticked yet. */
export const countedDone = (state, today, counts) => reachedIds(state, counts).filter((id) => !state.completions[today]?.includes(id));

const HANDS_FREE = ['cardio', 'daylight']; // the watch notes these; the rest have a countdown or a workout here

/** What you just did by hand and Health could do from now on, as an offer to connect it, or null. */
export function handmade(before, after, day) {
  if (after.sleep?.[day] && !before.sleep?.[day]) return `${HEALTH} can log your nights for you`;
  const typed = (s) => s.nutrition?.exercise?.[day]?.length || 0;
  if (typed(after) > typed(before)) return `${HEALTH} can bring your watch’s workouts here`;
  const had = before.completions[day] || [];
  const ticked = (after.completions[day] || []).filter((id) => !had.includes(id));
  const habit = after.habits.find((h) => ticked.includes(h.id) && (!isWeekly(h) || isCounted(h)) && (kindOf(h) === 'steps' || HANDS_FREE.includes(minuteGoal(h)?.count)));
  return habit ? `${HEALTH} can tick "${habit.name}" for you` : null;
}

/** A day's food totals to save, or null for a day with nothing logged. */
export function foodToSave(state, day) {
  const { totals, count } = dayDiary(state, day);
  if (!count) return null;
  const r = (n) => Math.round((n || 0) * 10) / 10;
  return { kcal: r(totals.kcal), protein: r(totals.protein), carbs: r(totals.carbs), fat: r(totals.fat) };
}

/** The mood of a day's review for Health, from -1 to 1, or null. */
export function moodToSave(state, day) {
  const mood = state.journal?.[day]?.mood;
  return mood >= 1 && mood <= 5 ? (mood - 3) / 2 : null;
}

const WATCH_WAIT = 10 * MIN;

/**
 * A finished workout to save, or null when there is none or its times make no sense (logged later). Undefined just
 * after it ends: the watch may still be about to save its own, and Health would have the same workout twice.
 */
export function workoutToSave(state, day, now = Date.now()) {
  const s = state.training?.sessions?.[day];
  if (s?.finished && now - s.finishedAt < WATCH_WAIT) return undefined;
  if (!s?.finished || !s.startedAt || !s.finishedAt || dayKey(new Date(s.startedAt)) !== day) return null;
  if (s.watch) return null; // the watch's own is there already
  const long = s.finishedAt - s.startedAt;
  if (long < 5 * MIN || long > 5 * HOUR) return null;
  return { from: s.startedAt, to: s.finishedAt, name: sessionName(s) };
}
