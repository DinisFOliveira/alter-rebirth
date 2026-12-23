/**
 * The drawing of the food plate (pure: no React). Seen from above: the day's meals lie on it clockwise from the top,
 * each a wedge as wide as its part of the goal, and what is left stays empty. Angles are in radians from the top.
 */
import { randomOf } from './gardenArt';

const TAU = Math.PI * 2;
const n1 = (n) => Math.round(n * 10) / 10;

/**
 * The meals through the day's light, from the morning sky to the night. Cool colours on purpose: the warm ones
 * next to the plate belong to the macros.
 */
export const MEAL_COLOR = { breakfast: '#86DDF2', lunch: '#4B90F5', snacks: '#E58BDC', dinner: '#7B62EE', other: '#6F86B8' };

/** The narrowest wedge: a coffee still shows, and a finger still finds it. */
const THIN = 0.17;

/** Where each meal lies: [{ ...meal, from, to }]. The whole plate is `goal`, or what was eaten when it's more. */
export function layPlate(meals, goal) {
  const on = meals.filter((m) => m.kcal > 0);
  const eaten = on.reduce((n, m) => n + m.kcal, 0);
  if (!eaten) return [];
  const full = TAU * Math.min(1, goal > 0 ? eaten / goal : 1);
  const thin = Math.min(THIN, full / on.length);
  // What the thin ones take over their part comes off the others.
  const spare = on.map((m) => Math.max(0, (m.kcal / eaten) * full - thin));
  const share = (full - thin * on.length) / (spare.reduce((a, b) => a + b, 0) || 1);
  let at = 0;
  return on.map((m, i) => {
    const from = at;
    at += thin + spare[i] * share;
    return { ...m, from, to: i === on.length - 1 ? full : at };
  });
}

/** The meal under a finger at (x, y) on a plate of this size: its key, or null for the empty part and the middle. */
export function mealAt(laid, size, x, y) {
  const dx = x - size / 2;
  const dy = y - size / 2;
  const far = Math.hypot(dx, dy) / (size / 2);
  if (!Number.isFinite(far) || far < 0.4 || far > 1) return null;
  const a = (Math.atan2(dx, -dy) + TAU) % TAU;
  return laid.find((m) => a >= m.from && a < m.to)?.key ?? null;
}

const spot = (c, r, a) => `${n1(c + r * Math.sin(a))} ${n1(c - r * Math.cos(a))}`;

/** A piece of a ring from angle a to b, between the radii r0 and r1, with soft corners. A whole turn has no ends. */
export function wedgePath(c, r0, r1, a, b, corner = 5) {
  if (b - a >= TAU - 0.001) {
    const round = (r, way) => `M${spot(c, r, 0)}A${r} ${r} 0 1 ${way} ${spot(c, r, Math.PI)}A${r} ${r} 0 1 ${way} ${spot(c, r, 0)}Z`;
    return round(r1, 1) + round(r0, 0);
  }
  const k = Math.min(corner, (r1 - r0) / 2, ((b - a) * r0) / 2.1);
  const [o, i] = [k / r1, k / r0];
  const long = (cut) => (b - a - 2 * cut > Math.PI ? 1 : 0);
  return (
    `M${spot(c, r1, a + o)}A${r1} ${r1} 0 ${long(o)} 1 ${spot(c, r1, b - o)}Q${spot(c, r1, b)} ${spot(c, r1 - k, b)}` +
    `L${spot(c, r0 + k, b)}Q${spot(c, r0, b)} ${spot(c, r0, b - i)}A${r0} ${r0} 0 ${long(i)} 0 ${spot(c, r0, a + i)}` +
    `Q${spot(c, r0, a)} ${spot(c, r0 + k, a)}L${spot(c, r1 - k, a)}Q${spot(c, r1, a)} ${spot(c, r1, a + o)}Z`
  );
}

/** An open arc, for the empty part. */
export const arcPath = (c, r, a, b) => `M${spot(c, r, a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${spot(c, r, Math.min(b, a + TAU - 0.001))}`;

/** A pointed grain or leaf of this length, lying at any angle around its middle. */
function grain(x, y, long, wide, at) {
  const [s, c] = [Math.sin(at), Math.cos(at)];
  const p = (u, v) => `${n1(x + c * u - s * v)} ${n1(y + s * u + c * v)}`;
  return `M${p(-long, 0)}Q${p(0, -wide * 2)} ${p(long, 0)}Q${p(0, wide * 2)} ${p(-long, 0)}Z`;
}
const bead = (x, y, r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;

/** How each meal looks close up: how far apart its bits are, and one bit. */
const BITS = {
  breakfast: { step: 8.5, bit: (x, y, a, rnd) => grain(x, y, 2.3 + rnd(), 1.1, rnd() * TAU) }, // flakes
  lunch: { step: 11.5, bit: (x, y, a, rnd) => grain(x, y, 4 + rnd() * 1.6, 1.7, a + (rnd() - 0.5) * 2.2) }, // leaves
  snacks: { step: 9, bit: (x, y, a, rnd) => bead(x, y, 1.3 + rnd() * 1.5) }, // berries
};

/**
 * The texture of a wedge: { fill } or { line } (a path to fill or to stroke). The bits are laid from the wedge's
 * start, so they stay where they are when it grows.
 */
export function mealTexture(key, c, r0, r1, a, b) {
  const kind = BITS[key];
  const edge = 5;
  if (!kind) {
    // Dinner, and days without a list: strands that follow the plate.
    let line = '';
    for (let r = r0 + edge; r <= r1 - edge + 0.5; r += 4.6) {
      const cut = (edge + 1) / r;
      if (b - a <= 2 * cut) continue;
      const n = Math.max(2, Math.round(((b - a - 2 * cut) * r) / 9));
      const at = (i) => a + cut + ((b - a - 2 * cut) * i) / n;
      line += `M${spot(c, r, at(0))}`;
      for (let i = 1; i <= n; i += 1) line += `Q${spot(c, r + (i % 2 ? 2.4 : -2.4), (at(i - 1) + at(i)) / 2)} ${spot(c, r, at(i))}`;
    }
    return { line };
  }
  const rnd = randomOf(key);
  const rows = Math.max(1, Math.floor((r1 - r0 - 2 * edge) / kind.step) + 1);
  let fill = '';
  for (let at = a + kind.step / 2 / r0, i = 0; at < b; at += kind.step / ((r0 + r1) / 2), i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const r = r0 + edge + ((r1 - r0 - 2 * edge) * (j + (i % 2 ? 0.75 : 0.25))) / rows + (rnd() - 0.5) * 2;
      const angle = at + ((rnd() - 0.5) * 3) / r;
      const shape = kind.bit(c + r * Math.sin(angle), c - r * Math.cos(angle), angle, rnd);
      if (angle * r - a * r > edge && b * r - angle * r > edge) fill += shape;
    }
  }
  return { fill };
}
