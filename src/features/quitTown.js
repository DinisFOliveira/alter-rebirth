/**
 * The town across the water from a quit's lighthouse (pure: no React). Every clean day one boat gets home and one window
 * lights up, for good. Houses come one by one, along the shore first and then up the hill, so no two days look the same
 * and nothing already lit ever moves. Units: the height of the scene is 200.
 */
import { randomOf } from './gardenArt';

/** A window for each day of the first year. After that the town is all lit. */
export const WINDOWS = 365;

const GAP = 3.1; // between windows
const PANE = 1.75; // a window
const SHORE = 126; // how far along the coast the houses go
const ROWS = [0, 1, 2, 3, 4].map((i) => ({ from: 3 + i * 4, up: i * 13 })); // from the shore up the hill; the year fits in four

const n1 = (n) => Math.round(n * 10) / 10;
const towns = new Map();

/** The town of a quit: its houses in the order they come, { row, x, y, w, h, roof, first }, and its windows, [x, y]; y goes up from the water. */
export function townOf(id) {
  const known = towns.get(id);
  if (known) return known;
  const random = randomOf(`town${id}`);
  const houses = [];
  const windows = [];
  for (const [row, { from, up }] of ROWS.entries()) {
    for (let x = from; windows.length < WINDOWS; ) {
      const cols = 3 + Math.floor(random() * 2);
      const rows = 4 + Math.floor(random() * 2);
      const w = cols * GAP + 1.7;
      if (x + w > SHORE) break;
      const h = rows * GAP + 2.4;
      // Only the windows that the houses in front leave in sight: every clean day has to show. Not in line: people don't go
      // home in order.
      const all = Array.from({ length: cols * rows }, (_, i) => [x + 1.6 + (i % cols) * GAP, up + 1.8 + Math.floor(i / cols) * GAP]).filter(
        ([wx, wy]) => !houses.some((o) => o.row < row && wx + PANE > o.x && wx < o.x + o.w && wy < o.y + o.h + o.roof)
      );
      if (all.length) houses.push({ row, x, y: up, w, h, roof: random() < 0.5 ? 0 : 2 + random() * 1.5, first: windows.length });
      for (let i = all.length - 1; i > 0; i -= 1) {
        const k = Math.floor(random() * (i + 1));
        [all[i], all[k]] = [all[k], all[i]];
      }
      windows.push(...all);
      x += w + 0.5 + random();
    }
  }
  const town = { houses, windows: windows.slice(0, WINDOWS) };
  towns.set(id, town);
  return town;
}

/**
 * The town after `home` boats, as paths: its `rows` from the hill down to the shore, each with its houses, the lit windows
 * and the dark ones of the house that is filling up, and where the newest one is ([x, y], or null). y is negative: up
 * from the water.
 */
export function townPaths(id, home) {
  const { houses, windows } = townOf(id);
  const n = Math.min(home, windows.length);
  const pane = ([x, y]) => `M${n1(x)} ${n1(-y - PANE)}h${PANE}v${PANE}h${-PANE}Z`;
  const there = houses.filter((h) => h.first < n);
  const end = (h) => houses[houses.indexOf(h) + 1]?.first ?? windows.length;
  const box = (h) => `M${n1(h.x)} ${n1(-h.y)}v${n1(-h.h)}${h.roof ? `l${n1(h.w / 2)} ${n1(-h.roof)}l${n1(h.w / 2)} ${n1(h.roof)}` : `h${n1(h.w)}`}v${n1(h.h)}Z`;
  return {
    rows: ROWS.map((_, row) => there.filter((h) => h.row === row))
      .filter((row) => row.length)
      .reverse()
      .map((row) => {
        const [from, to] = [row[0].first, end(row[row.length - 1])];
        return { key: row[0].row, houses: row.map(box).join(''), lit: windows.slice(from, Math.min(n, to)).map(pane).join(''), dark: windows.slice(Math.max(n, from), to).map(pane).join('') };
      }),
    newest: n ? [windows[n - 1][0] + PANE / 2, -windows[n - 1][1] - PANE / 2] : null,
  };
}
