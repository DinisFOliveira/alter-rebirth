/**
 * Focus as a night sky (pure: no React). Every block draws a figure of stars, star by star, while its minutes pass.
 * A finished one shines in the week's sky; one left early stays as far as it got, dimmer. Which figure a block gets
 * depends only on its day and its turn in that day, so blocks from before the sky existed have theirs too.
 */
import { dayKey, daysBetween, shiftDay } from './dates';
import { focusTimeOn, withBlock } from './life';

const F = (name, color, stars, lines) => ({ name, color, stars, lines });
const BLUE = '#A9CCFF';
const GOLD = '#FFE0A0';
const LILAC = '#CDB8FF';
const MINT = '#9BEBD3';
const ROSE = '#FFC2B8';

/**
 * Drawn in a 100 x 100 box. `lines` are strokes of the pen from star to star, in the order they are drawn; a stroke
 * with a single star is a star on its own.
 */
export const FIGURES = [
  F('The Paper Plane', BLUE, [[6, 44], [94, 10], [74, 80], [54, 64], [44, 92], [36, 57]], [[0, 1, 2, 3, 4, 5, 0], [5, 1], [3, 1]]),
  F('The Mug', GOLD, [[18, 38], [68, 38], [62, 92], [24, 92], [90, 46], [86, 72], [34, 26], [40, 8], [52, 26], [58, 8]], [[0, 3, 2, 1, 0], [1, 4, 5, 2], [6, 7], [8, 9]]),
  F('The Whale', BLUE, [[6, 62], [14, 42], [36, 32], [60, 42], [80, 58], [86, 38], [74, 22], [98, 24], [58, 80], [26, 82], [22, 56]], [[0, 1, 2, 3, 4, 5, 6], [5, 7], [4, 8, 9, 0], [10]]),
  F('The Key', LILAC, [[4, 46], [14, 26], [34, 26], [44, 46], [34, 66], [14, 66], [70, 46], [94, 46], [94, 68], [70, 64]], [[3, 2, 1, 0, 5, 4, 3, 6, 7, 8], [6, 9]]),
  F('The Crane', ROSE, [[6, 34], [22, 24], [40, 60], [50, 8], [62, 58], [96, 28], [50, 88]], [[0, 1, 2, 3, 4, 5], [4, 6, 2], [2, 4]]),
  F('The Cabin', GOLD, [[6, 48], [50, 10], [94, 48], [80, 48], [80, 92], [20, 92], [20, 48], [42, 92], [42, 66], [58, 66], [58, 92]], [[6, 0, 1, 2, 3, 6, 5, 4, 3], [7, 8, 9, 10]]),
  F('The Anchor', MINT, [[50, 6], [61, 16], [50, 26], [39, 16], [50, 92], [30, 40], [70, 40], [8, 56], [22, 80], [78, 80], [92, 56]], [[0, 1, 2, 3, 0], [2, 4], [5, 6], [4, 8, 7], [4, 9, 10]]),
  F('The Cat', LILAC, [[14, 10], [36, 30], [64, 30], [86, 10], [92, 58], [68, 88], [32, 88], [8, 58], [34, 54], [66, 54], [50, 70]], [[7, 0, 1, 2, 3, 4, 5, 6, 7], [8], [9], [10]]),
  F('The Sailboat', BLUE, [[6, 70], [26, 92], [74, 92], [94, 70], [50, 70], [50, 6], [84, 58], [20, 58]], [[0, 1, 2, 3, 4, 0], [4, 5, 6, 7, 5]]),
  F('The Dumbbell', ROSE, [[6, 50], [18, 50], [18, 28], [34, 16], [34, 84], [18, 72], [66, 50], [66, 16], [82, 28], [82, 72], [66, 84], [82, 50], [94, 50], [34, 50]], [[0, 1, 2, 3, 13, 4, 5, 1], [13, 6, 7, 8, 11, 9, 10, 6], [11, 12]]),
  F('The Rocket', GOLD, [[50, 2], [68, 28], [68, 62], [88, 86], [60, 76], [40, 76], [12, 86], [32, 62], [32, 28], [50, 40], [50, 98]], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 0], [9], [5, 10, 4]]),
  F('The Umbrella', MINT, [[4, 50], [20, 22], [50, 8], [80, 22], [96, 50], [72, 42], [50, 50], [28, 42], [50, 86], [60, 94], [70, 86]], [[0, 1, 2, 3, 4, 5, 6, 7, 0], [2, 6, 8, 9, 10]]),
  F('The Fish', ROSE, [[4, 52], [30, 26], [58, 30], [76, 50], [96, 26], [96, 76], [58, 72], [30, 76], [24, 46]], [[0, 1, 2, 3, 6, 7, 0], [3, 4, 5, 3], [8]]),
  F('The Open Book', LILAC, [[50, 30], [28, 18], [6, 26], [6, 78], [28, 70], [50, 82], [72, 70], [94, 78], [94, 26], [72, 18]], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0], [0, 5]]),
  F('The Lightbulb', GOLD, [[50, 4], [76, 16], [86, 42], [66, 66], [62, 90], [38, 90], [34, 66], [14, 42], [24, 16], [38, 42], [50, 52], [62, 42]], [[6, 7, 8, 0, 1, 2, 3, 6, 5, 4, 3], [9, 10, 11]]),
  F('The Crown', GOLD, [[12, 82], [6, 28], [30, 52], [50, 14], [70, 52], [94, 28], [88, 82]], [[0, 1, 2, 3, 4, 5, 6, 0]]),
];

/** A star on its own takes as long as a short line. */
const ALONE = 10;

const n1 = (n) => Math.round(n * 10) / 10;
const span = (f, a, b) => Math.hypot(f.stars[b][0] - f.stars[a][0], f.stars[b][1] - f.stars[a][1]);
const steps = (f) => f.lines.flatMap((l) => (l.length === 1 ? [[l[0], l[0]]] : l.slice(1).map((to, i) => [l[i], to])));

/**
 * A figure drawn as far as `share` (0 to 1): the lines so far as one path, the stars lit (true/false by index), how
 * many they are, and where the pen is now. The first star is there from the start.
 */
export function drawnTo(figure, share) {
  const all = steps(figure);
  const long = all.map(([a, b]) => (a === b ? ALONE : span(figure, a, b)));
  let left = Math.max(0, Math.min(1, share || 0)) * long.reduce((n, l) => n + l, 0);
  const whole = share >= 1;
  const lit = figure.stars.map(() => whole);
  let path = '';
  let pen = figure.stars[all[0][0]];
  let at = -1;
  for (let i = 0; i < all.length && (whole || left > 0 || i === 0); i += 1) {
    const [a, b] = all[i];
    const [ax, ay] = figure.stars[a];
    const part = whole ? 1 : Math.min(1, left / long[i]);
    left -= long[i];
    if (a === b) {
      // It lights up at the end of its turn.
      if (part >= 1) lit[a] = true;
      if (part > 0) pen = [ax, ay];
      continue;
    }
    lit[a] = true;
    const [bx, by] = figure.stars[b];
    pen = [ax + (bx - ax) * part, ay + (by - ay) * part];
    if (part >= 1) lit[b] = true;
    if (part > 0) {
      path += `${at === a ? '' : `M${n1(ax)} ${n1(ay)}`}L${n1(pen[0])} ${n1(pen[1])}`;
      at = part >= 1 ? b : -1;
    }
  }
  return { path, lit, count: lit.filter(Boolean).length, pen };
}

/** The figure of a day's block, `turn` 0 for the first one. The same figure never comes twice in a day of up to sixteen. */
export function figureOf(day, turn) {
  const n = daysBetween('2026-01-01', day) * 5 + turn;
  return FIGURES[((n % FIGURES.length) + FIGURES.length) % FIGURES.length];
}

/** Everything a day drew, in order: [{ figure, share }], where a share under 1 is a block left early. */
export function skyOf(state, day) {
  const blocks = state.focus?.[day] || 0;
  const left = [...(state.focusLeft?.[day] || [])].sort((a, b) => a.n - b.n);
  const out = [];
  let done = 0;
  while (done < blocks || left.length) {
    const early = left.length && (left[0].n <= out.length || done >= blocks);
    if (!early) done += 1;
    out.push({ figure: figureOf(day, out.length), share: early ? left.shift().p : 1 });
  }
  return out;
}

/** The figure the block being drawn now gets: the next of the day it ends on. */
export const nextFigure = (state, day) => figureOf(day, (state.focus?.[day] || 0) + (state.focusLeft?.[day]?.length || 0));

/** How far a timer is, from 0 to 1. Only the clock counts, so it's right after hours in the background. */
export const timerShare = ({ startedAt, endsAt }, nowMs) => (endsAt > startedAt ? Math.max(0, Math.min(1, (nowMs - startedAt) / (endsAt - startedAt))) : 1);

/** Kept of the ones left early: enough for the sky of the last weeks. */
const KEEP_DAYS = 120;

/** `focusLeft` with a block left now: what it drew stays. Left in the first minute, there is nothing to keep. */
export function withLeft(state, timer, nowMs) {
  const p = Math.round(timerShare(timer, nowMs) * 100) / 100;
  if (nowMs - timer.startedAt < 60000 || p <= 0) return {};
  const day = dayKey(new Date(nowMs));
  const old = Object.entries(state.focusLeft || {}).filter(([d]) => daysBetween(d, day) < KEEP_DAYS);
  const there = state.focusLeft?.[day] || [];
  return { focusLeft: { ...Object.fromEntries(old), [day]: [...there, { n: (state.focus?.[day] || 0) + there.length, p: Math.min(0.99, p) }] } };
}

// ---------- The numbers ----------

/** All the minutes there are, ever. */
export function focusTotal(state) {
  const days = new Set([...Object.keys(state.focus || {}), ...Object.keys(state.focusTime || {})]);
  let sum = 0;
  for (const d of days) sum += focusTimeOn(state, d) || 0;
  return sum;
}

/** Hours of focus worth a party and a full moon. */
export const FOCUS_HOURS = [10, 25, 50, 100, 250, 500, 1000];

/** The moons: full for the hours reached, the next one as full as the way there, the rest still dark. */
export function focusMoons(minutes) {
  const at = FOCUS_HOURS.findIndex((h) => minutes < h * 60);
  return FOCUS_HOURS.map((hours, i) => ({ hours, share: at < 0 || i < at ? 1 : i === at ? minutes / (hours * 60) : 0, next: i === at }));
}

/** The round number of hours a block takes you over (the highest), or null. Hours from before are never news. */
export function hoursCrossed(before, after) {
  return [...FOCUS_HOURS].reverse().find((h) => before < h * 60 && after >= h * 60) ?? null;
}

/** The round number of hours finishing this timer reaches, or null. */
export const blockHours = (state, timer) => hoursCrossed(focusTotal(state), focusTotal({ ...state, ...withBlock(state, timer) }));

const USUAL_DAYS = 56;

/**
 * The week from `monday`: its days ({ day, minutes, sky, future }), all its minutes, and your usual day of focus: the
 * average of the days with some in the eight weeks before (null with fewer than three to go by).
 */
export function focusWeek(state, monday, today) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(monday, i);
    return { day, minutes: focusTimeOn(state, day) || 0, sky: skyOf(state, day), future: day > today };
  });
  const before = Array.from({ length: USUAL_DAYS }, (_, i) => focusTimeOn(state, shiftDay(monday, -i - 1)) || 0).filter((m) => m > 0);
  return {
    days,
    minutes: days.reduce((n, d) => n + d.minutes, 0),
    usual: before.length >= 3 ? Math.round(before.reduce((n, m) => n + m, 0) / before.length) : null,
  };
}

/** "45 min", "2 h", "3 h 20". */
export function focusText(minutes) {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`;
}

/** The lit part of a moon of radius `r` at (cx, cy), waxing from the right: `share` 0 is new, 1 is full. */
export function moonPath(cx, cy, r, share) {
  const f = Math.max(0, Math.min(1, share));
  const inner = n1(r * Math.abs(1 - 2 * f));
  return `M${n1(cx)} ${n1(cy - r)}A${r} ${r} 0 0 1 ${n1(cx)} ${n1(cy + r)}A${inner} ${r} 0 0 ${f > 0.5 ? 1 : 0} ${n1(cx)} ${n1(cy - r)}Z`;
}
