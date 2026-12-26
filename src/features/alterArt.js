import { STAGES } from './alter';

/**
 * How the alter is drawn (no React): one character in ten ages, on a 200 x 200 sheet.
 * What makes it the same one at every level: the lock of hair between the eyes, the scarf, and the star in the
 * chest, which is a dead stone at first. Hood up while it sleeps, down once a spark catches; then armour, piece by
 * piece, whiter each time; then the wings; then the crown and the sun.
 *
 * `alterArt(stage)` gives lists of paths, each { d, f fill, s stroke, w its width, so its opacity, o the fill's }.
 * A colour starting with $ is one of `defs`. `sil` marks the shapes that make the outline: a locked alter is only
 * those, in black. `fine` marks what is too thin for the small sizes.
 * Paths only use M L C Q Z with absolute points, so they can be moved, turned and mirrored as text.
 */

const D = Math.PI / 180;
const r1 = (n) => Math.round(n * 10) / 10;
const pt = (x, y) => `${r1(x)} ${r1(y)}`;
const move = (d, fn) => d.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) => pt(...fn(Number(x), Number(y))));
/** The left half and its mirror, as one path. */
const both = (d) => `${d} ${move(d, (x, y) => [200 - x, y])}`;
const K = 0.552; // a quarter of a circle as a curve
const disc = (x, y, r) =>
  `M${pt(x - r, y)} C${pt(x - r, y - r * K)} ${pt(x - r * K, y - r)} ${pt(x, y - r)} C${pt(x + r * K, y - r)} ${pt(x + r, y - r * K)} ${pt(x + r, y)} C${pt(x + r, y + r * K)} ${pt(x + r * K, y + r)} ${pt(x, y + r)} C${pt(x - r * K, y + r)} ${pt(x - r, y + r * K)} ${pt(x - r, y)} Z`;
/** Four points: with curved sides it is a star, with `k` at 0.5 a diamond. */
const star = (x, y, h, w = h, k = 0.14) => {
  const p = (a, b) => pt(x + a, y + b);
  return `M${p(0, -h)} Q${p(w * k, -h * k)} ${p(w, 0)} Q${p(w * k, h * k)} ${p(0, h)} Q${p(-w * k, h * k)} ${p(-w, 0)} Q${p(-w * k, -h * k)} ${p(0, -h)} Z`;
};
/** `n` thin wedges around (x, y): from radius `from`, each as long and as wide as `size(i)` says. */
const rays = (n, x, y, from, size) =>
  Array.from({ length: n }, (_, i) => {
    const [to, wide, blunt] = size(i);
    const at = (r, a) => pt(x + Math.sin(a) * r, y - Math.cos(a) * r);
    const a = (i / n) * 2 * Math.PI;
    return blunt ? `M${at(from, a)} L${at(to, a - wide)} L${at(to, a + wide)} Z` : `M${at(from, a - wide)} L${at(to, a)} L${at(from, a + wide)} Z`;
  }).join(' ');

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

/** The colours of a stage, made from its two in STAGES: from the darkest line to nearly white. */
const tones = ({ color, glow }) => ({
  ink: mix(glow, '#05050C', 0.82),
  deep: mix(glow, '#0A0A18', 0.55),
  dark: glow,
  mid: mix(glow, color, 0.42),
  base: color,
  light: mix(color, '#FFFFFF', 0.45),
  pale: mix(color, '#FFFFFF', 0.8),
});

/** Its armour is light made hard: dark steel at first, white at the end. */
const armour = (c, lv) =>
  ({
    5: [[0, c.base], [0.4, c.mid], [1, c.dark]],
    6: [[0, c.light], [0.3, c.base], [0.7, c.mid], [1, c.dark]],
    7: [[0, c.light], [0.45, c.base], [1, c.mid]],
    8: [[0, c.pale], [0.35, c.light], [0.75, c.base], [1, c.mid]],
    9: [[0, '#FFFFFF'], [0.3, c.pale], [0.7, c.light], [1, c.base]],
    10: [[0, '#FFFFFF'], [0.45, '#FFF8E6'], [0.8, c.pale], [1, c.light]],
  })[lv] ?? [[0, c.base], [1, c.mid]];

// How it holds itself: the head (x, y, how far it falls to the side) and the height of the shoulders, straighter
// and taller at every level. `k` is its size, measured from the floor: smaller at the end, to leave room for the wings.
const FLOOR = 182;
const POSE = [
  { x: 94, y: 108, turn: -15, s: 143, k: 1 },
  { x: 97, y: 96, turn: -7, s: 133, k: 1 },
  { x: 100, y: 85, turn: 0, s: 122, k: 1 },
  { x: 100, y: 81, turn: 0, s: 116, k: 1 },
  { x: 100, y: 78, turn: 0, s: 113, k: 1 },
  { x: 100, y: 76, turn: 0, s: 111, k: 0.99 },
  { x: 100, y: 74, turn: 0, s: 109, k: 0.96 },
  { x: 100, y: 71, turn: 0, s: 106, k: 0.9 },
  { x: 100, y: 71, turn: 0, s: 106, k: 0.9 },
  { x: 100, y: 70, turn: 0, s: 105, k: 0.88 },
];

// ---------- The head, around (0, 0), between the eyes ----------

const FACE = 'M-17 -6 C-17 5 -14.5 12 -8 18.5 C-4.5 22 -2 23.5 0 23.5 C2 23.5 4.5 22 8 18.5 C14.5 12 17 5 17 -6 C17 -19 10 -25 0 -25 C-10 -25 -17 -19 -17 -6 Z';
const CHEEK = 'M16.8 -4 C17 5 14.5 12 8 18.5 C4.5 22 2 23.5 0 23.5 C5 20 10.5 14 12.5 7 C14 2.5 14.5 0 16.8 -4 Z';
const HAIR =
  'M-14 24 C-21 18 -25.5 9 -25 -2 L-31 -4 C-27.5 -8 -26 -12 -25.5 -16 L-32 -22 C-26 -23 -22.5 -26 -19 -30 L-23 -38 C-15 -36 -10 -37 -4 -40 C3 -44 13 -48 25 -46 C20 -43 18 -40 18 -36 C23.5 -32 26.5 -27 27 -22 L33.5 -19.5 C29 -16 27 -11.5 26.5 -6 L31 -2 C27.5 0 25.5 3 24.5 8 C22.5 15 19 20 14 24 C10 17 -10 17 -14 24 Z';
const FRINGE =
  'M6 -34 C-9 -35 -22.5 -24 -23 -6 C-23 3 -21.5 11 -17 18 C-17.5 8 -17 0 -14.5 -6.5 C-13.5 -5 -12.5 -4 -11 -3 C-11.5 -7.5 -10 -11.5 -7 -15 C-6 -9.5 -3.5 -3.5 1.5 2.5 C1 -5 2.5 -10.5 6.5 -15.5 C8 -10.5 10.5 -6.5 14 -4 C13.5 -6.5 13.5 -8.5 14 -10.5 C17 -3 18 7 17 18 C21.5 11 23 3 23 -6 C23 -20 17 -30 6 -34 Z';
const STRANDS = 'M5 -32 C-3 -29 -7 -23 -7 -15 M5 -32 C2 -26 4 -20 6.5 -15.5 M-4 -32 C-13 -27 -16 -17 -14.5 -6.5 M12 -30 C15 -24 15.5 -17 14 -10.5';
const SHEEN = 'M-19 -15 C-17 -23 -11 -28 -3 -29 C-7 -26 -9.5 -23 -10.5 -19 L-13 -21 L-14.5 -15.5 L-16.5 -18 Z M7 -28 C12.5 -25.5 16.5 -21 18 -14.5 L15.5 -17.5 L14 -14 C13 -19 11 -24 7 -28 Z';
const HOOD = 'M-31 36 C-29 14 -33 -6 -24 -24 C-17 -37 -7 -43 7 -47 C11 -39.5 21 -34 26 -21 C32 -5 29 14 31 36 C18 42 -18 42 -31 36 Z';
const HOOD_INSIDE = 'M1 -35 C-14 -33 -22.5 -20 -22.5 -4 C-22.5 11 -15 24 0 30 C15 24 22.5 11 22.5 -4 C22.5 -20 15 -33 1 -35 Z';
const HOOD_FOLDS = 'M2 -41 C-10 -36 -21 -27 -26 -8 M12 -36 C19 -30 25 -20 27 -4 M-28 30 C-25 20 -24.5 10 -26 2 M28 30 C25.5 20 25 12 26.5 4';

// The left eye of each look, and what goes with it. The right one is its mirror.
const EYES = {
  open: 'M-13.8 0.8 C-12 -3.4 -6.5 -3.4 -3.6 2.4 C-6 5.9 -11.6 5.6 -13.8 0.8 Z',
  half: 'M-13.4 3 C-10 1.8 -6.5 1.8 -3.8 3.4 C-6.4 5.9 -11 6 -13.4 3 Z',
  bright: 'M-15.5 -2 C-12.5 -5 -6.5 -4.2 -3.2 2.6 C-6 6.6 -12.8 6 -15.5 -2 Z',
};
const LIDS = 'M-13.2 2.6 C-10.5 5.4 -6.5 5.6 -4 3.4'; // shut
const HEAVY = 'M-14.2 1.8 C-11 -1.4 -6 -1.2 -3.2 2.6'; // the lid over a tired eye
const FLAME = 'M-14 -2.5 C-19 -5 -20.5 -10 -26 -12.5 C-23.5 -6 -20 1.5 -12.5 3.5 Z'; // light that escapes from it
const MOUTH = {
  calm: 'M-3 13.5 C-1 14.5 1 14.5 3 13.5',
  tired: 'M-2.6 14.4 C-1 13.6 1 13.6 2.6 14.4',
  proud: 'M-4.6 12.4 C-2 15.8 2 15.8 4.6 12.4',
};

// ---------- The body: its left half, from the middle of the shoulders ----------

const ARM = 'M-27 -3 C-40 -3 -48 2 -50 12 C-52 21 -53.5 29 -54 37 C-54.5 46 -54 52 -52 58 L-43 58 C-42 51 -43 45 -43 38 C-42 30 -38 24 -30 18 Z';
const ARM_EDGE = 'M-50 12 C-52 21 -53.5 29 -54 37 C-54.5 46 -54 52 -52 58';
const HAND = 'M-52.5 58 C-54.5 63 -53 69 -48.5 71 C-44.5 72 -41.5 69 -41.8 64 L-42.8 58 Z';
const COAT = 'M0 -8 L-13 -7 C-22 -2 -31 -1 -38 3 C-38 16 -32 28 -21 40 C-22 50 -26 60 -34 69 L-19 61 C-13 64 -6 69 0 76 Z';
const COAT_HEM = 'M-34 69 L-19 61 C-13 64 -6 69 0 76';
const LAPEL = 'M-14 -4 C-24 2 -29 7 -31 13 L-23 16 L-25 21 C-19 29 -10 36 0 43 C-5 32 -12 14 -14 -4 Z';
const BELT = 'M-21.5 40 L-22 47 C-14 50 -6 51 0 51 L0 44 C-7 44 -14 43 -21.5 40 Z';
const CAPE = 'M0 -10 L-20 -9 C-42 -7 -55 4 -60 26 C-63 42 -68 56 -78 66 L-66 65 L-61 73 L-49 66 L-38 73 L-27 65 L0 60 Z';
const CAPE_HEM = 'M-60 26 C-63 42 -68 56 -78 66 L-66 65 L-61 73 L-49 66 L-38 73';
const PLATE = 'M0 8 L-11 1 C-20 3 -29 5 -37 10 C-36 21 -31 30 -22 36 C-14 37 -6 41 0 46 Z';
const PLATE_EDGE = 'M0 13 L-11 6 C-19 8 -26 10 -32 13 C-31 21 -27 28 -20 32 C-13 33 -6 36 0 40';
const BANDS = ['M0 49 C-7 45 -14 42 -21 40 L-20 47 C-13 49 -6 52 0 56 Z', 'M0 59 C-7 55 -13 52 -20 50 L-23 57 C-14 59 -6 62 0 66 Z'];
const GUARD = 'M-41.5 36 L-42 58 C-45 61 -50 61 -53.5 58 C-56 49 -57 41 -61 31 C-55 34 -47 37 -41.5 36 Z';
// Three plates on the shoulder, the lowest first, and the edges that catch the light.
const SHOULDER = [
  'M-55 14 C-57 22 -58 30 -62 39 C-52 33 -43 25 -34 22 C-31 17 -30 12 -29 8 C-40 6 -50 9 -55 14 Z',
  'M-57 5 C-59 11 -61 18 -67 26 C-56 22 -43 15 -29 16 C-27 11 -26 6 -25 1 C-38 -2 -50 0 -57 5 Z',
  'M-21 -7 C-28 -13 -43 -14 -52 -8 C-58 -3 -62 5 -69 11 C-56 10 -41 4 -26 7 C-23 3 -21 -1 -21 -7 Z',
];
const SHOULDER_TALL = 'M-21 -7 C-29 -13 -39 -14 -47 -12 C-55 -13 -62 -18 -67 -28 C-70 -13 -68 2 -63 13 C-52 9 -39 5 -26 7 C-23 3 -21 -1 -21 -7 Z';
const SHOULDER_EDGE = 'M-62 11 C-52 9 -40 4.5 -26 7 M-65 25 C-55 21 -43 15 -29 16 M-60 38 C-51 32 -43 25 -34 22';
// Cracks in the cloak while it sleeps; light runs through them when it wakes.
const VEINS = 'M-3 20 L-10 15 L-13 8 L-22 4 M-10 15 L-19 17 L-26 25 M-3 29 L-9 36 L-8 45 L-14 53 M-9 36 L-17 38';
const SCARF = 'M-22 -16 C-12 -8 12 -8 22 -17 C27 -10 27 -3 22 2 C9 12 -10 12 -23 1 C-27 -4 -26 -11 -22 -16 Z';
const SCARF_FOLDS = 'M-24 -7 C-12 3 8 5 24 -9 M-20 3 C-6 5 14 4 24 -4';
const SCARF_HANGS = 'M-19 0 C-24 11 -25 21 -29 33 L-23 31 L-18 37 C-16 26 -13 16 -10 7 Z';
const SCARF_FLIES =
  'M16 0 C32 4 40 -8 52 -2 C62 3 70 -2 80 -4 C76 2 74 5 70 8 L75 13 C64 14 56 14 48 11 C38 8 30 14 16 10 Z M16 -8 C32 -2 38 -20 54 -18 C66 -16 72 -26 86 -32 C84 -22 81 -17 76 -12 L84 -8 C72 -3 62 -6 52 -7 C40 -8 34 8 16 4 Z';

// ---------- The wings ----------

/** One feather from (x, y), pointing at `a` degrees (0 is up, 90 is out), as [outline, its upper edge]. */
function feather(x, y, a, len, wide) {
  const [ux, uy] = [-Math.sin(a * D), -Math.cos(a * D)];
  const [vx, vy] = [uy, -ux]; // towards the next feather down
  const at = (t, o) => pt(x + ux * len * t + vx * o, y + uy * len * t + vy * o);
  const top = `M${at(0, -wide * 0.3)} C${at(0.35, -wide * 0.6 - len * 0.05)} ${at(0.78, -wide * 0.5 - len * 0.04)} ${at(1, len * 0.05)}`;
  return [`${top} C${at(0.9, wide * 0.55)} ${at(0.45, wide * 0.62)} ${at(0, wide * 0.4)} Z`, top];
}
/** `n` feathers along the arm of the wing, between two of them given as [x, y, angle, length, width]. */
function row(n, from, to, bulge) {
  // From the lowest up, so each one lies over the one under it.
  const list = Array.from({ length: n }, (_, i) => {
    const t = 1 - i / (n - 1);
    const [x, y, a, len, wide] = from.map((v, k) => v + (to[k] - v) * t);
    return feather(x, y, a, len * (1 + bulge * Math.sin(t * Math.PI)), wide);
  });
  return [0, 1].map((k) => list.map((f) => f[k]).join(' '));
}
const join = (a, b) => [`${a[0]} ${b[0]}`, `${a[1]} ${b[1]}`];
// A left wing: the long feathers, the ones over them, the down, and the arm they grow from.
const WING = [
  join(row(6, [-47, -32, 90, 50, 11.5], [-22, 0, 154, 34, 11], 0.05), row(6, [-51, -50, 2, 50, 11], [-49, -38, 78, 52, 11.5], 0.1)),
  row(10, [-49, -46, 6, 30, 10], [-20, 2, 158, 24, 10], 0.18),
  row(10, [-47, -43, 10, 16, 8.5], [-18, 4, 160, 14, 8], 0.12),
];
const WING_ARM = 'M-14 12 C-28 2 -38 -14 -42 -28 C-44 -36 -46 -43 -51 -51 C-54 -47 -54 -40 -51 -32 C-46 -14 -32 8 -14 18 Z';
// The second pair, spread low.
const WING_LOW = [row(8, [-30, 6, 82, 68, 11], [-20, 24, 160, 48, 11], 0.05), row(7, [-28, 8, 84, 44, 10], [-18, 24, 162, 30, 10], 0.05)];

// ---------- The crown: five shards of light that float over a thin band ----------

const shard = (x, y, a, h, w) => {
  const [cos, sin] = [Math.cos(a * D), Math.sin(a * D)];
  return move(`M0 ${-h} L${w} ${-h * 0.32} L0 0 L${-w} ${-h * 0.32} Z`, (p, q) => [x + p * cos - q * sin, y + p * sin + q * cos]);
};
const CROWN = [
  'M-26 -27 C-20 -34 -10 -37 0 -37 C10 -37 20 -34 26 -27 C19 -31.5 9 -33 0 -31 C-9 -33 -19 -31.5 -26 -27 Z',
  shard(0, -40, 0, 27, 4.2),
  shard(-12, -38, -14, 19, 3.4),
  shard(12, -38, 14, 19, 3.4),
  shard(-22, -32.5, -30, 14, 3),
  shard(22, -32.5, 30, 14, 3),
].join(' ');

// Where sparks float, [x, y, size], in the order they come: two groups that drift apart from each other.
const SPARKS = [
  [
    [44, 74, 6],
    [140, 40, 4],
    [30, 128, 3.5],
    [172, 142, 5],
    [70, 22, 3.5],
    [186, 66, 3.5],
  ],
  [
    [158, 72, 5],
    [58, 44, 3.5],
    [176, 112, 3],
    [22, 96, 4],
    [128, 18, 4.5],
    [16, 156, 3.5],
  ],
];

/** One spark, drawn around (x, y). */
export const spark = ([x, y, r]) => star(x, y, r, r * 0.8, 0.2);

const made = {};
/** The drawing of a stage (0 to 9). Made once. */
export function alterArt(stage) {
  made[stage] ??= draw(stage);
  return made[stage];
}

function draw(stage) {
  const lv = stage + 1;
  const c = tones(STAGES[stage]);
  const { x: hx, y: hy, turn, s, k } = POSE[stage];
  const [cos, sin] = [Math.cos(turn * D) * k, Math.sin(turn * D) * k];
  const head = (d) => move(d, (x, y) => [hx + x * cos - y * sin, hy + x * sin + y * cos]);
  // Hair rises with the light inside it, until the crown holds it down.
  const lift = [0, 0, 0, 0, 0.04, 0.12, 0.16, 0.2, -0.32, -0.32][stage];
  const hair = (d) => head(move(d, (x, y) => [x * (1 + Math.max(0, lift) * 0.3), y < -18 ? y + (y + 18) * lift : y]));
  // From the middle of the shoulders to the sheet: one shape, both sides of one, both sides of the body.
  const at = (d) => move(d, (x, y) => [100 + x * k, s + y * k]);
  const pair = (d) => both(at(d));
  const slim = (d) => pair(move(d, (x, y) => [x * 0.91, y]));
  const line = (col, w, so = 1) => ({ s: col, w, so });
  const ink = (w) => ({ s: c.ink, w, sil: true });
  const fine = (col, w, so) => ({ ...line(col, w, so), fine: true });
  const trim = lv === 10 ? c.base : c.pale;
  const core = s + 24 * k; // the star
  const crown = hy - 6; // the middle of the halo
  const reach = 12 + lv * 1.5; // how far the star shines

  const defs = {
    cloth: { y1: s - 24, y2: FLOOR, stops: [[0, c.mid], [0.5, c.dark], [1, c.deep]] },
    lining: { y1: s - 6, y2: FLOOR, stops: [[0, c.deep], [0.45, c.dark], [1, c.mid]] },
    suit: { y1: s, y2: FLOOR, stops: [[0, mix(c.dark, c.mid, 0.35)], [0.5, mix(c.dark, c.deep, 0.5)], [1, mix(c.deep, c.ink, 0.5)]] },
    face: { y1: hy - 18, y2: hy + 24, stops: [[0, c.ink], [0.45, c.deep], [1, mix(c.dark, c.mid, 0.6)]] },
    hair: { y1: hy - 46, y2: hy + 24, stops: [[0, c.light], [0.35, c.base], [1, c.mid]] },
    fringe: { y1: hy - 32, y2: hy + 18, stops: [[0, c.base], [0.55, c.light], [1, c.base]] },
    // Each plate has its own light and shade.
    metal: { box: true, y1: 0, y2: 1, stops: armour(c, lv) },
    scarf: { y1: s - 18 * k, y2: s + 12 * k, stops: [[0, c.light], [0.4, c.base], [1, c.mid]] },
    core: { cx: 100, cy: core, r: reach, stops: [[0, '#FFFFFF', 0.95], [0.25, c.pale, 0.55], [1, c.base, 0]] },
    wing: { cx: 100, cy: s - 6, r: 100, stops: [[0, c.dark], [0.42, c.mid], [0.7, c.base], [1, c.pale]] },
    wing2: { cx: 100, cy: s - 6, r: 84, stops: [[0, c.dark], [0.4, c.mid], [1, c.light]] },
    crown: { y1: hy - 66 * k, y2: hy - 27 * k, stops: [[0, '#FFFFFF'], [0.6, '#FFF3C4'], [1, c.base]] },
    sun: { cx: 100, cy: crown, r: 46, stops: [[0, '#FFFFFF'], [0.45, c.light], [1, c.base]] },
    beam: { cx: 100, cy: 100, r: 98, stops: [[0, c.light, 0.9], [0.5, c.base, 0.55], [1, c.base, 0]] },
    eyeglow: { box: true, r: 0.5, stops: [[0, c.light, 0.85], [0.4, c.base, 0.4], [1, c.base, 0]] },
  };

  const orbit = []; // turns slowly around (100, 100)
  const wings = [];
  const body = [];
  const add = (list, d, f, more) => list.push({ d, f, ...more });

  // ---- The light around it ----
  if (lv >= 9) add(orbit, rays(lv === 9 ? 12 : 16, 100, 100, 20, (i) => [98, i % 2 ? 0.05 : 0.1, true]), '$beam');
  if (lv >= 5 && lv < 10) add(orbit, disc(100, 100, 84), 'none', { ...line(c.base, 1.3, 0.45), dash: '3 9', sil: lv === 5 });
  if (lv === 8 || lv === 9) add(orbit, disc(100, 100, 74), 'none', line(c.base, 1, 0.5));
  if (lv === 6 || lv === 7) {
    // Shards of the armour to come, in orbit.
    const cut = (half) =>
      [20, 75, 130, 200, 250, 310].map((a, i) => move(half, (x, y) => [100 + 84 * Math.sin(a * D) + x * (i % 2 ? 0.75 : 1), 100 - 84 * Math.cos(a * D) + y * (i % 2 ? 0.75 : 1)])).join(' ');
    add(orbit, cut('M0 -8.5 L4 0 L0 8.5 L-4 0 Z'), c.light, ink(2));
    add(orbit, cut('M0 -8.5 L4 0 L0 8.5 Z'), c.mid);
  }

  // ---- Wings ----
  if (lv === 10) {
    // Behind everything, a sun around the head.
    add(wings, disc(100, crown, 42), '$sun');
    add(wings, rays(28, 100, crown, 44, (i) => [i % 2 ? 50 : 57, 0.045]), c.light, { sil: true });
    add(wings, disc(100, crown, 42), 'none', { ...line('#FFF3C4', 2.4), sil: true });
    const [long, over] = WING_LOW.map((r) => r.map(pair));
    add(wings, long[0], '$wing', ink(3.4));
    add(wings, long[0], '$wing');
    add(wings, long[1], 'none', fine(c.dark, 0.8, 0.9));
    add(wings, over[0], '$wing2');
    add(wings, over[1], 'none', fine(c.pale, 0.7, 0.9));
  }
  if (lv >= 7) {
    // The first ones are short, still close to the back.
    const grown = (d) => pair(lv === 7 ? move(d, (x, y) => [-14 + (x + 14) * 0.7, 2 + (y - 4) * 0.7]) : d);
    const [long, over, down] = WING.map((r) => r.map(grown));
    add(wings, `${long[0]} ${over[0]}`, c.ink, ink(3.6));
    add(wings, long[0], '$wing');
    add(wings, long[1], 'none', fine(c.dark, 0.9, 0.9));
    add(wings, over[0], '$wing2');
    add(wings, over[1], 'none', fine(c.pale, 0.7, 0.8));
    add(wings, down[0], '$wing');
    add(wings, down[1], 'none', fine(c.light, 0.7, 0.9));
    add(wings, grown(WING_ARM), '$wing2', { ...line(c.light, 0.9), sil: true });
  }

  // ---- Clothes ----
  if (lv <= 3) {
    // The cloak, closed: a heap on the floor at first.
    const B = FLOOR - s;
    const foot = [66, 60, 58][stage];
    const top = [34, 38, 38][stage];
    const half = (m) => [`${m * top} -11 ${m * (top + 9)} 2 ${m * (top + 11)} 18`, `${m * (top + 14)} ${B * 0.62} ${m * foot} ${B - 12} ${m * (foot + 5)} ${B - 2}`];
    const cloak = `M-20 -14 C${half(-1).join(' C')} C${-foot * 0.75} ${B + 3} ${-foot * 0.4} ${B - 3} 0 ${B + 1} L0 -14 Z`;
    add(body, pair(cloak), '$cloth', ink(3));
    add(body, pair(cloak), '$cloth');
    add(body, pair(`M-22 4 C-30 ${B * 0.4} -34 ${B * 0.7} -40 ${B - 1} M-12 14 C-14 ${B * 0.5} -14 ${B * 0.8} -18 ${B - 2}`), 'none', line(c.deep, 1.6, 0.8));
  } else {
    // The end of the scarf in the wind, behind the shoulder; later the wings take its place.
    if (lv <= 6) add(body, at(SCARF_FLIES), '$scarf', ink(2));
    add(body, slim(CAPE), '$lining', ink(3));
    add(body, slim(CAPE_HEM), 'none', line(c.base, 1.1, 0.9));
    add(body, slim(COAT), '$suit', ink(1.6));
    add(body, slim(COAT), '$suit');
    add(body, slim(COAT_HEM), 'none', line(c.base, 1.1, 0.9));
    add(body, slim(HAND), c.mid, ink(1.4));
    add(body, slim(ARM), '$suit', ink(1.6));
    add(body, slim(ARM_EDGE), 'none', fine(c.base, 1, 0.8));
    if (lv < 6) {
      add(body, slim(LAPEL), c.mid, line(c.ink, 1.2));
      add(body, slim(BELT), '$scarf', line(c.ink, 1.2));
    }
  }
  if (lv <= 4) {
    // Low on the floor there is less room under the star.
    const room = [0.4, 0.7, 1, 1][stage];
    add(body, pair(move(VEINS, (x, y) => [x, y > 24 ? 24 + (y - 24) * room : y])), 'none', fine([c.ink, c.mid, c.light, c.light][stage], 1.2, 0.9));
  }

  // ---- Armour ----
  if (lv >= 6) {
    BANDS.forEach((d) => add(body, slim(d), '$metal', line(c.ink, 1.2)));
    add(body, slim(PLATE), '$metal', ink(1.4));
    add(body, slim(PLATE_EDGE), 'none', fine(trim, 1, 0.85));
    add(body, slim(GUARD), '$metal', ink(1.2));
  }
  if (lv >= 5) {
    [SHOULDER[0], SHOULDER[1], lv >= 7 ? SHOULDER_TALL : SHOULDER[2]].forEach((d) => add(body, slim(d), '$metal', ink(1.4)));
    add(body, slim(SHOULDER_EDGE), 'none', line(trim, 1.3, 0.9));
  }

  // ---- The star in the chest ----
  if (lv <= 3) add(body, at(SCARF_HANGS), '$scarf', line(c.ink, 1.4));
  if (lv >= 3) add(body, disc(100, core, reach), '$core');
  if (lv >= 6) add(body, star(100, core, 17, 13, 0.5), 'none', line('#FFFFFF', 1.2, 0.9));
  const high = lv >= 3 ? 8 + lv * 0.5 : 7;
  if (lv >= 3) add(body, star(100, core, high, 5.5 + lv * 0.4), '#FFFFFF', { chest: true });
  else add(body, star(100, core, high, 5), [c.deep, c.mid][stage], { ...line([c.ink, c.base][stage], 1), chest: true });
  // How it fills with the day's core habits, from the bottom: lit under the line, dark over it.
  const chest = { y1: core + high, y2: core - high, lit: lv >= 3 ? '#FFFFFF' : c.pale, dark: c.ink, edge: c.light };

  // ---- Head ----
  if (lv <= 3) {
    add(body, head(HOOD), '$cloth', ink(3));
    add(body, head(HOOD_FOLDS), 'none', fine(c.mid, 1.3, 0.9));
    add(body, head(HOOD_INSIDE), c.ink, line(c.mid, 1.4));
  } else {
    add(body, `M91 ${hy + 12} L91 ${s} L109 ${s} L109 ${hy + 12} Z`, c.deep, { sil: true });
    add(body, hair(HAIR), '$hair', ink(2.4));
  }
  add(body, head(FACE), '$face');
  add(body, head(CHEEK), c.base, { o: 0.35 });
  add(body, head(FRINGE), '$fringe');
  add(body, head(STRANDS), 'none', fine(c.mid, 1, 0.7));
  add(body, head(SHEEN), c.pale, { o: lv <= 3 ? 0.35 : 0.75, fine: true });
  if (lv >= 9) {
    add(body, head(CROWN), '$crown', ink(2));
    add(body, head(CROWN), '$crown');
  }
  add(body, at(SCARF), '$scarf', ink(1.6));
  add(body, at(SCARF_FOLDS), 'none', fine(c.dark, 1.3, 0.7));

  // ---- The face ----
  const mirrored = (d) => `${head(d)} ${head(move(d, (x, y) => [-x, y]))}`;
  // For the small sizes the eyes are drawn larger, or they would be a dot.
  const larger = (d) => move(d, (x, y) => [-9 + (x + 9) * 1.35, 1 + (y - 1) * 1.5]);
  const looks = (fn) => Object.fromEntries(Object.entries(EYES).map(([key, d]) => [key, mirrored(fn(d))]));
  const face = {
    // The part of the sheet that has the eyes, with room for their glow: x, y, width, height.
    box: [r1(hx - 30), r1(hy - 20), 60, 40],
    eyes: looks((d) => move(d, (x, y) => [-9 + (x + 9) * 1.1, 1 + (y - 1) * 1.15])),
    small: looks(larger),
    glow: [-9, 9].map((x) => head(disc(x, 1, 12))),
    lids: mirrored(LIDS),
    heavy: mirrored(HEAVY),
    flame: mirrored(FLAME),
    mouth: Object.fromEntries(Object.entries(MOUTH).map(([key, d]) => [key, head(d)])),
  };

  // Four sparks at level 4, more later.
  const count = lv < 4 ? 0 : lv < 6 ? 2 : lv < 9 ? 4 : 6;
  const sparks = count ? SPARKS.map((group) => group.slice(0, count)) : [];

  return { c, defs, orbit, wings, body, face, sparks, chest };
}
