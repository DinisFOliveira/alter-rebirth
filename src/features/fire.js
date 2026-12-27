/**
 * The fire around your alter: what you did today, as flames (pure logic). It starts as embers, every habit feeds it, and a
 * perfect day sets it all alight. It says what the ring on Today says, where your alter is.
 */
import { habitDone, weekOf } from './habitWeek';
import { isWeekly } from './habitPresets';
import { habitsOn } from './pauses';
import { coreFor, isPerfectDay } from './program';

const CORE = 2; // a core habit burns as much as two of the others
const PERFECT = 0.8; // every core habit done: the rest are what is left to burn
const NIGHT = 0.3; // asleep, it is a hearth

const DEEP = 0.53; // how light a flame is

/** How much of today is done, from 0 (embers) to 1 (everything). Habits of the week count on the day they are done. */
export function dayFire(state, today) {
  const core = new Set(coreFor(state, today));
  const asked = habitsOn(state, today).filter((h) => !isWeekly(h) || habitDone(state, h, today) || weekOf(state, h, today).due);
  const did = new Set(state.completions?.[today] || []);
  let all = 0;
  let done = 0;
  for (const h of asked) {
    const w = core.has(h.id) ? CORE : 1;
    all += w;
    if (did.has(h.id)) done += w;
  }
  const part = all ? done / all : 0;
  return core.size && isPerfectDay(state, today) ? Math.max(PERFECT, part) : Math.min(part, core.size ? PERFECT - 0.05 : 1);
}

/**
 * An alter's colour as a flame. The one it has is a light tone, made to be read on a dark screen; around a red alter it burns
 * pink. This is the same hue, deeper. Greys and near whites have no deeper tone and stay as they are.
 */
export function flameColor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const light = (max + min) / 2;
  const full = max === min ? 0 : (max - min) / (1 - Math.abs(2 * light - 1));
  if (light <= DEEP || light > 0.85 || full < 0.35) return hex;
  const range = 1 - Math.abs(2 * DEEP - 1);
  return `#${[r, g, b].map((v) => Math.round(255 * (DEEP + ((v - light) / (max - min)) * full * range)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** What the alter burns with: { power 0 to 1, full }. `full`: a perfect day. */
export function fireOf(state, today, asleep = false) {
  const power = dayFire(state, today);
  const full = coreFor(state, today).length > 0 && isPerfectDay(state, today);
  return { power: Math.round((asleep ? power * NIGHT : power) * 100) / 100, full: full && !asleep };
}

/** How much of the star in its chest is lit: today's core habits, from 0 to 1. */
export function starOf(state, today) {
  const core = coreFor(state, today);
  return core.length ? core.filter((id) => state.completions?.[today]?.includes(id)).length / core.length : 0;
}

// ---------- The flames, on a sheet of 280 x 316 with the alter's 200 x 200 in it ----------

export const SHEET = { w: 280, h: 316, x: 40, y: 102 };
/** The heart of the fire: behind the chest. */
export const HEART = { x: SHEET.x + 100, y: SHEET.y + 118 };
const n1 = (n) => Math.round(n * 10) / 10;

/** One tongue of fire: from (x, y) towards `a` (0 is up, in radians), `w` wide, `l` long, its tip curling by `curl`. */
function tongue(x, y, a, w, l, curl) {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const p = (u, v) => `${n1(x + u * c + v * s)} ${n1(y + u * s - v * c)}`;
  return (
    `M${p(-w / 2, -w * 0.3)} C${p(-w * 0.78, l * 0.24)} ${p(-w * 0.3 - curl * 0.35, l * 0.5)} ${p(-w * 0.1 + curl * 0.2, l * 0.66)} ` +
    `Q${p(curl * 0.35, l * 0.82)} ${p(curl, l)} Q${p(curl * 0.55 + w * 0.3, l * 0.78)} ${p(w * 0.3, l * 0.56)} C${p(w * 0.42 + curl * 0.1, l * 0.44)} ${p(w * 0.8, l * 0.24)} ${p(w / 2, -w * 0.3)} Z`
  );
}

const ODD = [1, 0.72, 1.16, 0.84, 1.08, 0.68, 1.12, 0.9, 0.76, 1.18, 0.82, 1.04, 0.7];
const TALLEST = 110 * 1.18; // the one over its head, before it is made to fit

/**
 * A ring of tongues around the alter, taller over its head and short at its feet. They all want to go up. They start at
 * `from` (its body, without it) and are `long` times as long. The whole fire fits its sheet at full power, so it still
 * grows with the last habit of the day.
 */
function ring(n, power, k, turn, from = 44, long = 1) {
  const fit = Math.min(1, (HEART.y - 28 - from) / (TALLEST * k * long + 14));
  const grown = 0.36 + 0.64 * power ** 1.2;
  return Array.from({ length: n }, (_, i) => {
    const at = ((i + turn) / n) * 2 - 1; // from its left foot, over the head, to its right foot
    const round = at * 2.35;
    const up = 1 - Math.abs(at) ** 1.6;
    const [x, y] = [HEART.x + Math.sin(round) * (from + (from > 44 ? 6 : 20) * power), HEART.y - Math.cos(round) * (from + (from > 44 ? 6 : 20) * power)];
    const odd = ODD[(i * 5 + n) % ODD.length];
    // A small fire has gaps, a big one closes them.
    const tall = odd + Math.max(0, 1.1 - odd) * 0.6 * power;
    const l = ((52 + 58 * up) * (0.7 + 0.3 * up) * tall * k * long + 14) * fit * grown;
    return tongue(x, y, round * 0.55, (26 + 12 * power) * (0.75 + 0.25 * k), l, (i % 2 ? -1 : 1) * (5 + 7 * power) - at * 8);
  });
}

/** The flames for a power, in groups that move apart from each other: { back: [d, d, d], core: [d, d] }. */
export function flames(power, { from, long } = {}) {
  if (!(power > 0)) return null;
  const groups = (list, n) => Array.from({ length: n }, (_, g) => list.filter((_, i) => i % n === g).join(' '));
  return { back: groups(ring(from ? 21 : 17, power, 1, 0.5, from, long), 3), core: groups(ring(from ? 15 : 12, power, 0.62, 0.5, from, long), 2) };
}

/** The sparks that leave it: [x, y, radius], in two groups. */
export function embers(power, from = 44) {
  const n = Math.round(3 + 11 * power);
  const all = Array.from({ length: n }, (_, i) => {
    const a = ((i * 2.4) % 3.4) - 1.7;
    const r = from + 34 + ((i * 37) % 30) + 26 * power;
    return [n1(HEART.x + Math.sin(a) * r), n1(HEART.y - Math.cos(a) * r * 0.85), 1.1 + ((i * 7) % 3) * 0.55];
  });
  return [all.filter((_, i) => i % 2), all.filter((_, i) => !(i % 2))];
}
