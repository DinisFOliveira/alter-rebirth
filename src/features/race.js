/**
 * The race on the leaderboard (pure logic): who is on the chart, the line that brought each of them here, and where
 * everything goes on the screen. Every line ends at its result, so the first one is always on top.
 */
import { daysBetween } from './dates';
import { liftTable, monthTable, muscleTable, weekTable } from './board';
import { capped, placesOf, pointsIn, worth } from './strongest';
import { weekStart } from './training';

/** More lines than this can't be told apart. The table has everyone. */
const MOST = 6;
/** In this order, which stays easy to tell apart for people who mix up colours. Yours is white. */
const HUES = ['#3987E5', '#D95926', '#199E70', '#9085E9', '#C98500', '#D55181'];
const MINE = '#F2F2F7';
const REST = '#6C6C80';

/** Everyone's colour and initials, the same in every table: { id: { color, short } }. */
export function looks({ members, id }) {
  const others = members.filter((m) => m.id !== id).sort((a, b) => a.id.localeCompare(b.id));
  const first = (m) => Array.from(m.name)[0].toUpperCase();
  const short = (m) => (members.some((x) => x !== m && first(x) === first(m)) ? first(m) + (Array.from(m.name)[1] || '').toLowerCase() : first(m));
  return Object.fromEntries(members.map((m) => [m.id, { color: m.id === id ? MINE : HUES[others.indexOf(m)] || REST, short: short(m) }]));
}

/** A list of numbers that knows nothing of the last `late` steps, up to now: nothing changed since. */
const upTo = (list, late) => (late > 0 ? [...list.slice(late), ...Array(Math.min(late, list.length)).fill(list[list.length - 1])] : list);

/** How many days the month of a day has. */
export const monthDays = (day) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0).getDate();

/** Someone's line: [[x from 0 to 1, value]], oldest first. */
function pointsOf({ scores }, view, of, today) {
  const { week, past, lifts, records } = scores;
  const from = weekStart(today);
  // Counted from zero, a step a day: up to today, and the days to come stay empty.
  const daily = (by, days, of) => [0, ...Array.from({ length: days }, (_, i) => by[Math.min(i, by.length - 1)] || 0)].map((v, i) => [i / of, v]);
  if (view === 'week') return daily(week?.from === from ? week.by || [week.sets] : [], daysBetween(from, today) + 1, 7);
  if (view === 'month') return daily(records?.month === today.slice(0, 7) ? records.by : [], Number(today.slice(8)), monthDays(today));
  const late = week?.from ? Math.max(0, daysBetween(week.from, from) / 7) : 0;
  const lineOf = (lift) => {
    const end = worth(lift, lifts[lift]);
    const line = past?.[lift]?.length > 1 ? past[lift] : [end, end];
    return upTo([...line.slice(0, -1), end], late);
  };
  // A muscle goes by several exercises, so it is worked out again for each of those weeks.
  const lines = view === 'body' ? Object.keys(lifts).filter((lift) => placesOf(lift).length).map((lift) => [lift, lineOf(lift).map((v) => v && capped(lift, v, lifts[lift][0]))]) : [];
  const weeks = Math.max(2, ...lines.map((l) => l[1].length));
  const at = (i) => pointsIn(Object.fromEntries(lines.map(([lift, line]) => [lift, line[line.length - weeks + i]]).filter((x) => x[1] != null)), of)?.points;
  const list = view === 'body' ? Array.from({ length: weeks }, (_, i) => at(i)) : lineOf(of);
  return list.map((v, i) => [i / (list.length - 1), v]).filter((p) => p[1] != null);
}

/** { rows (the whole table), lines: [{ id, me, points }], the first on top }. Without lines there is no race yet. */
export function raceOf(board, view, of, today) {
  const rows = view === 'week' ? weekTable(board, today) : view === 'month' ? monthTable(board, today) : view === 'body' ? muscleTable(board, of) : liftTable(board, of);
  const mine = rows.findIndex((r) => r.me);
  const shown = mine < MOST ? rows.slice(0, MOST) : [...rows.slice(0, MOST - 1), rows[mine]];
  const lines = shown.map(({ id, me }) => ({ id, me, points: pointsOf(board.members.find((m) => m.id === id), view, of, today) }));
  return { rows, lines: rows[0]?.score ? lines : [] };
}

/** Two or three round numbers inside a range, to read the chart by. */
export function ticksOf(lo, hi) {
  if (!(hi > lo)) return [];
  const raw = (hi - lo) / 2.5;
  const ten = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step); v * step <= hi; v += 1) out.push(Math.round(v * step * 1000) / 1000);
  return out;
}

/** Heights, top first, moved apart until none is closer than `gap`. The first keeps its own as long as all fit above `bottom`. */
export function spread(ys, gap, bottom) {
  const out = [...ys];
  for (let i = 1; i < out.length; i += 1) out[i] = Math.max(out[i], out[i - 1] + gap);
  if (out.length) out[out.length - 1] = Math.min(out[out.length - 1], bottom);
  for (let i = out.length - 2; i >= 0; i -= 1) out[i] = Math.min(out[i], out[i + 1] - gap);
  return out;
}

/** A smooth line through points that never goes higher or lower than they do (monotone cubic): x → y. */
export function smooth(pts) {
  const n = pts.length;
  if (n < 2) return () => pts[0][1];
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
  const m = pts.map((_, i) => (i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n - 1][0]) return pts[n - 1][1];
    const i = pts.findIndex((p, k) => k > 0 && x <= p[0]) - 1;
    const h = pts[i + 1][0] - pts[i][0];
    const t = (x - pts[i][0]) / h;
    const [a, b] = [1 - t, t];
    return pts[i][1] * (1 + 2 * t) * a * a + h * m[i] * t * a * a + pts[i + 1][1] * b * b * (3 - 2 * t) - h * m[i + 1] * b * b * a;
  };
}

const FRAMES = 48;

/**
 * Where it all goes in a box of `width` × `height`: { from, now, to, floor, ticks: [{ v, y }],
 * runs: [{ id, me, lead, path, thread, xs, ys }] }. xs and ys are where someone is at each of the frames: they run
 * along their line, which ends at their real result, and stop beside it, one under the other in the order of the
 * table. A `thread` ties them to the end of the line.
 */
export function layRace(lines, { width, height, top, bottom, side, gap }) {
  const all = lines.flatMap((l) => l.points.map((p) => p[1]));
  const hi = Math.max(...all);
  const least = Math.min(...all);
  // From zero when they start there; a lift from a little under the lowest.
  const lo = least > 0 ? least - (hi - least || hi) * 0.12 : 0;
  const floor = height - bottom;
  const yOf = (v) => floor - ((v - lo) / (hi - lo || 1)) * (floor - top);
  const left = 8;
  const xOf = (x) => left + x * (width - left - side);
  const ends = spread(lines.map((l) => yOf(l.points[l.points.length - 1][1])), gap, floor);
  const now = xOf(Math.max(...lines.map((l) => l.points[l.points.length - 1][0])));
  const to = now + side * 0.6;
  const runs = lines.map(({ id, me, points }, k) => {
    const pts = points.map(([x, v]) => [xOf(x), yOf(v)]);
    const at = smooth(pts);
    const end = pts[pts.length - 1][1];
    const xs = Array.from({ length: FRAMES + 1 }, (_, i) => Math.max(pts[0][0], left + ((to - left) * i) / FRAMES));
    const ys = xs.map((x) => (x <= now ? at(x) : end + ((ends[k] - end) * (x - now)) / (to - now)));
    const path = [...xs.filter((x) => x < now), now].map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${at(x).toFixed(1)}`).join('');
    return { id, me, lead: k === 0, path, thread: `M${now.toFixed(1)},${end.toFixed(1)}L${to.toFixed(1)},${ends[k].toFixed(1)}`, xs, ys };
  });
  return { from: left, to, now, floor, ticks: ticksOf(lo, hi).map((v) => ({ v, y: yOf(v) })), runs };
}
