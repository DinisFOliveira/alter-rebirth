/**
 * The brushes and the ground of the habit garden (pure: no React). The plants are in gardenPlants.js, the hour in
 * gardenSky.js and who lives there in gardenGuests.js. Every shape joins all it can in one path, so a whole garden is
 * a couple of hundred nodes.
 */

export const n1 = (n) => Math.round(n * 10) / 10;
export const TAU = Math.PI * 2;
export const UP = -Math.PI / 2;

/** A colour between two, `t` from 0 (a) to 1 (b). */
export function mix(a, b, t) {
  const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The same numbers for the same habit, always: its plant never changes its mind. */
export function randomOf(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

// ---------- Strokes of the brush ----------

export const dot = (x, y, r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
export const oval = (x, y, rx, ry) => `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(2 * rx)} 0a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(-2 * rx)} 0Z`;

/** A leaf or a petal from (x, y): `at` is its direction, `wide` its half width, `tip` how far along it is widest. */
export function leaf(x, y, at, long, wide, tip = 0.55) {
  const [c, s] = [Math.cos(at), Math.sin(at)];
  const p = (along, side) => `${n1(x + c * long * along - s * wide * side)} ${n1(y + s * long * along + c * wide * side)}`;
  return `M${n1(x)} ${n1(y)}C${p(tip * 0.45, 1)} ${p(tip + 0.28, 1.15)} ${p(1, 0)}C${p(tip + 0.28, -1.15)} ${p(tip * 0.45, -1)} ${n1(x)} ${n1(y)}Z`;
}

/** A petal: a leaf that is widest near its end. */
export const petal = (x, y, at, long, wide) => leaf(x, y, at, long, wide, 0.62);

/** A flower with many petals in one short path; `inner` is how deep it is cut between them, as a share of `r`. */
export function bloom(x, y, r, petals, turn, inner = 0.45) {
  const step = TAU / petals;
  const p = (a, k) => `${n1(x + Math.cos(a) * r * k)} ${n1(y + Math.sin(a) * r * k)}`;
  let d = `M${p(turn, inner)}`;
  for (let i = 0; i < petals; i += 1) {
    const a = turn + i * step;
    d += `C${p(a + step * 0.12, 1.16)} ${p(a + step * 0.88, 1.16)} ${p(a + step, inner)}`;
  }
  return `${d}Z`;
}

/** A flower seen from the front, petal by petal. */
export const flower = (x, y, r, petals, turn, wide = 0.42) => Array.from({ length: petals }, (_, i) => leaf(x, y, turn + (i / petals) * TAU, r, r * wide, 0.62)).join('');

/** A soft cloud of leaves: an oval with a scalloped edge. */
export function cloud(cx, cy, rx, ry, bumps, random) {
  const turn = random() * TAU;
  const at = Array.from({ length: bumps }, (_, i) => {
    const a = turn + ((i + (random() - 0.5) * 0.35) / bumps) * TAU;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  return `${at
    .map(([x, y], i) => {
      const [px, py] = at[(i + bumps - 1) % bumps];
      const r = Math.hypot(x - px, y - py) * 0.56;
      return `${i ? '' : `M${n1(px)} ${n1(py)}`}A${n1(r)} ${n1(r)} 0 0 1 ${n1(x)} ${n1(y)}`;
    })
    .join('')}Z`;
}

/** A flat cushion of leaves, scalloped on top. */
export function pad(cx, cy, w, h, bumps) {
  let d = `M${n1(cx - w)} ${n1(cy)}`;
  for (let i = 1; i <= bumps; i += 1) {
    const x = cx - w + (2 * w * i) / bumps;
    const y = cy - Math.sin((i / bumps) * Math.PI) * h;
    const px = cx - w + (2 * w * (i - 1)) / bumps;
    const py = cy - Math.sin(((i - 1) / bumps) * Math.PI) * h;
    const r = Math.hypot(x - px, y - py) * 0.58;
    d += `A${n1(r)} ${n1(r)} 0 0 1 ${n1(x)} ${n1(y)}`;
  }
  return `${d}Q${n1(cx)} ${n1(cy + h * 0.5)} ${n1(cx - w)} ${n1(cy)}Z`;
}

/** One shape of a drawing: filled, a line, or filled and lying on the ground (it never leans). */
export const fill = (d, color, o) => ({ d, fill: color, o });
export const line = (d, color, w) => ({ d, stroke: color, w });
export const flat = (d, color, o) => ({ d, fill: color, o, still: true });

// ---------- Where they stand ----------

const ROOM = 34; // under the front row, for its icons

const TREE = 96; // the tallest there is

/**
 * Where each plant stands: { height, pitch, rows: [{ y, spots: [{ i, x, y, scale }] }] }, the back row first. `sizes` is
 * how tall each one is and `ids` whose it is: the tall ones go to the back and the low ones to the front, like in any
 * garden, each row stands in the gaps of the one behind, and nobody stands exactly in line. The height only depends on
 * how many there are, so growing never moves the page.
 */
export function gardenLayout(sizes, width, ids = []) {
  const n = sizes.length;
  const count = n <= 3 ? 1 : n <= 8 ? 2 : Math.max(3, Math.ceil(n / Math.max(4, Math.floor(width / 64))));
  const per = Array.from({ length: count }, (_, r) => Math.floor(n / count) + (r >= count - (n % count) ? 1 : 0));
  const pitch = (width - (count > 1 ? 10 : 0)) / (Math.max(...per) + (count > 1 ? 0.5 : 0));
  const scale = count === 1 ? [1.6, 1.4, 1.2][n - 1] : count === 2 ? 1.08 : Math.min(0.92, pitch / 68);
  const gap = 76;
  const top = TREE * scale + 20;
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b] - sizes[a] || a - b);
  const same = (r) => r > 0 && per[r] % 2 === per[r - 1] % 2;
  // Rows of the same size are moved half a step apart, all of them centred together.
  const steps = per.map((_, r) => per.slice(0, r + 1).filter((__, k) => same(k)).length % 2);
  const middle = (Math.min(...steps) + Math.max(...steps)) / 2;
  const rows = per.map((many, r) => {
    const shift = (steps[r] - middle) * (pitch / 2);
    const from = per.slice(0, r).reduce((a, b) => a + b, 0);
    const y = top + r * gap;
    const mine = order.slice(from, from + many).sort((a, b) => a - b);
    const spots = mine.map((i, k) => {
      const random = randomOf(`spot${ids[i] ?? i}`);
      const x = width / 2 + shift + (k - (many - 1) / 2) * pitch + (random() - 0.5) * pitch * 0.16;
      return { i, x, y: hillAt(x, y, r, width) + random() * 5, scale: scale * (1 - (count - 1 - r) * 0.04) };
    });
    return { y, spots };
  });
  return { height: Math.round(top + (count - 1) * gap + ROOM), pitch, rows };
}

/** The free places on the front hill, from left to right, between its plants: [{ x, y }]. A wide one is two. */
export function freeSpots({ rows }, width) {
  const r = rows.length - 1;
  const xs = [-6, ...rows[r].spots.map((s) => s.x), width + 6];
  return xs.slice(1).flatMap((x, i) => {
    const wide = x - xs[i];
    const at = wide > 100 ? [0.33, 0.67] : wide > 40 ? [0.5] : [];
    return at.map((t) => xs[i] + wide * t).map((px) => ({ x: px, y: hillAt(px, rows[r].y, r, width) + 6 }));
  });
}

/** The two widest gaps of the back row, for what is on the horizon and in the air: [x, x]. */
export function skyGaps({ rows }, width) {
  const xs = [-20, ...rows[0].spots.map((s) => s.x), width + 20];
  const gaps = xs.slice(1).map((x, i) => ({ x: (x + xs[i]) / 2, wide: x - xs[i] }));
  return gaps.filter((s) => s.x > 24 && s.x < width - 76).sort((p, q) => q.wide - p.wide).slice(0, 2).map((s) => s.x);
}

/** The top of a hill at `x`. Every row has waves of its own. */
export const hillAt = (x, y, r, width) => y + 5 * Math.sin((x / width) * (4.4 + r * 1.3) + r * 2.1 + 0.6) + 2 * Math.sin((x / width) * 11 + r);

/** The outline of a hill, closed down to `bottom`; without it, only its top edge. */
export function hillPath(y, r, width, bottom) {
  const step = 14;
  let d = '';
  for (let x = 0; x < width + step; x += step) d += `${x ? 'L' : 'M'}${n1(Math.min(x, width))} ${n1(hillAt(Math.min(x, width), y, r, width))}`;
  return bottom == null ? d : `${d}V${n1(bottom)}H0Z`;
}

/** Tufts of grass along a hill, always in the same places. */
export function grassPath(y, r, width) {
  const random = randomOf(`grass${r}`);
  let d = '';
  for (let x = 8 + random() * 14; x < width - 6; x += 17 + random() * 26) {
    const top = hillAt(x, y, r, width) + 1 + random() * 12;
    d += `M${n1(x)} ${n1(top)}l-2.4 -4M${n1(x)} ${n1(top)}l0.4 -5.6M${n1(x)} ${n1(top)}l3 -3.6`;
  }
  return d;
}

/** The small flowers of the season in the grass, always in the same places. */
export function dotsPath(y, r, width, which = 0) {
  const random = randomOf(`dots${r}${which || ''}`);
  let d = '';
  for (let x = 14 + random() * 20; x < width - 6; x += 22 + random() * 44) d += dot(x, hillAt(x, y, r, width) + 5 + random() * 18, 0.8 + random() * 0.5);
  return d;
}

/** Flat clouds high in the sky, in one path. */
export function cloudsPath(width, many) {
  const random = randomOf('clouds');
  return Array.from({ length: many }, (_, i) => {
    const w = 20 + random() * 16;
    const x = ((i + 0.2 + random() * 0.6) / many) * width;
    const y = 20 + random() * 46;
    return pad(x, y, w, w * 0.42, 5) + pad(x + w * 0.7, y + 2, w * 0.6, w * 0.22, 4);
  }).join('');
}

/** Soft rain over the whole garden, in one path. */
export function rainPath(width, height) {
  const random = randomOf('rain');
  return Array.from({ length: Math.round((width * height) / 1500) }, () => `M${n1(random() * width)} ${n1(random() * height)}l-1.6 7`).join('');
}

/** What comes down in one season, over a sheet `height` high that repeats: 'snow', 'petals' or 'leaves'. `which`: near (1) or far (0). */
export function fallPath(kind, width, height, which) {
  const random = randomOf(`fall${kind}${which}`);
  const many = Math.round((width * height) / (kind === 'snow' ? 2600 : 13000));
  return Array.from({ length: many }, () => {
    const [x, y] = [random() * width, 8 + random() * (height - 16)];
    if (kind === 'snow') return dot(x, y, (which ? 1.3 : 0.8) + random() * 0.7);
    return kind === 'leaves' ? leaf(x, y, random() * TAU, which ? 9 : 6.5, which ? 4.6 : 3.4) : petal(x, y, random() * TAU, which ? 5.4 : 4, which ? 3.4 : 2.6);
  }).join('');
}

/** The rays of the summer sun: thin wedges around (x, y). */
export const raysPath = (x, y, from, to, n = 12) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const at = (r, b) => `${n1(x + Math.cos(b) * r)} ${n1(y + Math.sin(b) * r)}`;
    return `M${at(from, a - 0.09)}L${at(i % 2 ? to : to * 0.86, a)}L${at(from, a + 0.09)}Z`;
  }).join('');

/** Stars of one brightness over a garden, in one path. */
export function starsPath(width, height, which) {
  const random = randomOf(`stars${which}`);
  return Array.from({ length: which ? 12 : 20 }, () => dot(random() * width, 6 + random() * random() * height, which ? 1.1 : 0.7)).join('');
}
