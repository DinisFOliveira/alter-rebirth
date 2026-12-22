/**
 * What goes to and from Apple Health, worked out from the app's state. Nothing here talks to Health:
 * see health.js for that.
 */
import { nowHHMM } from './clock';
import { addDays, dayKey, parseDay } from './dates';
import { dayDiary } from './nutrition';
import { isWeekly } from './store';
import { sessionName } from './training';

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

const awakeMax = 90 * MIN; // awake for longer than this ends the night
const nightMin = 3 * HOUR; // shorter than this is a nap

/** Joins stretches into blocks: [{ start, end }]. Stretches from the watch and the iPhone may overlap. */
function blocks(samples) {
  const out = [];
  for (const { start, end } of [...samples].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && start - last.end <= awakeMax) last.end = Math.max(last.end, end);
    else out.push({ start, end });
  }
  return out;
}

/** The longest block that ended on each day; naps don't count. */
function nights(samples) {
  const out = {};
  for (const b of blocks(samples)) {
    const day = dayKey(new Date(b.end));
    const long = b.end - b.start;
    if (long >= nightMin && long < 20 * HOUR && !(out[day] && out[day].end - out[day].start >= long)) out[day] = b;
  }
  return out;
}

/** Nights by the day you woke up: { day: { bed, wake, from: 'health' } }. Time in bed only counts without sleep data. */
export function sleepByDay(samples) {
  const found = { ...nights(samples.filter((s) => !s.asleep)), ...nights(samples.filter((s) => s.asleep)) };
  const time = (ms) => nowHHMM(new Date(ms));
  return Object.fromEntries(Object.entries(found).map(([day, b]) => [day, { bed: time(b.start), wake: time(b.end), from: 'health' }]));
}

/** The goal in a habit's name: "Walk 10,000 steps" → 10000, "8k steps" → 8000. Null for other habits. */
export function stepGoal(name) {
  const m = /(\d+(?:[.,\s]\d{3})+|\d+(?:[.,]\d+)?)\s*(k)?\s*(?:\w+\s+)?steps\b/i.exec(name || '');
  if (!m) return null;
  const n = m[2] ? parseFloat(m[1].replace(',', '.')) * 1000 : parseInt(m[1].replace(/[.,\s]/g, ''), 10);
  return n >= 500 && n <= 100000 ? Math.round(n) : null;
}

/** The goal in a water habit's name, in ml: "Drink 3L of water" → 3000, "8 glasses of water" → 2000. Null for others. */
export function waterGoal(name) {
  if (!/\bwater\b/i.test(name || '')) return null;
  const m = /(\d+(?:[.,]\d+)?)\s*(ml|cl|l|lit(?:er|re)s?|glass(?:es)?)\b/i.exec(name);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  const n = parseFloat(m[1].replace(',', '.')) * (unit === 'ml' ? 1 : unit === 'cl' ? 10 : unit[0] === 'g' ? 250 : 1000);
  return n >= 250 && n <= 10000 ? Math.round(n) : null;
}

/** What Health counted today for a habit about steps or water: "6,240 steps", "1.75 L of water". Null for the rest. */
export function countedToday(habit, counts, today) {
  if (counts?.day !== today) return null;
  if (stepGoal(habit.name)) return `${counts.steps.toLocaleString('en-US')} steps`;
  // Nothing means you don't log water in Health, so there is nothing to show.
  if (waterGoal(habit.name) && counts.water > 0) return `${Math.floor(counts.water / 10) / 100} L of water`;
  return null;
}

/** Today's habits that the steps and water counted by Health complete, and that aren't ticked yet. */
export function countedDone(state, today, { steps, water }) {
  const done = state.completions[today] || [];
  const reached = (goal, n) => goal != null && n >= goal;
  return state.habits
    .filter((h) => !isWeekly(h) && !done.includes(h.id) && (reached(stepGoal(h.name), steps) || reached(waterGoal(h.name), water)))
    .map((h) => h.id);
}

/** A day's food totals to save, or null for a day with nothing logged. */
export function foodToSave(state, day) {
  const { totals, count } = dayDiary(state, day);
  if (!count) return null;
  const r = (n) => Math.round((n || 0) * 10) / 10;
  return { kcal: r(totals.kcal), protein: r(totals.protein), carbs: r(totals.carbs), fat: r(totals.fat) };
}

/** A finished workout to save, or null when there is none or its times make no sense (logged later). */
export function workoutToSave(state, day) {
  const s = state.training?.sessions?.[day];
  if (!s?.finished || !s.startedAt || !s.finishedAt || dayKey(new Date(s.startedAt)) !== day) return null;
  const long = s.finishedAt - s.startedAt;
  if (long < 5 * MIN || long > 5 * HOUR) return null;
  return { from: s.startedAt, to: s.finishedAt, name: sessionName(s) };
}
