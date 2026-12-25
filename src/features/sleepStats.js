/** What SleepChart.js draws: the last nights on one axis that runs from the evening into the morning. */
import { fromMin, minutesBetween, shiftTime, toMin } from './clock';
import { shiftDay } from './dates';
import { sleepGoal } from './habitGoals';
import { sleepMinutes } from './sleep';

export const NIGHTS = 14;
/** With fewer than these there is nothing to compare. */
export const MIN_NIGHTS = 3;

const middle = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Half a day away from the middle of your nights, on the hour: where the axis starts, so no night is cut in two. */
function axisStart(nights) {
  let x = 0;
  let y = 0;
  for (const n of nights) {
    const a = ((toMin(n.bed) + n.mins / 2) / 1440) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  const mid = (Math.atan2(y, x) / (2 * Math.PI)) * 1440;
  return fromMin(Math.round((mid - 720) / 60) * 60);
}

const WORDS = [
  [15, 'Like clockwork'],
  [30, 'Steady'],
  [55, 'A little uneven'],
  [Infinity, 'It moves around'],
];

/**
 * The last nights: { nights, logged, avg, usual, drift, word, axis, band }.
 * - nights: one for each day, oldest first: { day, bed, wake, mins, from, to }, or only { day } with nothing logged;
 *   `from` and `to` are minutes from the start of the axis (`axis.start`);
 * - drift: how far bed and wake times are from your usual ones, on average, in minutes;
 * - axis: { start, lo, hi, ticks: [{ at, label }] }; band: the hours you gave the app, if you did.
 */
export function sleepLook(state, today, count = NIGHTS) {
  const days = Array.from({ length: count }, (_, i) => shiftDay(today, i + 1 - count));
  const raw = days.map((day) => {
    const n = state.sleep?.[day];
    const mins = n?.bed && n?.wake ? sleepMinutes(n) : 0;
    return mins > 0 ? { day, bed: n.bed, wake: n.wake, mins } : { day };
  });
  const had = raw.filter((n) => n.mins);
  if (!had.length) return { nights: raw, logged: 0 };

  const start = axisStart(had);
  const place = (n) => {
    const from = minutesBetween(start, n.bed);
    return { ...n, from, to: from + n.mins };
  };
  const nights = raw.map((n) => (n.mins ? place(n) : n));
  const placed = nights.filter((n) => n.mins);
  const bed = middle(placed.map((n) => n.from));
  const wake = middle(placed.map((n) => n.to));
  const drift = Math.round((average(placed.map((n) => Math.abs(n.from - bed))) + average(placed.map((n) => Math.abs(n.to - wake)))) / 2 / 5) * 5;

  const plan = state.reminders?.schedule;
  const band = plan?.bed && plan?.wake ? place({ bed: plan.bed, wake: plan.wake, mins: minutesBetween(plan.bed, plan.wake) }) : null;
  const all = band ? [...placed, band] : placed;
  // Whole hours, with a little room, and never so tight that a short night looks long.
  let lo = Math.floor((Math.min(...all.map((n) => n.from)) - 10) / 60);
  let hi = Math.ceil((Math.max(...all.map((n) => n.to)) + 10) / 60);
  while (hi - lo < 9) {
    lo -= 1;
    if (hi - lo < 9) hi += 1;
  }
  const step = hi - lo > 14 ? 4 : hi - lo > 10 ? 3 : 2;
  // On even hours of the clock, so midnight is one of them.
  const clock = (h) => toMin(shiftTime(start, h * 60)) / 60;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
    .filter((h) => clock(h) % step === 0)
    .map((h) => ({ at: h * 60, label: shiftTime(start, h * 60) }));

  return {
    nights,
    logged: had.length,
    goal: sleepGoal(state),
    avg: Math.round(average(had.map((n) => n.mins))),
    usual: { bed: shiftTime(start, bed), wake: shiftTime(start, wake) },
    drift,
    word: WORDS.find(([to]) => drift <= to)[1],
    axis: { start, lo: lo * 60, hi: hi * 60, ticks },
    band,
  };
}
