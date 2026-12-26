/**
 * Balance (pure logic): the parts of your life the app follows, side by side, over the last seven days. A great week in
 * the gym with the money out of hand isn't a great week, so what counts is the weakest one.
 * Only the areas you use are in it, and it gives no XP: it says where to look next.
 */
import { fmtDuration } from './clock';
import { shiftDay } from './dates';
import { dayKind, eur, monthSummary } from './money';
import { foodTargets, kcalGoal } from './nutrition';
import { eatsEnough } from './planCheck';
import { coreFor, isPerfectDay } from './program';
import { SLEEP_GOAL_MIN, sleepMinutes } from './sleep';
import { hasWork, sessionsPerWeek } from './training';
import { isVacation } from './wellbeing';

export const GOOD = 0.75;
export const LOW = 0.5;
const GAP = 0.35; // between the best and the worst area: less than this is an even week
const NEAR = 20; // minutes of sleep that don't matter
const LEAST = 0.7; // of the calorie goal: a day under it was most likely not all logged
const FAR_OVER = 0.1; // of the month's budget
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function habitsArea(state, today, days) {
  const from = state.program?.judgeFrom ?? today;
  const judged = days.filter((d) => d >= from && coreFor(state, d).length && !state.badDays?.[d] && (d < today || isPerfectDay(state, d)));
  if (!judged.length) return null;
  const share = (d) => coreFor(state, d).filter((id) => (state.completions?.[d] || []).includes(id)).length / coreFor(state, d).length;
  const perfect = judged.filter((d) => isPerfectDay(state, d)).length;
  return { key: 'habits', icon: 'checkbox', label: 'Habits', tab: 'today', part: mean(judged.map(share)), short: `${perfect} of ${judged.length} perfect`, note: `${perfect} of ${plural(judged.length, 'day')} perfect` };
}

function trainingArea(state, today, days) {
  const sessions = state.training?.sessions || {};
  const month = shiftDay(today, -30);
  if (!Object.keys(sessions).some((d) => d >= month && d <= today && hasWork(sessions[d]))) return null;
  const need = Math.max(1, Math.round((sessionsPerWeek(state.training) * days.length) / 7));
  // Today's workout can still come: until it does, the seven days before today count too.
  const count = (list) => list.filter((d) => hasWork(sessions[d])).length;
  const n = Math.max(count(days), count(days.map((d) => shiftDay(d, -1))));
  return { key: 'training', icon: 'barbell', label: 'Training', tab: 'train', view: 'workout', part: Math.min(1, n / need), short: `${n} of ${need}`, note: `${n} of ${plural(need, 'workout')}` };
}

function foodArea(state, today, days) {
  if (!state.nutrition?.goal) return null;
  const food = state.body?.food || {};
  const past = days.filter((d) => d < today);
  // Without a goal no day can be on target.
  if (!state.nutrition?.goal || !past.some((d) => food[d]?.kcal != null)) return null;
  // Half for the calories, half for the protein. A day you didn't log can't be called good. Under the goal is fine while the
  // scale says you eat enough, as Progress › Health and the Food tab say: this never asks for more than they do.
  const enough = eatsEnough(state, today);
  const share = (d) => {
    const ate = food[d];
    if (ate?.kcal == null) return 0;
    const goal = kcalGoal(state, d);
    const fits = Math.abs(ate.kcal - goal) <= goal * 0.12 || (enough && ate.kcal < goal && ate.kcal >= goal * LEAST);
    return (fits ? 0.5 : 0) + ((ate.protein ?? 0) >= foodTargets(state, d).protein * 0.95 ? 0.5 : 0);
  };
  const good = past.filter((d) => share(d) === 1).length;
  return { key: 'food', icon: 'restaurant', label: 'Food', tab: 'train', view: 'calories', part: mean(past.map(share)), short: `${good} of ${plural(past.length, 'day')}`, note: `${good} of ${plural(past.length, 'day')} on target` };
}

function sleepArea(state, days) {
  const nights = days.map((d) => sleepMinutes(state.sleep?.[d])).filter((m) => m > 0);
  if (nights.length < 3) return null;
  const good = nights.filter((m) => m >= SLEEP_GOAL_MIN - NEAR).length;
  return { key: 'sleep', icon: 'moon', label: 'Sleep', tab: 'stats', part: good / nights.length, short: fmtDuration(Math.round(mean(nights))), note: `${fmtDuration(Math.round(mean(nights)))} a night` };
}

function moneyArea(state, today, days) {
  if (!state.money?.budget) return null;
  const kinds = days.map((d) => dayKind(state, d)).filter((k) => k !== 'empty' && k !== 'logged');
  if (!kinds.length) return null;
  const { left } = monthSummary(state, today);
  const over = kinds.filter((k) => k === 'over').length;
  const part = 1 - over / kinds.length;
  // A budget already gone counts however quiet this week was: slipping by a euro, out of hand from a tenth of it on.
  if (left != null && left < 0) {
    const far = Math.min(1, -left / state.money.budget / FAR_OVER);
    const month = GOOD - 0.05 - far * (GOOD - 0.25);
    const by = eur(Math.max(1, Math.round(-left)));
    // It says the one that pulls the corner in, and a month out of hand before a day.
    if (far === 1 || month <= part) return { key: 'money', icon: 'wallet', label: 'Money', tab: 'money', part: Math.min(month, part), short: `${by} over`, note: `${by} over this month` };
  }
  return { key: 'money', icon: 'wallet', label: 'Money', tab: 'money', part, short: over ? `${plural(over, 'day')} over` : 'In budget', note: over ? `${plural(over, 'day')} over budget` : 'Within budget' };
}

/**
 * The last seven days: { areas: [{ key, icon, label, tab, view, part (0 to 1), level, short, note }], weakest, strongest, lopsided },
 * or null with fewer than two areas to compare. `lopsided`: one is going well while another is out of hand.
 */
export function balance(state, today) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).filter((d) => !isVacation(state, d));
  if (days.length < 3) return null;
  const areas = [habitsArea(state, today, days), trainingArea(state, today, days), foodArea(state, today, days), sleepArea(state, days), moneyArea(state, today, days)]
    .filter(Boolean)
    .map((a) => ({ ...a, level: a.part >= GOOD ? 'good' : a.part >= LOW ? 'fair' : 'low' }));
  if (areas.length < 2) return null;
  const weakest = areas.reduce((a, b) => (b.part < a.part ? b : a));
  const strongest = areas.reduce((a, b) => (b.part > a.part ? b : a));
  return { areas, weakest, strongest, lopsided: weakest.level === 'low' && strongest.part - weakest.part >= GAP };
}

/** One sentence about it, for the card. */
export function balanceLine({ areas, weakest, strongest, lopsided }) {
  if (lopsided) return `You are strong on ${strongest.label.toLowerCase()}. What holds you back: ${weakest.label.toLowerCase()}.`;
  if (weakest.level === 'low') return `${weakest.label} needs you most.`;
  if (areas.every((a) => a.level === 'good')) return 'Everything is moving together. Keep it this way.';
  return `Even week. ${weakest.label} has the most to gain.`;
}
