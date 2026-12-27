/**
 * The body plan: build, cut, maintain.
 *
 * The year plan (the default): every cycle starts on 1 September (the first one on
 * plan.firstStart), the cut always ends on 31 May and maintenance runs 1 June to 31 August. The cut
 * start moves with the fat gained while building, measured with InBody.
 *
 * Your own plan (plan.kind 'custom', made with an AI in Settings → Your plan, see planImport.js):
 * phases in order from plan.firstStart, each with its own days, calories, protein and weekly
 * rate. Before it starts and after it ends you eat at maintenance.
 *
 * All the maths the plan describes lives here, so the screens only show results.
 */
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { perObject } from './memo';
import { daysOff } from './wellbeing';

export const KCAL_PER_KG = 7700;
/** Fat lost per week in the cut: 0.325 kg/week, about 90% of it fat. */
export const CUT_FAT_PER_WEEK = 0.29;
export const MAX_WEEKLY_CHANGE = 150;
/** The least any plan asks you to eat, in kcal a day. */
export const MIN_KCAL = { male: 1500, female: 1200 };
/** How far all the Monday changes together can take you from maintenance plus the phase's own change. */
const MAX_DRIFT = 600;
const FREEZE_DAYS = 14;
/** Days off in the week behind a Monday from which it changes nothing: that week says little about the plan. */
const OFF_WEEK = 3;

export const PHASE_INFO = {
  build: {
    key: 'build',
    name: 'Build',
    color: '#5CA8FF',
    adjust: 500,
    proteinPerKg: 2.2,
    range: [0.4, 0.5],
    desc: 'Eat in a surplus and train hard to add muscle.',
  },
  cut: {
    key: 'cut',
    name: 'Cut',
    color: '#FF7A59',
    adjust: -360,
    proteinPerKg: 2.3,
    range: [-0.4, -0.25],
    desc: 'Lose the fat from the build and keep your strength. Keep taking creatine.',
  },
  maintain: {
    key: 'maintain',
    name: 'Maintain',
    color: '#2BD9A6',
    adjust: 0,
    proteinPerKg: 2.0,
    range: [-0.1, 0.1],
    desc: 'Hold your shape through the summer at maintenance calories.',
  },
};

/** Example numbers to start from: yours go in the Year plan sheet and stay on the phone. */
export const DEFAULT_PLAN = {
  firstStart: '2026-12-01',
  startWeight: 70,
  startFatPct: 18,
  heightCm: 175,
  age: 25,
  maintenance: 2600, // basal ~1674 kcal × 1.55 (see estimatedMaintenance), until measured
  targetFatPct: 12, // for information only
  cutStarts: {}, // { [cycleKey]: 'YYYY-MM-DD' } once the cut has been started
};

export const EMPTY_BODY = { weights: {}, food: {}, inbody: [] };

/** Activity factor for 4 gym days a week. */
export const ACTIVITY = 1.55;

/** The plan's activity factor: from your training days in your own plan, else 4 gym days a week. */
export const activityOf = (plan) => plan.activityFactor ?? ACTIVITY;

/** Basal calories (Mifflin–St Jeor) from the plan's starting numbers. */
export function basalKcal(plan) {
  return Math.round(10 * plan.startWeight + 6.25 * plan.heightCm - 5 * plan.age + (plan.sex === 'female' ? -161 : 5));
}

export const minKcal = (plan) => MIN_KCAL[plan.sex] ?? MIN_KCAL.male;
/** As low as the Mondays can take a plan: what the body burns at rest. */
const lowestKcal = (plan) => Math.max(minKcal(plan), Math.round(basalKcal(plan) / 10) * 10);
/** What a phase asks for before any Monday change. */
const phaseKcal = (plan, maintenance, info) => Math.max(minKcal(plan), Math.round((maintenance + info.adjust) / 10) * 10);

/** Maintenance estimate from the starting numbers, rounded to 10 kcal. */
export const estimatedMaintenance = (plan) => Math.round((basalKcal(plan) * activityOf(plan)) / 10) * 10;

// ---------- Small helpers ----------

const ymd = (y, m, d) => dayKey(new Date(y, m - 1, d));
const shift = shiftDay;
const minKey = (a, b) => (a < b ? a : b);
const maxKey = (a, b) => (a > b ? a : b);
const round10 = (n) => Math.round(n / 10) * 10;

/** Least-squares slope of points [{ x, y }], or null. */
function slope(points) {
  if (points.length < 2) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const my = points.reduce((s, p) => s + p.y, 0) / points.length;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den ? num / den : null;
}

function quantile(sorted, q) {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/** The Monday closest to a day (Thursday rounds back, Friday forward). */
export function nearestMonday(key) {
  const dow = parseDay(key).getDay(); // 0 = Sunday
  let offset = (1 - dow + 7) % 7;
  if (offset > 3) offset -= 7;
  return shift(key, offset);
}

/** Short date like "29 Mar". */
export function shortDate(key) {
  return parseDay(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ---------- Your own plan ----------

/** A plan made with an AI and imported in Settings → Your plan. */
export const isCustomPlan = (plan) => plan?.kind === 'custom' && Array.isArray(plan.phases) && plan.phases.length > 0;

/** Days in your own plan. */
export const planDays = (plan) => plan.phases.reduce((n, p) => n + p.days, 0);

/** Your own plan as one cycle: from its first day to the day after its last. */
function customCycle(plan) {
  const end = shift(plan.firstStart, planDays(plan));
  return { key: plan.name || 'Your plan', start: plan.firstStart, end, next: end, custom: true };
}

/** The phase of your own plan on a day; maintenance before it starts (pending) and after it ends (after). */
function customPhase(plan, day) {
  const cycle = customCycle(plan);
  if (day < cycle.start) return { key: 'maintain', cycle, since: cycle.start, until: shift(cycle.start, -1), pending: true, index: -1, entry: null };
  let since = cycle.start;
  for (let i = 0; i < plan.phases.length; i += 1) {
    const entry = plan.phases[i];
    const next = shift(since, entry.days);
    if (day < next) return { key: entry.type, cycle, since, until: shift(next, -1), index: i, entry };
    since = next;
  }
  return { key: 'maintain', cycle, since: cycle.end, until: null, after: true, index: plan.phases.length, entry: null };
}

/** Every phase of your own plan with its dates: [{ index, key, since, until, entry }]. */
export function planPhases(plan) {
  let since = plan.firstStart;
  return plan.phases.map((entry, index) => {
    const next = shift(since, entry.days);
    const p = { index, key: entry.type, since, until: shift(next, -1), entry };
    since = next;
    return p;
  });
}

/** A phase's numbers: the standard ones, with your own plan's calories, protein and rate on top. */
export function phaseInfoFor(phase) {
  const info = PHASE_INFO[phase.key];
  const e = phase.entry;
  return e ? { ...info, adjust: e.kcal, proteinPerKg: e.protein, range: e.rate } : info;
}

// ---------- Plans you had before ----------

/**
 * Your plan and goal are kept when another takes their place (nutrition.past, see store.js), so a day is still judged by
 * what it was asked: [{ until: the day it changed, goal, plan }], oldest first.
 */
const pastStates = perObject(() => new Map());

/** The state with the plan and the goal it had on a day. The same one when nothing has changed since. */
export function stateOn(state, day) {
  const then = state.nutrition?.past?.find((p) => day < p.until);
  if (!then) return state;
  const known = pastStates(state);
  if (!known.has(then)) known.set(then, { ...state, plan: then.plan, nutrition: { ...state.nutrition, goal: then.goal, past: null } });
  return known.get(then);
}

// ---------- Cycle and phase ----------

/** The cycle a day belongs to: start (I), end (E = 1 June, the day after the cut), next start. */
export function cycleFor(plan, day = dayKey()) {
  if (isCustomPlan(plan)) return customCycle(plan);
  const first = plan.firstStart;
  let start = first;
  let nextYear = parseDay(first).getMonth() >= 8 ? parseDay(first).getFullYear() + 1 : parseDay(first).getFullYear();
  let next = ymd(nextYear, 9, 1);
  while (day >= next) {
    start = next;
    nextYear += 1;
    next = ymd(nextYear, 9, 1);
  }
  const s = parseDay(start);
  const endYear = s.getMonth() >= 5 ? s.getFullYear() + 1 : s.getFullYear();
  return {
    key: `${s.getFullYear()}/${String(endYear).slice(2)}`,
    start,
    end: ymd(endYear, 6, 1),
    next,
    calendarCut: ymd(endYear, 3, 1),
  };
}

/** Allowed cut start dates: 8 weeks either side of 1 March, and at least 4 weeks of cut. */
export function cutWindow(cycle) {
  return {
    earliest: shift(cycle.calendarCut, -56),
    latest: minKey(shift(cycle.calendarCut, 56), shift(cycle.end, -28)),
  };
}

/** The plan with this cycle's cut started on a day. */
export const withCutStart = (plan, day) => ({ ...plan, cutStarts: { ...plan.cutStarts, [cycleFor(plan, day).key]: day } });

/** Which phase a day is in, and since when. */
export function phaseFor(plan, day = dayKey()) {
  if (isCustomPlan(plan)) return customPhase(plan, day);
  const cycle = cycleFor(plan, day);
  if (day >= cycle.end) return { key: 'maintain', cycle, since: cycle.end, until: shift(cycle.next, -1) };
  const started = plan.cutStarts?.[cycle.key];
  const { latest } = cutWindow(cycle);
  // The cut starts when you start it, and on the latest allowed date at the latest.
  const cutStart = started ? minKey(started, latest) : latest;
  if (day >= cutStart) {
    return { key: 'cut', cycle, since: cutStart, until: shift(cycle.end, -1), autoStarted: !started };
  }
  return { key: 'build', cycle, since: maxKey(cycle.start, plan.firstStart), until: null };
}

// ---------- Weight and food ----------

/** Works something out once per body: every day of a phase asks for the same Mondays. */
const workedOut = perObject(() => new Map());
function once(body, key, compute) {
  const known = workedOut(body);
  if (!known.has(key)) known.set(key, compute());
  return known.get(key);
}

const sortedDays = perObject((byDay) => Object.keys(byDay).sort());

/** The days in [from, to) that have something. Quick with years of data: the targets ask for this a lot. */
function daysWithin(byDay, from, to) {
  const days = sortedDays(byDay);
  let lo = 0;
  let hi = days.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (days[mid] < from) lo = mid + 1;
    else hi = mid;
  }
  let end = lo;
  while (end < days.length && days[end] < to) end += 1;
  return days.slice(lo, end);
}

/** Weigh-ins in [from, to) as points with x in days from `from`. */
const weightPoints = (body, from, to) => daysWithin(body.weights, from, to).map((k) => ({ x: daysBetween(from, k), y: body.weights[k] }));

/** Weight trend in kg/week over [from, to), or null without enough weigh-ins. */
export function weightRate(body, from, to, minPoints = 6) {
  return once(body, `rate ${from} ${to} ${minPoints}`, () => trendBetween(body, from, to, minPoints));
}

function trendBetween(body, from, to, minPoints) {
  const pts = weightPoints(body, from, to);
  const days = daysBetween(from, to);
  // Needs weigh-ins in both halves of the window, so one odd day can't decide it.
  const half = days / 2;
  if (pts.length < minPoints || !pts.some((p) => p.x < half) || !pts.some((p) => p.x >= half)) return null;
  const s = slope(pts);
  return s == null ? null : s * 7;
}

/** Average weight over the 7 days ending on `day`. */
export function weekAverage(body, day) {
  return once(body, `average ${day}`, () => {
    const days = daysWithin(body.weights, shift(day, -6), shift(day, 1));
    return days.length ? { kg: days.reduce((n, d) => n + body.weights[d], 0) / days.length, count: days.length } : null;
  });
}

/** Your average weight in the week before a Monday, or null with fewer than 2 weigh-ins. */
export function weekWeight(body, monday) {
  return once(body, `week ${monday}`, () => {
    const days = daysWithin(body.weights, shift(monday, -7), monday);
    return days.length < 2 ? null : days.reduce((n, d) => n + body.weights[d], 0) / days.length;
  });
}

/**
 * The weigh-in closest to a day (within a week). Without one, the first weigh-in since then up to `until`
 * (you started using the app later), then the last one before; only then the plan's start weight.
 */
export function weightNear(state, day, until = day) {
  const { weights } = state.body;
  const gap = (k) => Math.abs(daysBetween(k, day));
  const near = daysWithin(weights, shift(day, -7), shift(day, 8));
  const found = near.length
    ? near.reduce((a, b) => (gap(b) < gap(a) ? b : a))
    : (daysWithin(weights, shift(day, 1), shift(until, 1))[0] ?? daysWithin(weights, shift(day, -60), day).pop());
  return found ? weights[found] : state.plan.startWeight;
}

/**
 * Of these days, the ones with their food logged. A day under half of the usual one is most likely one you
 * stopped logging after breakfast, so it's left out.
 */
export function wholeDays(body, days) {
  const logged = days.filter((k) => body.food[k]?.kcal > 0);
  const usual = logged.map((k) => body.food[k].kcal).sort((a, b) => a - b)[Math.floor(logged.length / 2)] || 0;
  return logged.filter((k) => body.food[k].kcal >= usual / 2);
}
/** What you ate on each whole day in [from, to). */
const eatenDays = (body, from, to) => wholeDays(body, daysWithin(body.food, from, to)).map((k) => body.food[k].kcal);
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Kcal per kg a day that a body can be holding its weight on. Outside of it, it's the log that is off. */
const LIKELY = [20, 60];

/**
 * Maintenance measured from the 28 days before `day`: average eaten minus the weight trend.
 * Needs at least 21 days of food and 14 weigh-ins, and a result a body can live on; otherwise null.
 */
export function measuredMaintenance(state, day) {
  return once(state.body, `maintenance ${day}`, () => measure(state, day));
}

function measure(state, day) {
  const from = shift(day, -28);
  const kcals = eatenDays(state.body, from, day);
  const rate = weightRate(state.body, from, day, 14);
  if (kcals.length < 21 || rate == null) return null;
  const avgKcal = average(kcals);
  const value = round10(avgKcal - (rate * KCAL_PER_KG) / 7);
  const perKg = value / weightNear(state, day);
  if (perKg < LIKELY[0] || perKg > LIKELY[1]) return null;
  return { value, avgKcal: Math.round(avgKcal), rate, foodDays: kcals.length };
}

/** What the weight already said about your maintenance on a day, without the food to measure it: the estimate, moved by the Mondays so far. */
function learnedMaintenance(state, day) {
  const start = maintenanceOn(state, phaseFor(state.plan, day).since);
  const base = start.source === 'learned' ? state.plan.maintenance : start.value;
  const moved = start.value + mondays(state, day).changes.reduce((n, c) => n + c.step, 0);
  return Math.min(base + MAX_DRIFT, Math.max(base - MAX_DRIFT, moved));
}
const learnedBefore = perObject(() => new Map());

/**
 * Maintenance to use on a day: measured when possible, frozen for the first 14 days of a phase. Someone who only weighs
 * in has none to measure: a new phase then goes on from what the ones before taught (`learned`), not from the first guess.
 */
export function maintenanceOn(state, day) {
  const phase = phaseFor(state.plan, day);
  const frozenUntil = shift(phase.since, FREEZE_DAYS);
  const frozen = day < frozenUntil;
  const measured = measuredMaintenance(state, frozen ? phase.since : day);
  if (measured) return { ...measured, source: frozen ? 'frozen' : 'measured', frozenUntil };
  if (phase.pending || phase.since <= state.plan.firstStart) return { value: state.plan.maintenance, source: 'estimate', frozenUntil, frozen };
  const known = learnedBefore(state);
  if (!known.has(phase.since)) known.set(phase.since, learnedMaintenance(state, shift(phase.since, -1)));
  const value = known.get(phase.since);
  return { value, source: value === state.plan.maintenance ? 'estimate' : 'learned', frozenUntil, frozen };
}

/** Protein, fat and carbs in grams for a calorie target. */
export function macrosFor(kcal, proteinPerKg, weight) {
  const protein = Math.round(proteinPerKg * weight);
  const fat = Math.round(Math.max((kcal * 0.25) / 9, 0.8 * weight));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

/** The lightest healthy weight for a height (a BMI of 18.5), in kg. Nothing in the app helps you lose weight below it. */
export const lowestKg = (heightCm) => Math.ceil(18.5 * (heightCm / 100) ** 2 * 2) / 2;

/** That weight for you, or null with a height nobody gave (the one the app comes with). */
export const lightestKg = ({ heightCm, heightGiven }) => (heightCm > 0 && (heightCm !== DEFAULT_PLAN.heightCm || heightGiven) ? lowestKg(heightCm) : null);

const mondayOf = (day) => shift(day, -((parseDay(day).getDay() + 6) % 7));

/** In a cut with nothing left to lose: last week's average was that weight already. */
function cutIsOver(state, day, info) {
  const lightest = info.adjust < 0 ? lightestKg(state.plan) : null;
  if (lightest == null) return false;
  const kg = weekWeight(state.body, mondayOf(day));
  return kg != null && kg <= lightest;
}

/** The phase's calories with every Monday up to `day`: { kcal, changes, held }, see dayTargets. */
function mondays(state, day) {
  const phase = phaseFor(state.plan, day);
  const info = phaseInfoFor(phase);
  let kcal = phaseKcal(state.plan, maintenanceOn(state, phase.since).value, info);
  const changes = [];
  let held = null;
  // Mondays at least 14 days into the phase, so the 2-week trend is all inside it.
  let m = nearestMonday(shift(phase.since, FREEZE_DAYS));
  if (m < shift(phase.since, FREEZE_DAYS)) m = shift(m, 7);
  for (; m <= day; m = shift(m, 7)) {
    const check = mondayCheck(state, m, kcal, info);
    if (check.step) {
      kcal += check.step;
      changes.push({ day: m, step: check.step, rate: check.rate });
    }
    held = check.eaten || check.limit ? { day: m, eaten: check.eaten, limit: check.limit } : null;
  }
  return { kcal, changes, held };
}

/**
 * Today's targets. Calories start at maintenance + the phase adjustment and only change on
 * Mondays, by at most 150 kcal, when the 2-week weight trend is outside the phase's range and you
 * were eating about what the plan asks; never after a week on holiday or ill. `held` is the last Monday, when it
 * stayed: because you weren't (`eaten`), or because it was already as low (`limit` -1) or as high (1) as the plan goes.
 * A cut that is over (`lightest`) holds your weight instead.
 */
export function dayTargets(state, day = dayKey()) {
  const then = stateOn(state, day);
  if (then !== state) return dayTargets(then, day);
  const phase = phaseFor(state.plan, day);
  const info = phaseInfoFor(phase);
  const { changes, ...moved } = mondays(state, day);
  let { kcal, held } = moved;

  const lightest = cutIsOver(state, day, info);
  if (lightest) {
    kcal = Math.max(kcal, Math.round(maintenanceOn(state, mondayOf(day)).value / 10) * 10);
    held = null;
  }

  const weight = weightNear(state, phase.since, day);
  return {
    phase,
    info,
    kcal,
    lightest,
    ...macrosFor(kcal, info.proteinPerKg, weight),
    weight,
    maintenance: maintenanceOn(state, day),
    changes,
    held,
  };
}

/** Average calories a day in [from, to), over the days with food; null with less than a week of them. */
function averageEaten(body, from, to) {
  const kcals = eatenDays(body, from, to);
  return kcals.length < 7 ? null : Math.round(average(kcals));
}

/** What the Monday check-in on `monday` decides, given the calorie target before it. */
function mondayCheck(state, monday, kcal, info) {
  const rate = weightRate(state.body, shift(monday, -14), monday);
  if (rate == null || daysOff(state, shift(monday, -7), monday) >= OFF_WEEK) return { step: 0, rate };
  const [lo, hi] = info.range;
  const dir = rate > hi ? -1 : rate < lo ? 1 : 0;
  if (!dir) return { step: 0, rate };
  // Far under the target and too light, or far over it and too heavy: the target isn't the problem, and
  // moving it every Monday would only run away from what you eat.
  const eaten = averageEaten(state.body, shift(monday, -14), monday);
  if (eaten != null && dir * (kcal - eaten) > MAX_WEEKLY_CHANGE) return { step: 0, rate, eaten };
  const desired = phaseKcal(state.plan, maintenanceOn(state, monday).value, info);
  // A scale that won't move for months is more likely food that isn't logged than a body that needs nothing.
  const limit = dir < 0 ? Math.max(lowestKcal(state.plan), desired - MAX_DRIFT) : desired + MAX_DRIFT;
  const room = dir * (limit - kcal);
  if (room <= 0) return { step: 0, rate, limit: dir };
  const diff = dir * (desired - kcal);
  return { step: dir * Math.min(MAX_WEEKLY_CHANGE, room, diff > 0 ? diff : MAX_WEEKLY_CHANGE), rate };
}

/** The 2-week trend right now, compared with the phase's range (or with your own: [low, high] kg a week). */
export function trendStatus(state, day = dayKey(), own = null) {
  const phase = own ? { range: own } : phaseInfoFor(phaseFor(state.plan, day));
  const info = !own && cutIsOver(state, day, phase) ? PHASE_INFO.maintain : phase;
  const rate = weightRate(state.body, shift(day, -13), shift(day, 1));
  if (rate == null) return { rate: null, status: 'unknown', range: info.range };
  const [lo, hi] = info.range;
  return { rate, status: rate > hi ? 'high' : rate < lo ? 'low' : 'ok', range: info.range };
}

/**
 * The trend in words: '✓', or 'too slow', 'too fast' or 'wrong way' for where you're going. A cut goes
 * down, so there a rate under the range is the fast one. Holding, it says which way you drift.
 */
export function paceWord({ rate, status, range: [lo, hi] }) {
  if (rate == null) return '';
  if (status === 'ok') return '✓';
  // Around zero is holding, even when the edges aren't quite the same.
  if (Math.abs(lo + hi) < 0.06) return rate > 0 ? 'gaining' : 'losing';
  const way = Math.sign(lo + hi);
  if (rate * way < 0) return 'wrong way';
  return (status === 'high') === (way > 0) ? 'too fast' : 'too slow';
}

/**
 * How far the 2-week trend is from the phase's range: 'good' inside it, 'close' within
 * 0.15 kg/week of it, 'off' further out, 'unknown' without enough weigh-ins.
 */
export function rateTone(trend) {
  if (trend.rate == null) return 'unknown';
  const [lo, hi] = trend.range;
  const gap = trend.rate < lo ? lo - trend.rate : trend.rate > hi ? trend.rate - hi : 0;
  if (gap === 0) return 'good';
  return gap <= 0.15 ? 'close' : 'off';
}

/**
 * Your 7-day average weight on `toDay` if the current 2-week trend keeps going. Null without a trend, or with one
 * far off the plan: that has to change first, and months of it add up to a weight nobody will get to.
 */
export function projectWeight(state, day, toDay) {
  const trend = trendStatus(state, day);
  const avg = weekAverage(state.body, day);
  if (trend.rate == null || !avg || rateTone(trend) === 'off') return null;
  return avg.kg + (trend.rate * daysBetween(day, toDay)) / 7;
}

/**
 * The next phase change: { key, day, sure }. In the build the cut date is the plan's best guess
 * (`sure` false) unless you already started it, and `due` once that day is here. In your own plan:
 * the next phase (index), or the end of the plan (`end`, then maintenance); null once it has ended.
 */
export function nextPhaseChange(state, day = dayKey()) {
  const phase = phaseFor(state.plan, day);
  if (isCustomPlan(state.plan)) {
    const phases = state.plan.phases;
    if (phase.pending) return { key: phases[0].type, day: phase.cycle.start, sure: true, index: 0 };
    if (phase.after) return null;
    const next = phases[phase.index + 1];
    return next
      ? { key: next.type, day: shift(phase.until, 1), sure: true, index: phase.index + 1 }
      : { key: 'maintain', day: phase.cycle.end, sure: true, end: true };
  }
  if (phase.key === 'cut') return { key: 'maintain', day: phase.cycle.end, sure: true };
  if (phase.key === 'maintain') return { key: 'build', day: phase.cycle.next, sure: true };
  const rec = cutRecommendation(state, day);
  const latest = cutWindow(phase.cycle).latest;
  return { key: 'cut', day: minKey(rec.best, latest), sure: false, due: rec.due };
}

/**
 * Another phase of the plan, to look at without moving to it: its dates and its daily targets from
 * today's maintenance and weight. `which` is a phase key, or an index in your own plan.
 * `sure` is false while the cut's start is only the plan's best guess.
 */
export function phasePreview(state, which, day = dayKey()) {
  const { plan } = state;
  let phase;
  let sure = true;
  if (isCustomPlan(plan)) {
    phase = planPhases(plan)[which];
  } else {
    const cycle = cycleFor(plan, day);
    const now = phaseFor(plan, day);
    const change = now.key === 'build' ? nextPhaseChange(state, day) : null;
    const cutStart = change ? change.day : now.key === 'cut' ? now.since : phaseFor(plan, shift(cycle.end, -1)).since;
    sure = which !== 'cut' || !change || change.sure || !!plan.cutStarts?.[cycle.key];
    phase = {
      build: { key: 'build', since: maxKey(cycle.start, plan.firstStart), until: shift(cutStart, -1) },
      cut: { key: 'cut', since: cutStart, until: shift(cycle.end, -1) },
      maintain: { key: 'maintain', since: cycle.end, until: shift(cycle.next, -1) },
    }[which];
  }
  const info = phaseInfoFor(phase);
  // What the weight taught so far goes on into the next phase, see maintenanceOn.
  const now = maintenanceOn(state, day);
  const measured = now.source === 'measured' || now.source === 'frozen';
  const kcal = phaseKcal(plan, measured || phaseFor(plan, day).pending ? now.value : learnedMaintenance(state, day), info);
  return { info, since: phase.since, until: phase.until, sure, kcal, ...macrosFor(kcal, info.proteinPerKg, weightNear(state, day)) };
}

// ---------- InBody and the cut start ----------

function inbodyFor(state, cycle) {
  return (state.body.inbody || [])
    .filter((m) => m.day >= cycle.start && m.day < cycle.end)
    .sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** Every InBody result, oldest first. */
export const allInbody = (state) => [...(state.body.inbody || [])].sort((a, b) => (a.day < b.day ? -1 : 1));

/** What changed between two InBody results, in kg: { lean, fat }. Lean is muscle and the water in it. */
export function bodyChange(from, to) {
  const fatOf = (x) => (x.weight * x.fatPct) / 100;
  const fat = fatOf(to) - fatOf(from);
  return { lean: to.weight - from.weight - fat, fat };
}

export function nextInbody(state, day = dayKey()) {
  const all = allInbody(state);
  if (!all.length) return { due: day, last: null };
  const last = all[all.length - 1];
  return { due: shift(last.day, 14), last };
}

/**
 * When to start the cut so that all the fat gained in the build is gone by 31 May:
 * f·(S − I) = l·(E − S)  →  S = (E·l + f·I) / (l + f).
 * f is the fat trend from InBody (median of pairwise slopes, so one bad reading counts little);
 * the range uses its spread. Needs 4 readings over 6 weeks, otherwise it's 1 March.
 * The dates are never in the past: once the best one is here, `due` says so.
 */
export function cutRecommendation(state, day = dayKey()) {
  if (isCustomPlan(state.plan)) return null;
  const cycle = cycleFor(state.plan, day);
  const win = cutWindow(cycle);
  const tomorrow = shift(day, 1);
  const meas = inbodyFor(state, cycle);
  const spanDays = meas.length > 1 ? daysBetween(meas[0].day, meas[meas.length - 1].day) : 0;

  const settle = (key) => {
    let d = nearestMonday(key);
    if (Math.abs(daysBetween(cycle.calendarCut, d)) < 7) d = cycle.calendarCut;
    return maxKey(win.earliest, minKey(win.latest, d));
  };
  const ahead = (key) => maxKey(key, tomorrow);
  const total = daysBetween(cycle.start, cycle.end);
  const dateFor = (f) => {
    const sDays = f > 0 ? (total * CUT_FAT_PER_WEEK) / (CUT_FAT_PER_WEEK + f) : total;
    return settle(shift(cycle.start, Math.round(sDays)));
  };

  const base = { cycle, window: win, count: meas.length, spanDays };
  if (meas.length < 4 || spanDays < 42) {
    const best = settle(cycle.calendarCut);
    return { ...base, enough: false, best: ahead(best), due: best <= day };
  }

  const pts = meas.map((m) => ({ x: daysBetween(cycle.start, m.day) / 7, y: (m.weight * m.fatPct) / 100 }));
  const slopes = [];
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      if (pts[j].x !== pts[i].x) slopes.push((pts[j].y - pts[i].y) / (pts[j].x - pts[i].x));
    }
  }
  slopes.sort((a, b) => a - b);
  const f = quantile(slopes, 0.5);
  const fLow = quantile(slopes, 0.25);
  const fHigh = quantile(slopes, 0.75);
  // More fat (higher f) means an earlier cut.
  const best = dateFor(f);
  return { ...base, enough: true, f, fLow, fHigh, best: ahead(best), from: ahead(dateFor(fHigh)), to: ahead(dateFor(fLow)), due: best <= day };
}
