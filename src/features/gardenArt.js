/**
 * The drawings of the habit garden (pure: no React). Each attribute has a species of its own, and each one five sizes:
 * seed, sprout, young plant, in flower, tree in bloom. plantShapes() gives the shapes of one plant, standing on (0, 0)
 * and growing up (negative y); gardenLayout() says where each plant stands. Every shape joins all it can in one path,
 * so a whole garden is a hundred or so nodes.
 */

const n1 = (n) => Math.round(n * 10) / 10;
const TAU = Math.PI * 2;
const UP = -Math.PI / 2;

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

const dot = (x, y, r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
const oval = (x, y, rx, ry) => `M${n1(x - rx)} ${n1(y)}a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(2 * rx)} 0a${n1(rx)} ${n1(ry)} 0 1 0 ${n1(-2 * rx)} 0Z`;

/** A leaf or a petal from (x, y): `at` is its direction, `wide` its half width, `tip` how far along it is widest. */
function leaf(x, y, at, long, wide, tip = 0.55) {
  const [c, s] = [Math.cos(at), Math.sin(at)];
  const p = (along, side) => `${n1(x + c * long * along - s * wide * side)} ${n1(y + s * long * along + c * wide * side)}`;
  return `M${n1(x)} ${n1(y)}C${p(tip * 0.45, 1)} ${p(tip + 0.28, 1.15)} ${p(1, 0)}C${p(tip + 0.28, -1.15)} ${p(tip * 0.45, -1)} ${n1(x)} ${n1(y)}Z`;
}

/** A flower seen from the front. */
const flower = (x, y, r, petals, turn, wide = 0.42) => Array.from({ length: petals }, (_, i) => leaf(x, y, turn + (i / petals) * TAU, r, r * wide, 0.62)).join('');

/** A soft cloud of leaves: an oval with a scalloped edge. */
function cloud(cx, cy, rx, ry, bumps, random) {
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
function pad(cx, cy, w, h, bumps) {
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

// ---------- The plants ----------

const LEAF = '#3FA58B';
const BARK = '#6B587F';
const CENTRE = '#FFD66B';
/** What pale and far away look like. */
const PALE = '#5A6485';
const DUSK = '#27316B';

function palette(color, pale, far) {
  const wash = (c) => mix(mix(c, PALE, pale * 0.55), DUSK, far * 0.2);
  return {
    main: wash(color),
    light: wash(mix(color, '#FFFFFF', 0.42)),
    dark: wash(mix(color, '#161C48', 0.38)),
    leaf: wash(LEAF),
    leafLight: wash('#6CCBA6'),
    leafDark: wash('#24685F'),
    bark: wash(BARK),
    barkLight: wash('#8C78A3'),
    centre: wash(CENTRE),
    white: wash('#F4FFFB'),
  };
}

const fill = (d, color, o) => ({ d, fill: color, o });
const line = (d, color, w) => ({ d, stroke: color, w });

const seed = (c) => [fill('M-14 1Q-9 -7 0 -7.5T14 1Q0 3 -14 1Z', '#4A4378'), fill(leaf(0.5, -3, UP - 0.35, 10, 4.2, 0.4), c.main), fill(oval(-1.6, -8, 1, 1.7), c.light, 0.9)];

/** Two first leaves in the habit's colour. */
function sprout(c, g) {
  const h = 9 + g * 9;
  const s = 0.75 + g * 0.35;
  return [
    line(`M0 0Q${n1(-1.5)} ${n1(-h * 0.5)} 0 ${n1(-h)}`, c.leaf, 2.2),
    fill(leaf(0, -h, UP - 1.02, 13 * s, 4.6 * s, 0.6), c.main),
    fill(leaf(0, -h, UP + 1.02, 13 * s, 4.6 * s, 0.6), c.main),
    fill(leaf(0, -h, UP - 1.02, 10 * s, 1.5 * s, 0.6) + leaf(0, -h, UP + 1.02, 10 * s, 1.5 * s, 0.6), c.light, 0.55),
    ...(g > 0.55 ? [fill(leaf(0, -h, UP, 8 * s, 2.4 * s), c.light)] : []),
  ];
}

/** The branches of a plant: how many, how they fan out, how tall. The one in the middle comes last, over the others. */
function fan(count, spread, height, random) {
  return Array.from({ length: count }, (_, i) => {
    const side = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const tall = height * (1 - Math.abs(side) * 0.24 + (random() - 0.5) * 0.12);
    return { side, x: side * spread + (random() - 0.5) * 3, y: -tall };
  }).sort((a, b) => Math.abs(b.side) - Math.abs(a.side));
}
const stem = ({ x, y }, bend = 0.3) => `M0 0Q${n1(x * bend)} ${n1(y * 0.55)} ${n1(x)} ${n1(y)}`;

const SPECIES = {
  // Poppies, then a round blossom tree.
  body: {
    plant(c, g, random) {
      const [top] = fan(1, 0, 25 + g * 9, random);
      const at = (t) => [top.x * t * t, top.y * t];
      const pairs = [0.3, 0.55, 0.78].map((t, i) => [at(t), 11 - i * 2]);
      return [
        line(stem(top), c.leaf, 2.4),
        fill(pairs.map(([[x, y], l]) => leaf(x, y, UP - 1.05, l, 3.6) + leaf(x, y, UP + 1.05, l, 3.6)).join(''), c.leaf),
        fill(pairs.map(([[x, y], l]) => leaf(x, y, UP - 1.05, l * 0.8, 1.2)).join(''), c.leafLight, 0.7),
        fill(leaf(top.x, top.y + 2, UP, 11 + g * 2, 4.8, 0.45), c.main),
        fill(leaf(top.x, top.y + 2, UP - 0.5, 6, 2, 0.45) + leaf(top.x, top.y + 2, UP + 0.5, 6, 2, 0.45), c.leaf),
      ];
    },
    flower(c, g, random) {
      const heads = fan(g > 0.45 ? 3 : 2, 13, 37 + g * 11, random);
      const r = 9.5 + g * 1.5;
      return [
        line(heads.map((h) => stem(h)).join(''), c.leaf, 2.4),
        fill([-1.25, -0.75, 0.75, 1.25].map((a, i) => leaf(0, -1, UP + a, i % 3 ? 17 : 14, 3.8)).join(''), c.leaf),
        fill([-0.75, 0.75].map((a) => leaf(0, -1, UP + a, 13, 1.2)).join(''), c.leafLight, 0.7),
        fill(heads.map((h) => flower(h.x, h.y, r, 6, h.x, 0.5)).join(''), c.dark),
        fill(heads.map((h) => flower(h.x, h.y - 0.6, r * 0.9, 5, UP + h.x, 0.52)).join(''), c.main),
        fill(heads.map((h) => flower(h.x, h.y - 0.6, r * 0.62, 5, UP + h.x, 0.26)).join(''), c.light, 0.75),
        fill(heads.map((h) => dot(h.x, h.y - 0.6, 2.6)).join(''), c.centre),
      ];
    },
    tree(c, g, random) {
      const r = 27 + g * 4;
      const y = -58 - g * 3;
      const blooms = Array.from({ length: 9 + Math.round(g * 6) }, (_, i) => {
        const a = i * 2.4;
        const far = Math.sqrt((i + 0.6) / 15) * r * 0.95;
        return [Math.cos(a) * far, y + Math.sin(a) * far * 0.82];
      });
      return [
        fill(`M-6.5 1Q-3 -4 -3.4 -18Q-4 -32 -2.6 -42L3 -42Q2.4 -28 3.4 -16Q3.8 -4 7 1Q0 3.4 -6.5 1Z`, c.bark),
        line(`M-1 -26Q-9 -34 -14 -44M1 -22Q9 -30 15 -42`, c.bark, 3),
        line(`M-1.4 -6Q-1.6 -22 -0.8 -38`, c.barkLight, 1.2),
        fill(cloud(0, y + 3, r, r * 0.82, 9, random), c.dark),
        fill(cloud(-2, y - 1, r * 0.84, r * 0.66, 8, random), c.main),
        fill(cloud(-7, y - r * 0.3, r * 0.44, r * 0.3, 6, random), c.light, 0.5),
        fill(blooms.map(([x, yy]) => flower(x, yy, 3.6, 5, x, 0.5)).join(''), c.light),
        fill([-15, 10, 19].slice(0, 1 + Math.round(g * 2)).map((x) => oval(x, 1.5, 2, 0.9)).join(''), c.main, 0.8),
      ];
    },
  },
  // Bluebells, then a tree of clouds.
  mind: {
    plant(c, g) {
      const top = { x: 9, y: -24 - g * 8 };
      const arc = `M0 0C-3 ${n1(top.y * 0.6)} -1 ${n1(top.y)} ${top.x} ${n1(top.y)}`;
      return [
        line(arc, c.leaf, 2.2),
        fill(leaf(0, 0, UP - 0.55, 20 + g * 5, 3.2, 0.5) + leaf(0, 0, UP + 0.85, 16 + g * 4, 3, 0.5) + leaf(0, 0, UP - 1.15, 12, 2.6, 0.5), c.leaf),
        fill(leaf(0, 0, UP - 0.55, 16, 1, 0.5), c.leafLight, 0.7),
        fill(bell(top.x, top.y, 0.8) + (g > 0.4 ? bell(1.5, top.y + 1.5, 0.62) : ''), c.main),
        fill(oval(top.x - 1.4, top.y + 5, 0.8, 2.2), c.light, 0.8),
      ];
    },
    flower(c, g, random) {
      const count = g > 0.55 ? 3 : 2;
      const arcs = [
        { s: 1, h: 46 + g * 6, w: 17 },
        { s: -1, h: 37 + g * 6, w: 16 },
        { s: 1, h: 27, w: 19 },
      ].slice(0, count);
      const bells = arcs.flatMap(({ s, h, w }) => [
        [s * w, -h + 3, 1],
        [s * w * 0.55, -h - 1.5, 0.92],
        [s * w * 0.12, -h + 1.5, 0.76],
      ]);
      const wob = random() * 2;
      return [
        line(arcs.map(({ s, h, w }) => `M0 0C${n1(-s * 5)} ${n1(-h * 0.6)} ${n1(-s * 4)} ${n1(-h - 5)} ${n1(s * w)} ${n1(-h + 3)}`).join(''), c.leaf, 2.2),
        fill([-1.1, -0.5, 0.45, 1.05].map((a, i) => leaf(0, 0, UP + a, (i % 2 ? 24 : 18) + wob, 3.2, 0.5)).join(''), c.leaf),
        fill(leaf(0, 0, UP - 0.5, 18, 1, 0.5) + leaf(0, 0, UP + 0.45, 14, 1, 0.5), c.leafLight, 0.7),
        fill(bells.map(([x, y, k]) => bell(x, y, k)).join(''), c.main),
        fill(bells.map(([x, y, k]) => oval(x - 1.7 * k, y + 5.6 * k, 0.9 * k, 2.8 * k)).join(''), c.light, 0.85),
        fill(bells.map(([x, y, k]) => dot(x, y + 11.6 * k, 1.1 * k)).join(''), c.centre),
      ];
    },
    tree(c, g, random) {
      const k = 1 + g * 0.12;
      const pads = [
        [-15, -33, 15, 9, 4],
        [17, -47, 16, 10, 4],
        [-12, -62, 17, 10, 5],
        [7, -78, 16, 13, 5],
      ].map(([x, y, w, h, b]) => [x * k, y * k, (w + random() * 2) * k, h * k, b]);
      const under = pads.map(([x, y, w, h, b]) => pad(x, y + 2.5, w + 1.5, h, b)).join('');
      return [
        fill(`M-7 1Q-1 -6 -1 -14C-1 -24 -9 -30 -4 -42C-1 -50 7 -54 5 ${n1(-74 * k)}L9 ${n1(-74 * k)}C12 -52 2 -48 1 -40C-1 -30 6 -26 5 -12Q5 -5 8 1Q0 3.4 -7 1Z`, c.bark),
        line(`M-3 -24Q-10 -28 -14 -32M3 -42Q12 -42 17 -46`, c.bark, 2.8),
        fill(under, c.dark),
        fill(pads.map(([x, y, w, h, b]) => pad(x, y, w, h, b)).join(''), c.main),
        fill(pads.map(([x, y, w, h]) => pad(x - w * 0.18, y - h * 0.42, w * 0.55, h * 0.5, 3)).join(''), c.light, 0.55),
        fill(pads.flatMap(([x, y, w, h]) => [dot(x - w * 0.5, y - h * 0.2, 1.3), dot(x + w * 0.1, y - h * 0.5, 1.5), dot(x + w * 0.6, y - h * 0.15, 1.2)]).join(''), c.light),
      ];
    },
  },
  // Lavender, then a tree that rains flowers.
  spirit: {
    plant(c, g, random) {
      const stems = fan(3, 9, 24 + g * 7, random);
      return [
        line(stems.map((s) => stem(s)).join(''), c.leaf, 1.9),
        fill([-1.2, -0.7, 0.7, 1.2].map((a, i) => leaf(0, 0, UP + a, i % 3 ? 15 : 12, 1.9, 0.5)).join(''), c.leaf),
        fill(stems.map((s) => spike(s, 9 + g * 3, 2.3)).join(''), c.main),
        fill(stems.map((s) => dot(s.x, s.y - 6, 1.1)).join(''), c.light),
      ];
    },
    flower(c, g, random) {
      const stems = fan(g > 0.5 ? 5 : 3, g > 0.5 ? 19 : 13, 36 + g * 8, random);
      const long = 17 + g * 4;
      return [
        line(stems.map((s) => stem(s)).join(''), c.leaf, 2),
        fill([-1.3, -0.85, -0.4, 0.4, 0.85, 1.3].map((a, i) => leaf(0, 0, UP + a, 15 + (i % 3) * 4, 2, 0.5)).join(''), c.leaf),
        fill([-0.4, 0.85].map((a) => leaf(0, 0, UP + a, 14, 0.8, 0.5)).join(''), c.leafLight, 0.7),
        fill(stems.map((s) => spike(s, long, 3.6)).join(''), c.dark),
        fill(stems.map((s) => spike({ ...s, y: s.y - 1 }, long, 2.8)).join(''), c.main),
        fill(stems.flatMap((s) => [2, 7, 12].map((k, i) => dot(s.x + (i % 2 ? 1.5 : -1.5), s.y - k, 1.25))).join(''), c.light),
      ];
    },
    tree(c, g, random) {
      const w = 28 + g * 4;
      const strands = Array.from({ length: 9 }, (_, i) => {
        const side = i / 4 - 1;
        return { x: side * w * 0.88, y: -60 + side * side * 5, long: (25 - side * side * 3 + (random() - 0.5) * 11) * (0.85 + g * 0.25) };
      });
      const strand = ({ x, y, long }, r) => {
        const n = Math.ceil(long / 4.4);
        return Array.from({ length: n }, (_, i) => oval(x + Math.sin(i * 1.1 + x) * 0.8, y + i * 4.4, r * (1 - (i / n) * 0.62), 2.9)).join('');
      };
      const rain = (list, r) => list.map((s) => strand(s, r)).join('');
      return [
        fill(`M-7 1Q-2 -5 -3 -16C-4 -30 -10 -36 -3 -58L3 -58C-2 -38 4 -30 4 -16Q4 -5 8 1Q0 3.4 -7 1Z`, c.bark),
        line(`M-3 -40Q-13 -48 -19 -58M1 -44Q11 -48 18 -58`, c.bark, 2.8),
        fill(cloud(0, -64, w, 13, 9, random), c.dark),
        fill(rain(strands.filter((_, i) => i % 2), 3.7), c.dark),
        fill(rain(strands.filter((_, i) => i % 2 === 0), 3.5), c.main),
        fill(cloud(-1, -67, w * 0.86, 10.5, 8, random), c.main),
        fill(cloud(-7, -72, w * 0.45, 4.6, 6, random), c.light, 0.5),
        fill(strands.map(({ x, y, long }, i) => dot(x, y + 5 + (i % 3) * 5, 1.2) + dot(x + 0.5, y + long * 0.7, 0.9)).join(''), c.light),
      ];
    },
  },
  // A star lily, then a tall flame of leaves with white stars.
  discipline: {
    plant(c, g, random) {
      const h = 22 + g * 8 + random();
      return [
        line(`M0 0V${n1(-h)}`, c.leaf, 2.2),
        fill([-1.25, -0.62, 0.62, 1.25].map((a, i) => leaf(0, 0, UP + a, i % 3 ? 21 + g * 4 : 15, 3.4, 0.4)).join(''), c.leafDark),
        fill([-0.95, -0.32, 0.32, 0.95].map((a, i) => leaf(0, 0, UP + a, i % 3 ? 19 + g * 3 : 16, 2.4, 0.4)).join(''), c.leaf),
        fill(leaf(0, -h + 3, UP, 12 + g * 2, 3.6, 0.5), c.main),
        fill(leaf(0, -h + 3, UP - 0.14, 9, 1.2, 0.5), c.light, 0.8),
      ];
    },
    flower(c, g, random) {
      const heads = fan(g > 0.45 ? 3 : 2, 14, 38 + g * 11, random);
      const r = 11.5 + g * 1.5;
      return [
        line(heads.map((h) => stem(h)).join(''), c.leafDark, 2.4),
        fill([-1.3, -0.8, 0.8, 1.3].map((a, i) => leaf(0, 0, UP + a, i % 3 ? 26 : 18, 3.8, 0.4)).join(''), c.leafDark),
        fill([-1.05, -0.45, 0.45, 1.05].map((a) => leaf(0, 0, UP + a, 21, 2.4, 0.4)).join(''), c.leaf),
        fill(heads.map((h) => flower(h.x, h.y, r, 6, UP + 0.52, 0.25)).join(''), c.dark),
        fill(heads.map((h) => flower(h.x, h.y, r, 6, UP, 0.27)).join(''), c.main),
        fill(heads.map((h) => flower(h.x, h.y, r * 0.66, 6, UP, 0.12)).join(''), c.white, 0.65),
        fill(heads.map((h) => dot(h.x, h.y, 2.2)).join(''), c.centre),
      ];
    },
    tree(c, g, random) {
      const h = 70 + g * 8;
      const w = 18 + g * 2.5;
      // Long leaves one over the other, like a flame: the outer ones lower.
      const flame = (k, wide) =>
        [
          [-0.78, 0.6, 0.62],
          [0.78, 0.6, 0.62],
          [-0.4, 0.82, 0.8],
          [0.42, 0.8, 0.8],
          [0, 1, 0.95],
        ]
          .map(([side, tall, fat]) => leaf(side * w * 0.42, -17 - (1 - tall) * 6, UP + side * 0.34, h * tall * k, w * fat * wide, 0.36))
          .join('');
      const stars = [
        [-0.55, 0.26],
        [0.5, 0.2],
        [0.02, 0.36],
        [-0.36, 0.52],
        [0.48, 0.47],
        [0.08, 0.66],
        [-0.12, 0.86],
        [0.66, 0.34],
        [-0.72, 0.4],
      ].slice(0, 6 + Math.round(g * 3));
      return [
        fill('M-6 1Q-3 -5 -2.8 -24H2.8Q3 -5 6 1Q0 3.2 -6 1Z', c.bark),
        fill(flame(1, 1.12), c.dark),
        fill(flame(0.93, 0.9), c.main),
        fill(leaf(-w * 0.2, -22, UP - 0.12, h * 0.72, w * 0.36, 0.36) + leaf(-w * 0.46, -18, UP - 0.3, h * 0.44, w * 0.2, 0.36), c.light, 0.45),
        fill(stars.map(([x, y]) => flower(x * w, -17 - y * h, 4.6, 5, UP + x + random() * 0.4, 0.32)).join(''), c.white),
        fill(stars.map(([x, y]) => dot(x * w, -17 - y * h, 1.1)).join(''), c.centre),
      ];
    },
  },
};

/** A bell hanging from (x, y). */
function bell(x, y, k) {
  const p = (dx, dy) => `${n1(x + dx * k)} ${n1(y + dy * k)}`;
  return `M${p(0, 0)}C${p(-4.6, 0.5)} ${p(-4, 6)} ${p(-5.8, 10.5)}Q${p(-3.6, 9.2)} ${p(-2.4, 11.2)}Q${p(0, 9.4)} ${p(2.4, 11.2)}Q${p(3.6, 9.2)} ${p(5.8, 10.5)}C${p(4, 6)} ${p(4.6, 0.5)} ${p(0, 0)}Z`;
}

/** A spike of small flowers going up from the end of a stem. */
function spike({ x, y, side }, long, r) {
  const rows = Math.round(long / 3.4);
  return Array.from({ length: rows }, (_, i) => {
    const k = 1 - (i / rows) * 0.62;
    const cx = x + side * i * 0.5;
    const cy = y - i * 3.4;
    return i === rows - 1 ? oval(cx, cy, r * k, 2.4) : oval(cx - r * 0.6 * k, cy, r * k * 0.8, 2) + oval(cx + r * 0.6 * k, cy - 1, r * k * 0.8, 2);
  }).join('');
}

const FROM = [0, 0, 19, 47, 78];
const TO = [1, 19, 47, 78, 100];
/** The small ones are drawn a little bigger than life, so a new garden isn't an empty one. */
const BOOST = [1.4, 1.4, 1.2, 1.1, 1];
export const plantScale = (stage) => BOOST[stage];
/** How tall each size is, for the light over it and the room a tap has. */
const TALL = [14, 26, 42, 60, 96];
export const plantHeight = (stage) => TALL[stage] * BOOST[stage];

/**
 * The shapes of a plant: [{ d, fill, o } or { d, stroke, w }], back to front. `strength` 0 to 100, `pale` 0 to 1 for
 * one left alone, `far` 0 to 1 for the hills at the back.
 */
export function plantShapes({ species, color, stage, strength, id, pale = 0, far = 0 }) {
  const c = palette(color, pale, far);
  const g = Math.max(0, Math.min(1, (strength - FROM[stage]) / (TO[stage] - FROM[stage])));
  const random = randomOf(id);
  const kind = SPECIES[species] || SPECIES.discipline;
  if (stage <= 0) return seed(c);
  if (stage === 1) return sprout(c, g);
  return [kind.plant, kind.flower, kind.tree][stage - 2](c, g, random);
}

// ---------- Where they stand ----------

const ROOM = 34; // under the front row, for its icons

/**
 * Where each plant stands: { height, rows: [{ y, spots: [{ i, x, y, scale }] }] }, the back row first. The biggest
 * go to the back, like in any garden, and each row stands in the gaps of the one behind. The height only depends on
 * how many there are, so growing never moves the page.
 */
export function gardenLayout(stages, width) {
  const n = stages.length;
  const count = n <= 3 ? 1 : n <= 8 ? 2 : Math.max(3, Math.ceil(n / Math.max(4, Math.floor(width / 64))));
  const per = Array.from({ length: count }, (_, r) => Math.floor(n / count) + (r >= count - (n % count) ? 1 : 0));
  const pitch = (width - (count > 1 ? 10 : 0)) / (Math.max(...per) + (count > 1 ? 0.5 : 0));
  const scale = count === 1 ? [1.6, 1.4, 1.2][n - 1] : count === 2 ? 1.08 : Math.min(0.92, pitch / 68);
  const gap = count === 2 ? 68 : 66;
  const top = TALL[4] * scale + 20;
  const order = stages.map((_, i) => i).sort((a, b) => stages[b] - stages[a] || a - b);
  const same = (r) => r > 0 && per[r] % 2 === per[r - 1] % 2;
  // Rows of the same size are moved half a step apart, all of them centred together.
  const steps = per.map((_, r) => per.slice(0, r + 1).filter((__, k) => same(k)).length % 2);
  const middle = (Math.min(...steps) + Math.max(...steps)) / 2;
  const rows = per.map((many, r) => {
    const shift = (steps[r] - middle) * (pitch / 2);
    const from = per.slice(0, r).reduce((a, b) => a + b, 0);
    const y = top + r * gap;
    const mine = order.slice(from, from + many).sort((a, b) => a - b);
    return { y, spots: mine.map((i, k) => ({ i, x: width / 2 + shift + (k - (many - 1) / 2) * pitch, scale: scale * (1 - (count - 1 - r) * 0.04) })) };
  });
  return { height: Math.round(top + (count - 1) * gap + ROOM), pitch, rows: rows.map((row, r) => ({ ...row, spots: row.spots.map((s) => ({ ...s, y: hillAt(s.x, row.y, r, width) })) })) };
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

/** Stars of one brightness over a garden, in one path. */
export function starsPath(width, height, which) {
  const random = randomOf(`stars${which}`);
  return Array.from({ length: which ? 12 : 20 }, () => dot(random() * width, 6 + random() * random() * height, which ? 1.1 : 0.7)).join('');
}
