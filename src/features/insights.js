/**
 * Things the app works out by itself from what you already log (pure logic, no UI):
 * the Alter's mood and daily line, the week's wins, the Sunday summary, trend alerts,
 * achievements and the self-counting challenges.
 */
import { fmtDuration } from './clock';
import { shiftDay } from './dates';
import { dayKind, spendsBetween } from './money';
import { phaseFor, weekAverage } from './plan';
import { foodTargets } from './nutrition';
import { isPerfectDay } from './program';
import { WINS, isReviewed } from './review';
import { SLEEP_GOAL_MIN, lateNight, sleepMinutes } from './sleep';
import { hasWork, prsOn, sessionsPerWeek, weekStart } from './training';
import { isVacation } from './wellbeing';

const shift = shiftDay;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const trained = (state, d) => hasWork(state.training?.sessions?.[d]);
const proteinHit = (state, d) => {
  const p = state.body.food[d]?.protein;
  return p != null && p >= foodTargets(state, d).protein;
};
const weighed = (state, d) => state.body.weights[d] != null;
const sleptWell = (state, d) => (sleepMinutes(state.sleep?.[d]) ?? 0) >= SLEEP_GOAL_MIN;

// ---------- The Alter ----------

/** How the Alter is today, from sleep, training, records and yesterday. */
export function alterMood(state, today, perfectToday, missedYesterday) {
  const prs = prsOn(state.training, today);
  if (prs.length) return { key: 'proud', emoji: '🏆', text: `New record on ${prs[0]} today. I felt that one.` };
  if (perfectToday) return { key: 'fire', emoji: '🔥', text: 'Every core habit done today. This is who we are now.' };
  if (trained(state, today)) return { key: 'strong', emoji: '💪', text: 'We trained today. Now eat and sleep so it sticks.' };
  if (isVacation(state, today)) return { key: 'rest', emoji: '🏖️', text: 'Vacation. Recharge: nothing can be lost.' };
  const mins = sleepMinutes(state.sleep?.[today]);
  if (mins != null && mins < 6 * 60) return { key: 'tired', emoji: '😴', text: `Running on ${fmtDuration(mins)} of sleep. Go easy and get to bed early.` };
  const late = lateNight(state, today);
  if (late) return { key: 'tired', emoji: '😴', text: `Still awake at ${late} last night. Easy day, early night.` };
  if (missedYesterday) return { key: 'low', emoji: '🌧️', text: "Yesterday got away from us. Let's not miss twice." };
  return { key: 'calm', emoji: '🙂', text: 'Ready when you are.' };
}

// ---------- The week ----------

const weekDays = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = shift(d, 1)) out.push(d);
  return out;
};

/** The week's wins so far (Monday to today), gathered from everything you logged. */
export function weekWins(state, today) {
  const days = weekDays(weekStart(today), today);
  const wins = [];
  const perfect = days.filter((d) => isPerfectDay(state, d)).length;
  if (perfect) wins.push(`🔥 ${plural(perfect, 'perfect day')}`);
  const workouts = days.filter((d) => trained(state, d)).length;
  if (workouts) wins.push(`🏋️ ${plural(workouts, 'workout')}`);
  const prs = [...new Set(days.flatMap((d) => prsOn(state.training, d)))];
  if (prs.length) wins.push(`🏆 New records: ${prs.join(', ')}`);
  const protein = days.filter((d) => proteinHit(state, d)).length;
  if (protein) wins.push(`🥩 Protein hit on ${plural(protein, 'day')}`);
  const weigh = days.filter((d) => weighed(state, d)).length;
  if (weigh >= 3) wins.push(`⚖️ Weighed in ${weigh}/${days.length} days`);
  const sleep = days.filter((d) => sleptWell(state, d)).length;
  if (sleep) wins.push(`😴 ${plural(sleep, 'night')} of 7h+`);
  const focus = days.reduce((n, d) => n + (state.focus?.[d] || 0), 0);
  if (focus) wins.push(`⏱️ ${plural(focus, 'focus block')}`);
  const social = (state.social?.log || []).filter((e) => e.day >= days[0] && e.day <= today);
  if (social.length) wins.push(`🗣️ Social challenge done${social.some((e) => !e.ok) ? ' (and you went for it anyway)' : ''}`);
  // Wins ticked in your reviews, most frequent first.
  const counts = {};
  for (const d of days) for (const w of state.journal[d]?.wins || []) counts[w] = (counts[w] || 0) + 1;
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .forEach(([k, n]) => {
      const label = WINS.find((w) => w.key === k)?.label;
      if (label) wins.push(`${label}${n > 1 ? ` ×${n}` : ''}`);
    });
  return wins;
}

/** The summary of the week that `today` is in, up to it. The days before you started don't count; null if they're all of them. */
export function weekSummary(state, today) {
  const monday = weekStart(today);
  const first = firstDay(state, today);
  const from = first > monday ? first : monday;
  const days = weekDays(from, today);
  if (!days.length) return null;
  const food = days.filter((d) => state.body.food[d]?.kcal > 0);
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

/** Warnings when something has been sliding for weeks. At most 3, most important first. */
export function trendAlerts(state, today) {
  const alerts = [];
  const thisMonday = weekStart(today);
  // The last three full weeks, oldest first.
  const weeks = [3, 2, 1].map((n) => weekDays(shift(thisMonday, -7 * n), shift(thisMonday, -7 * n + 6)));
  const started = state.program?.startDay || today;
  const tracked = (w) => w[0] >= started;

  const protein = weeks.map((w) => w.filter((d) => proteinHit(state, d)).length);
  const hadFood = weeks.every((w) => w.some((d) => state.body.food[d]?.protein != null));
  if (hadFood && protein[0] > protein[1] && protein[1] > protein[2] && protein[2] < 5) {
    alerts.push({ key: 'protein', text: `🥩 Protein days fell three weeks in a row (${protein.join(' → ')} of 7).` });
  }

  const recent = weeks.slice(1);
  const under = recent.map((w) => {
    if (state.nutrition?.goal?.mode === 'custom' || phaseFor(state.plan, w[0]).key !== 'build') return false;
    const f = w.filter((d) => state.body.food[d]?.kcal > 0);
    if (f.length < 4) return false;
    const eaten = f.reduce((n, d) => n + state.body.food[d].kcal, 0) / f.length;
    const target = f.reduce((n, d) => n + foodTargets(state, d).kcal, 0) / f.length;
    return target - eaten > 200;
  });
  if (under.every(Boolean)) alerts.push({ key: 'kcal', text: '🍽️ Under your calories two weeks in a row. The bulk only builds with the food.' });

  const sessions = recent.map((w) => w.filter((d) => trained(state, d)).length);
  const perWeek = sessionsPerWeek(state.training);
  if (recent.every(tracked) && sessions.every((n) => n < perWeek - 1)) {
    alerts.push({ key: 'train', text: `🏋️ ${sessions.join(' and ')} workouts the last two weeks. The plan wants ${perWeek}.` });
  }

  const last7 = weekDays(shift(today, -7), shift(today, -1));
  const nights = last7.map((d) => sleepMinutes(state.sleep?.[d])).filter((m) => m != null);
  if (nights.length >= 4) {
    const avg = Math.round(nights.reduce((a, b) => a + b, 0) / nights.length);
    if (avg < 6.5 * 60) alerts.push({ key: 'sleep', text: `😴 Averaging ${fmtDuration(avg)} of sleep this week. Muscle is built while you sleep.` });
  }

  const weighIns = last7.filter((d) => weighed(state, d)).length;
  const everWeighed = Object.keys(state.body.weights).some((d) => d < last7[0]);
  if (everWeighed && weighIns < 3) {
    alerts.push({ key: 'weigh', text: `⚖️ Only ${weighIns} weigh-in${weighIns === 1 ? '' : 's'} this week. The plan needs them to adjust your calories.` });
  }
  return alerts.slice(0, 3);
}

// ---------- Runs, challenges and achievements ----------

/** Days in a row where `test` holds, ending today (or yesterday while today isn't done yet), and the best ever. */
function dayRun(test, today, first) {
  let best = 0;
  let run = 0;
  for (let d = first; d <= today; d = shift(d, 1)) {
    if (test(d)) {
      run += 1;
      best = Math.max(best, run);
    } else if (d !== today) run = 0;
  }
  return { current: run, best };
}

/** Full weeks in a row with every planned session, plus this week once it's complete. */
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
    } else if (m !== thisMonday) run = 0;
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
    protein30: dayRun((d) => proteinHit(state, d), today, first),
    weigh14: dayRun((d) => weighed(state, d), today, first),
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
    for (let d = shift(today, -1); run <= goal + 1 && test(d); d = shift(d, -1)) run += 1;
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

/** Every achievement and whether it's unlocked. `prog` is progression(state, today). */
export function achievements(state, today, prog) {
  const first = firstDay(state, today);
  const sessionDays = Object.keys(state.training?.sessions || {}).filter((d) => trained(state, d));
  const prCount = sessionDays.reduce((n, d) => n + prsOn(state.training, d).length, 0);
  const perfect = dayRun((d) => d >= (state.program?.startDay || today) && isPerfectDay(state, d), today, first);
  const ch = Object.fromEntries(challenges(state, today).map((c) => [c.key, c]));
  const sleep = dayRun((d) => sleptWell(state, d), today, first);
  const reviews = Object.values(state.journal).filter(isReviewed).length;
  const DAY = 24 * 60 * 60 * 1000;
  const quitWeek = state.quits.some((q) => Math.max(q.bestMs || 0, Date.now() - q.startedAt) >= 7 * DAY);
  const focus = Object.values(state.focus || {}).reduce((a, b) => a + b, 0);
  const social = (state.social?.log || []).length;
  const list = [
    ['workout1', '🏋️', 'First workout', sessionDays.length >= 1],
    ['workout10', '🏋️', '10 workouts', sessionDays.length >= 10],
    ['workout50', '🦾', '50 workouts', sessionDays.length >= 50],
    ['pr1', '🏆', 'First PR', prCount >= 1],
    ['pr25', '🥇', '25 PRs', prCount >= 25],
    ['perfect7', '🔥', '7 perfect days in a row', perfect.best >= 7],
    ['perfect30', '☄️', '30 perfect days in a row', perfect.best >= 30],
    ['protein7', '🥩', 'Protein 7 days in a row', ch.protein30.best >= 7],
    ['protein30', '🥩', 'Protein 30 days in a row', ch.protein30.best >= 30],
    ['weigh14', '⚖️', '14 weigh-ins in a row', ch.weigh14.best >= 14],
    ['train4w', '🗓️', '4 full training weeks', ch.train4w.best >= 4],
    ['sleep7', '😴', '7 good nights in a row', sleep.best >= 7],
    ['review1', '🌙', 'First review', reviews >= 1],
    ['review30', '📖', '30 reviews', reviews >= 30],
    ['level5', '⭐', 'Level 5', prog.level >= 5],
    ['level8', '🪽', 'Ascended (level 8)', prog.level >= 8],
    ['level10', '👑', 'Reborn (level 10)', prog.level >= 10],
    ['comeback', '💪', 'Came back after a relapse', prog.comebacks > 0],
    ['quitweek', '🛡️', 'A week free of a vice', quitWeek],
    ['focus10', '⏱️', '10 focus blocks', focus >= 10],
    ['social1', '🗣️', 'First social challenge', social >= 1],
  ];
  return list.map(([key, emoji, title, done]) => ({ key, emoji, title, done }));
}

