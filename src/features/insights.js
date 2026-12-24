/**
 * Things the app works out by itself from what you already log (pure logic, no UI):
 * the Alter's mood and daily line, the week's wins, the Sunday summary, trend alerts and the
 * self-counting challenges.
 */
import { fmtDuration, nowHHMM } from './clock';
import { dayKey, shiftDay } from './dates';
import { dayKind, spendsBetween } from './money';
import { weekAverage, wholeDays } from './plan';
import { foodTargets } from './nutrition';
import { isPerfectDay } from './program';
import { isReviewed } from './review';
import { isAsleep, lateNight, sleepMinutes } from './sleep';
import { hasWork, prsOn, sessionsPerWeek, weekStart } from './training';
import { isVacation } from './wellbeing';

const shift = shiftDay;
const trained = (state, d) => hasWork(state.training?.sessions?.[d]);
const proteinHit = (state, d) => {
  const p = state.body.food[d]?.protein;
  return p != null && p >= foodTargets(state, d).protein;
};
const weighed = (state, d) => state.body.weights[d] != null;

// ---------- The Alter ----------

/** How the Alter is today, from sleep, training, records and yesterday. */
export function alterMood(state, today, perfectToday, missedYesterday) {
  const prs = prsOn(state.training, today);
  if (prs.length) return { key: 'proud', emoji: '🏆', text: `New record on ${prs[0]} today. I felt that one.` };
  if (perfectToday) return { key: 'fire', emoji: '🔥', text: 'Every core habit done today. This is who we are now.' };
  if (trained(state, today)) return { key: 'strong', emoji: '💪', text: 'We trained today. Now eat and sleep so it sticks.' };
  if (isVacation(state, today)) return { key: 'rest', emoji: '🔋', text: 'Time off. Recharge: nothing can be lost.' };
  const mins = sleepMinutes(state.sleep?.[today]);
  if (mins != null && mins < 6 * 60) return { key: 'tired', emoji: '😴', text: `Running on ${fmtDuration(mins)} of sleep. Go easy and get to bed early.` };
  const late = lateNight(state, today);
  if (late) return { key: 'tired', emoji: '😴', text: `Still awake at ${late} last night. Easy day, early night.` };
  if (missedYesterday) return { key: 'low', emoji: '🌧️', text: "Yesterday got away from us. Let's not miss twice." };
  return { key: 'calm', emoji: '🙂', text: 'Ready when you are.' };
}

/** The look of your alter at this moment: at bedtime it sleeps, whatever the day was. `prog` is today's progression. */
export const moodNow = (state, now, prog) =>
  isAsleep(state, nowHHMM(now)) ? { key: 'asleep', emoji: '💤', text: 'Asleep. See you in the morning.' } : alterMood(state, dayKey(now), prog.todayPerfect, prog.missedYesterday);

// ---------- The week ----------

const weekDays = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = shift(d, 1)) out.push(d);
  return out;
};

/** Habits (by their emoji) that say the same as a win in the review. */
const WIN_HABITS = { moved: ['🏋️', '🏃', '🚶'], water: ['💧'] };

/** The wins of a day the app already knows about: its review starts with them ticked. */
export function foundWins(state, day) {
  const done = state.completions?.[day] || [];
  const habit = (key) => (state.habits || []).some((h) => WIN_HABITS[key].includes(h.emoji) && done.includes(h.id));
  return [
    isPerfectDay(state, day) ? 'promise' : null,
    trained(state, day) || habit('moved') ? 'moved' : null,
    state.nutrition?.goal && proteinHit(state, day) ? 'ate' : null,
    habit('water') ? 'water' : null,
  ].filter(Boolean);
}

/** The summary of the week that `today` is in, up to it. The days before you started don't count; null if they're all of them. */
export function weekSummary(state, today) {
  const monday = weekStart(today);
  const first = firstDay(state, today);
  const from = first > monday ? first : monday;
  const days = weekDays(from, today);
  if (!days.length) return null;
  const food = wholeDays(state.body, days);
  const avgKcal = food.length ? food.reduce((n, d) => n + state.body.food[d].kcal, 0) / food.length : null;
  const avgTarget = food.length ? food.reduce((n, d) => n + foodTargets(state, d).kcal, 0) / food.length : null;
  const thisWeek = weekAverage(state.body, today);
  const lastWeek = weekAverage(state.body, shift(today, -7));
  return {
    from,
    perfect: days.filter((d) => isPerfectDay(state, d)).length,
    workouts: days.filter((d) => trained(state, d)).length,
    protein: days.filter((d) => proteinHit(state, d)).length,
    foodDays: food.length,
    avgKcal,
    avgTarget,
    weightChange: thisWeek && lastWeek ? thisWeek.kg - lastWeek.kg : null,
    reviews: days.filter((d) => isReviewed(state.journal[d])).length,
    days: days.length,
    spent: spendsBetween(state, from, today).reduce((n, e) => n + e.amount, 0),
    control: state.money?.budget ? days.filter((d) => ['under', 'zero'].includes(dayKind(state, d))).length : null,
  };
}

const SUMMARY_FROM_H = 18;

/**
 * The week to look back on, for the card on Today: this one from Sunday evening, or the last one all Monday.
 * { monday, week, up } or null; up: how many more (or fewer) than the week before, once there's a whole one.
 */
export function weekToReview(state, today, now) {
  const weekday = now.getDay();
  const end = weekday === 0 && now.getHours() >= SUMMARY_FROM_H ? today : weekday === 1 ? shift(today, -1) : null;
  if (!end || firstDay(state, today) > end) return null;
  const monday = weekStart(end);
  if (state.prefs?.weekSeen === monday) return null;
  const before = shift(monday, -1);
  const last = firstDay(state, today) <= weekStart(before) ? weekSummary(state, before) : null;
  const week = weekSummary(state, end);
  const up = last ? Object.fromEntries(['perfect', 'workouts', 'protein', 'reviews'].map((k) => [k, week[k] - last[k]])) : {};
  return { monday, week, up };
}

/** Warnings when something has been sliding for weeks. At most 3, most important first. Weeks with a vacation in them don't count. */
export function trendAlerts(state, today) {
  const alerts = [];
  const thisMonday = weekStart(today);
  // The last three full weeks, oldest first.
  const weeks = [3, 2, 1].map((n) => weekDays(shift(thisMonday, -7 * n), shift(thisMonday, -7 * n + 6)));
  const started = state.program?.startDay || today;
  const tracked = (w) => w[0] >= started;
  const away = (days) => days.some((d) => isVacation(state, d));

  const protein = weeks.map((w) => w.filter((d) => proteinHit(state, d)).length);
  const hadFood = weeks.every((w) => w.some((d) => state.body.food[d]?.protein != null));
  if (hadFood && state.nutrition?.goal && !weeks.some(away) && protein[0] > protein[1] && protein[1] > protein[2] && protein[2] < 5) {
    alerts.push({ key: 'protein', text: `🥩 Protein days fell three weeks in a row (${protein.join(' → ')} of 7).` });
  }

  const recent = weeks.slice(1);
  const sessions = recent.map((w) => w.filter((d) => trained(state, d)).length);
  const perWeek = sessionsPerWeek(state.training);
  if (recent.every(tracked) && !recent.some(away) && sessions.every((n) => n < perWeek - 1)) {
    alerts.push({ key: 'train', text: `🏋️ ${sessions.join(' and ')} workouts the last two weeks. The plan wants ${perWeek}.` });
  }

  const last7 = weekDays(shift(today, -7), shift(today, -1));
  const nights = last7.map((d) => sleepMinutes(state.sleep?.[d])).filter((m) => m != null);
  if (nights.length >= 4) {
    const avg = Math.round(nights.reduce((a, b) => a + b, 0) / nights.length);
    if (avg < 6.5 * 60) alerts.push({ key: 'sleep', text: `😴 Averaging ${fmtDuration(avg)} of sleep this week. Muscle is built while you sleep.` });
  }

  return alerts.slice(0, 3);
}

// ---------- Runs and challenges ----------

/** Days in a row where `test` holds, ending today (or yesterday while today isn't done yet), and the best ever. Time off holds the run. */
function dayRun(state, test, today, first) {
  let best = 0;
  let run = 0;
  for (let d = first; d <= today; d = shift(d, 1)) {
    if (test(d)) {
      run += 1;
      best = Math.max(best, run);
    } else if (d !== today && !isVacation(state, d)) run = 0;
  }
  return { current: run, best };
}

/** Full weeks in a row with every planned session, plus this week once it's complete. A week with two or more days off holds the run. */
function trainingWeeks(state, today, first) {
  const perWeek = Math.max(1, sessionsPerWeek(state.training));
  let best = 0;
  let run = 0;
  const thisMonday = weekStart(today);
  for (let m = weekStart(first); m <= thisMonday; m = shift(m, 7)) {
    const n = weekDays(m, minKey(shift(m, 6), today)).filter((d) => trained(state, d)).length;
    if (n >= perWeek) {
      run += 1;
      best = Math.max(best, run);
    } else if (m !== thisMonday && weekDays(m, shift(m, 6)).filter((d) => isVacation(state, d)).length < 2) run = 0;
  }
  return { current: run, best };
}
const minKey = (a, b) => (a < b ? a : b);

function firstDay(state, today) {
  let first = state.program?.startDay || today;
  for (const k of Object.keys(state.body.weights)) if (k < first) first = k;
  for (const k of Object.keys(state.body.food)) if (k < first) first = k;
  for (const k of Object.keys(state.training?.sessions || {})) if (k < first) first = k;
  return first;
}

const CHALLENGES = [
  { key: 'protein30', emoji: '🥩', title: '30 days of protein', unit: 'days', goal: 30, first: 'Hit your protein today to start' },
  { key: 'weigh14', emoji: '⚖️', title: '14 mornings on the scale', unit: 'days', goal: 14, first: 'Starts with your next weigh-in' },
  { key: 'train4w', emoji: '🗓️', unit: 'weeks', goal: 4, first: 'Starts with your first full week' },
];
const challengeTitle = (c, state) => c.title ?? `${c.goal} weeks of ${Math.max(1, sessionsPerWeek(state.training))} workouts`;

/** The three challenges that count themselves from what you already log. */
export function challenges(state, today) {
  const first = firstDay(state, today);
  const runs = {
    protein30: dayRun(state, (d) => proteinHit(state, d), today, first),
    weigh14: dayRun(state, (d) => weighed(state, d), today, first),
    train4w: trainingWeeks(state, today, first),
  };
  return CHALLENGES.map((c) => ({ ...c, title: challengeTitle(c, state), ...runs[c.key] }));
}

/**
 * A challenge finished today or yesterday that hasn't had its party yet, or null. Each one has it once.
 * Asked on every change, so it counts back from today and stops at the first gap.
 */
export function challengeToCheer(state, today) {
  const cheered = state.prefs?.challengesCheered || [];
  const justWon = (goal, test) => {
    let run = test(today) ? 1 : 0;
    for (let d = shift(today, -1); run <= goal + 1 && (test(d) || isVacation(state, d)); d = shift(d, -1)) if (test(d)) run += 1;
    return run === goal || run === goal + 1;
  };
  const won = (c) => {
    if (cheered.includes(c.key)) return false;
    if (c.key === 'protein30') return justWon(c.goal, (d) => proteinHit(state, d));
    if (c.key === 'weigh14') return justWon(c.goal, (d) => weighed(state, d));
    const weeks = trainingWeeks(state, today, shift(today, -7 * (c.goal + 2))).current;
    return weeks === c.goal || weeks === c.goal + 1;
  };
  return CHALLENGES.map((c) => ({ ...c, title: challengeTitle(c, state) })).find(won) || null;
}

