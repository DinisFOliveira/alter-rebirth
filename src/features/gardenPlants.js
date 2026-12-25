/**
 * The plants of the garden (pure: no React). A habit's plant comes from what the habit is (reeds for water, papyrus
 * for reading, an oak for the gym) or, when its name says nothing, from the attribute it trains, and two habits only
 * share one when there are more habits than plants. plantShapes() gives the shapes of one, standing on (0, 0) and
 * growing up (negative y): five sizes, and inside each it still grows a little with every point of strength.
 */
import { bloom, cloud, dot, fill, flat, flower, leaf, line, mix, n1, oval, pad, petal, randomOf, UP } from './gardenArt';
import { iconFor } from './habitIcons';

// ---------- Which plant ----------

/** What grows for each attribute. */
const KINDS = {
  body: 'blossom sunflower oak palm pumpkin mushroom',
  mind: 'cloud hydrangea papyrus trellis',
  spirit: 'wisteria magnolia lantern lotus moongate',
  discipline: 'flame bamboo topiary fir cactus aloe',
};
const STATS = Object.keys(KINDS);
const list = (words) => words.split(' ');

/** The plant that goes with what a habit is about, by its icon (so by its name and emoji): best first. */
const MEANT = Object.fromEntries(
  Object.entries({
    // Strong, and slow to grow.
    oak: 'dumbbell biceps kettlebell boxing trophy',
    // Where the road goes.
    palm: 'run treadmill walk hike shoe bike football basketball tennis swim globe',
    // Turns to the light.
    sunflower: 'sun sunrise sunscreen sun-cream alarm egg chicken fish',
    pumpkin: 'meal beef apple salad broccoli carrot soup lunchbox box cart bread',
    mushroom: 'creatine pill shaker milk stethoscope',
    pond: 'drop glass shower bath tea',
    lotus: 'lotus yoga wind lungs leaf candle pray',
    // Paper was made from it.
    papyrus: 'book books journal pen pencil note glasses',
    // Climbs a little every day.
    trellis: 'study language speech code laptop chart brain bulb folder briefcase',
    hydrangea: 'palette guitar music brush puzzle gamepad headphones',
    // Opens at night.
    moongate: 'sleep moon bed-zzz clock',
    lantern: 'call telephone chat people family love send handshake invite beer eye heart',
    magnolia: 'hand-heart flower smile sparkles gift',
    // Bends and doesn't break.
    bamboo: 'stretch neck stand clipboard list calendar target star top',
    // Kept in shape.
    topiary: 'bed broom shirt washer sheets hanger home trash comb scissors beard razor hand',
    // Does very well without.
    cactus: 'forbid lock phone-off screen-off phone hourglass fries juice candy cookie coffee smoke wine tv plug',
    aloe: 'cream tooth toothbrush floss',
    fir: 'cold thermometer',
  }).flatMap(([kind, icons]) => list(icons).map((icon) => [icon, kind]))
);

const planted = new WeakMap(); // the list of habits → what kindsOf made of it

/**
 * The plant of every habit of the list: { id: kind }. Ids start with the time a habit was made: they choose in that
 * order, so a new habit never changes the plant of an older one. When the plant it is about is taken, or it is about
 * none, it takes a free one of its attribute: first the one no name asks for, so the others wait for who means them.
 */
export function kindsOf(habits) {
  if (planted.has(habits)) return planted.get(habits);
  const kinds = {};
  const used = {};
  for (const h of [...habits].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const meant = MEANT[iconFor(h)];
    const [plain, ...own] = list(KINDS[h.stat] || KINDS.discipline);
    const from = Math.floor(randomOf(h.id)() * own.length);
    const choice = [...(meant ? [meant] : []), plain, ...own.slice(from), ...own.slice(0, from), ...STATS.flatMap((s) => list(KINDS[s])), 'pond'];
    const kind = choice.reduce((best, k) => ((used[k] || 0) < (used[best] || 0) ? k : best));
    kinds[h.id] = kind;
    used[kind] = (used[kind] || 0) + 1;
  }
  planted.set(habits, kinds);
  return kinds;
}

/** The plant of one habit among the others. */
export const kindIn = (habits, habit) => (habits && kindsOf(habits)[habit.id]) || kindsOf([habit])[habit.id];

// ---------- Colours ----------

/** The flowers of an attribute: its colour, and others near it. */
const TINTS = {
  body: ['#FF4F4F', '#FF7A52', '#FF6188', '#FF9A4A'],
  mind: ['#5CA8FF', '#4CC9F0', '#8C97FF'],
  spirit: ['#B57CFF', '#EE8BE0', '#D3B0FF'],
  discipline: ['#2BD9A6', '#7FDB6A', '#4FD6C4'],
};
/** The one a habit has, always the same. */
export const tintOf = (habit) => {
  const tints = TINTS[habit.stat] || TINTS.discipline;
  return tints[Math.floor(randomOf(`tint${habit.id}`)() * tints.length)];
};

const PALE = '#5A6485'; // what one left alone looks like

function palette(color, pale, far, haze) {
  const wash = (c) => mix(mix(c, PALE, pale * 0.55), haze, far * 0.2);
  /** Three tones of one colour: [dark, main, light]. */
  const tones = (c) => [wash(mix(c, '#131A46', 0.4)), wash(c), wash(mix(c, '#F2FFE0', 0.36))];
  const [dark, main] = tones(color);
  return {
    wash,
    tones,
    main,
    dark,
    light: wash(mix(color, '#FFFFFF', 0.42)),
    leaf: wash('#3FA58B'),
    leafLight: wash('#6CCBA6'),
    leafDark: wash('#24685F'),
    bark: wash('#6B587F'),
    barkLight: wash('#8C78A3'),
    centre: wash('#FFD66B'),
    white: wash('#F4FFFB'),
  };
}

// ---------- The first two sizes ----------

const seed = (c) => [fill('M-14 1Q-9 -7 0 -7.5T14 1Q0 3 -14 1Z', '#4A4378'), fill(leaf(0.5, -3, UP - 0.35, 10, 4.2, 0.4), c.main), fill(oval(-1.6, -8, 1, 1.7), c.light, 0.9)];

/** The first leaves: two round ones, blades like grass, or a curled tip. */
const FIRST = { bamboo: 1, papyrus: 1, aloe: 1, pond: 1, palm: 1, lantern: 2, moongate: 2, wisteria: 2, trellis: 2, mushroom: 3, cactus: 3 };
const SPROUTS = [
  (c, h, s, g) => [
    line(`M0 0Q-1.5 ${n1(-h * 0.5)} 0 ${n1(-h)}`, c.leaf, 2.2),
    fill(leaf(0, -h, UP - 1.02, 13 * s, 4.6 * s, 0.6) + leaf(0, -h, UP + 1.02, 13 * s, 4.6 * s, 0.6), c.main),
    fill(leaf(0, -h, UP - 1.02, 10 * s, 1.5 * s, 0.6) + leaf(0, -h, UP + 1.02, 10 * s, 1.5 * s, 0.6), c.light, 0.55),
    ...(g > 0.55 ? [fill(leaf(0, -h, UP, 8 * s, 2.4 * s), c.light)] : []),
  ],
  (c, h, s) => [
    fill([-0.62, 0.7].map((a) => leaf(0, 1, UP + a, h * 1.15, 2.6 * s, 0.4)).join(''), c.leaf),
    fill(leaf(0, 1, UP - 0.12, h * 1.6, 3 * s, 0.4), c.main),
    fill(leaf(0.4, -1, UP - 0.1, h * 1.2, 0.9 * s, 0.4), c.light, 0.7),
  ],
  (c, h, s) => [
    line(`M0 0C-2 ${n1(-h * 0.7)} -1 ${n1(-h * 1.5)} ${n1(6 * s)} ${n1(-h * 1.35)}Q${n1(9 * s)} ${n1(-h * 1.1)} ${n1(6 * s)} ${n1(-h * 0.98)}`, c.leaf, 2.2),
    fill(leaf(-0.6, -h * 0.5, UP - 1.1, 10 * s, 3.8 * s, 0.6), c.main),
    fill(leaf(-0.6, -h * 0.7, UP + 1.2, 8 * s, 3 * s, 0.6), c.main),
    fill(dot(6 * s, -h * 0.98, 1.9 * s), c.light),
  ],
  (c, h, s) => [
    fill(cap(-6 * s, 0, 4 * s, 3.4 * s), c.dark),
    fill(cap(1.5, 0, 6.4 * s, h * 0.95), c.main),
    fill(oval(-0.6, -h * 0.55, 1.3 * s, 2.6 * s), c.light, 0.6),
  ],
];

// ---------- What the plants are made of ----------

/** How tall it stands (before BOOST) at each size, so a plant never looks smaller than the day before. */
const grown = (s, g) => (s === 2 ? 31 + g * 8 : s === 3 ? 43 + g * 13 : 66 + g * 24);

/** A trunk with roots, `w` wide at the ground, up to `h`. */
const trunk = (w, h, x = 0) =>
  `M${n1(-w)} 1Q${n1(-w * 0.45)} ${n1(-h * 0.08)} ${n1(-w * 0.42)} ${n1(-h * 0.45)}L${n1(x - w * 0.28)} ${n1(-h)}H${n1(x + w * 0.28)}L${n1(w * 0.42)} ${n1(-h * 0.45)}Q${n1(w * 0.45)} ${n1(-h * 0.08)} ${n1(w)} 1Q0 3 ${n1(-w)} 1Z`;

/** Half an egg lying on its flat side, `h` tall. */
function cap(x, y, r, h, belly = 0) {
  return `M${n1(x - r)} ${n1(y)}C${n1(x - r)} ${n1(y - h * 1.3)} ${n1(x + r)} ${n1(y - h * 1.3)} ${n1(x + r)} ${n1(y)}Q${n1(x)} ${n1(y + belly)} ${n1(x - r)} ${n1(y)}Z`;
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
const all = (items, draw) => items.map(draw).join('');

/** Still water with a lit edge: it stays level when the plant leans. */
const water = (c, w) => [flat(oval(0, 1.5, w, w * 0.2), c.wash('#2C4C93')), flat(oval(0, 1.9, w * 0.88, w * 0.15), c.wash('#4C7FCB')), flat(oval(-w * 0.3, 0.2, w * 0.24, 0.5) + oval(w * 0.34, 3.4, w * 0.2, 0.5), c.wash('#CFE2FF'), 0.7)];

/** A water lily lying on the water at (x, y). */
const lily = (c, x, y, r) => {
  const ring = (angles, long, wide) => all(angles, (a) => petal(x, y, UP + a, long * r, wide * r));
  return [flat(ring([-1.35, 1.35, -0.9, 0.9], 1, 0.24), c.dark), flat(ring([-0.5, 0.5, 0], 1, 0.26), c.main), flat(ring([-0.22, 0.24], 0.68, 0.2), c.light)];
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

// ---------- The plants: (colours, size 2 to 4, how far into it 0 to 1, its own numbers) ----------

const SPECIES = {
  // A wide crown on a thick trunk, with something red in it.
  oak(c, s, g, random) {
    const h = grown(s, g) * 0.94;
    const w = h * 0.4;
    const [dark, main, light] = c.tones('#4F9A54');
    const at = [[-0.66, 0.48, 0.42], [0.68, 0.51, 0.42], [0, 0.6, 0.55], [-0.4, 0.74, 0.42], [0.42, 0.76, 0.4], [0.02, 0.86, 0.38]].slice(0, s === 2 ? 3 : 6).map(([x, y, r]) => [x * w, -y * h, r * w * (0.95 + random() * 0.12)]);
    const fruit = [[-0.72, 0.42], [0.1, 0.52], [0.62, 0.46], [-0.3, 0.68], [0.4, 0.72], [-0.02, 0.88], [0.86, 0.56], [-0.5, 0.54]].slice(0, s === 2 ? 0 : s === 3 ? 4 : 5 + Math.round(g * 3)).map(([x, y]) => [x * w, -y * h]);
    return [
      fill(trunk(w * 0.24, h * 0.6), c.bark),
      line(`M0 ${n1(-h * 0.26)}Q${n1(-w * 0.3)} ${n1(-h * 0.34)} ${n1(-w * 0.55)} ${n1(-h * 0.46)}M0 ${n1(-h * 0.24)}Q${n1(w * 0.3)} ${n1(-h * 0.36)} ${n1(w * 0.55)} ${n1(-h * 0.48)}`, c.bark, w * 0.1),
      line(`M${n1(-w * 0.05)} -4V${n1(-h * 0.36)}`, c.barkLight, 1.2),
      fill(all(at, ([x, y, r]) => cloud(x, y + r * 0.12, r * 1.08, r * 0.86, 7, random)), dark),
      fill(all(at, ([x, y, r]) => cloud(x - r * 0.06, y - r * 0.08, r * 0.86, r * 0.66, 6, random)), main),
      fill(all(at.slice(-4), ([x, y, r]) => oval(x - r * 0.25, y - r * 0.36, r * 0.42, r * 0.2)), light, 0.6),
      fill(all(fruit, ([x, y]) => dot(x, y, 2.7)), c.main),
      fill(all(fruit, ([x, y]) => dot(x - 0.8, y - 0.9, 0.8)), c.light),
    ];
  },

  palm(c, s, g, random) {
    const h = grown(s, g) * (s === 2 ? 0.72 : 0.78);
    const long = 13 + h * 0.3;
    const top = { x: h * (0.1 + random() * 0.1), y: -h };
    const [dark, main, light] = c.tones('#3FA873');
    // A frond: how far it reaches to a side, and how high its tip ends (less than 0 hangs).
    const frond = ([out, up], fat) => {
      const [ex, ey] = [top.x + out * long, top.y - up * long];
      const [mx, my] = [top.x + out * long * 0.52, Math.min(top.y, ey) - long * 0.34];
      return `M${n1(top.x)} ${n1(top.y + 1)}Q${n1(mx)} ${n1(my)} ${n1(ex)} ${n1(ey)}Q${n1(mx + out * long * 0.02)} ${n1(my + long * fat)} ${n1(top.x)} ${n1(top.y + 3.4)}Z`;
    };
    const rib = ([out, up]) => `M${n1(top.x)} ${n1(top.y + 1)}Q${n1(top.x + out * long * 0.5)} ${n1(top.y - Math.max(0, up) * long - long * 0.22)} ${n1(top.x + out * long * 0.84)} ${n1(top.y - up * long * 0.8 - long * 0.02)}`;
    const rings = Array.from({ length: s * 2 }, (_, i) => 0.12 + (i / (s * 2)) * 0.8);
    const front = [[-1.02, 0.02], [0.98, 0.06], [-0.5, 0.52], [0.62, 0.46]];
    const nuts = [[-3, 4], [2.6, 4.6], [-0.4, 6.6], [4.8, 2]].slice(0, s === 2 ? 0 : s);
    return [
      fill(all([[-0.92, -0.46], [0.9, -0.42], [-0.86, 0.34], [0.12, 0.6], [0.92, 0.32]], (f) => frond(f, 0.36)), dark),
      fill(`M-4 1Q-2.4 ${n1(-h * 0.5)} ${n1(top.x - 1.7)} ${n1(top.y)}H${n1(top.x + 1.8)}Q${n1(3 + top.x * 0.2)} ${n1(-h * 0.5)} 4.6 1Q0 3 -4 1Z`, c.wash('#8A6A76')),
      line(all(rings, (t) => `M${n1(top.x * t * t - 1.6)} ${n1(top.y * t)}h3.6`), c.wash('#B28F92'), 1),
      fill(all(front, (f) => frond(f, 0.3)), main),
      line(all(front, rib), light, 1),
      fill(all(nuts, ([x, y]) => dot(top.x + x, top.y + y, 2.6)), c.main),
      fill(all(nuts, ([x, y]) => dot(top.x + x - 0.6, top.y + y - 0.8, 0.8)), c.light),
    ];
  },

  sunflower(c, s, g, random) {
    const h = grown(s, g);
    const gold = mix(c.main, c.wash('#FFBE3A'), 0.86);
    const heads = (s === 4 ? [[-17, 0.56, 9], [16, 0.68, 10.5], [-1, 0.82, 14 + g * 1.5]] : s === 3 ? [[-1, 0.78, 10.5 + g * 1.5]] : [[0, 0.84, 5]]).map(([x, y, r]) => ({ x: x + (random() - 0.5) * 3, y: -y * h, r }));
    const leaves = all(s === 4 ? [[0.16, -1], [0.24, 1], [0.4, -1], [0.5, 1]] : [[0.24, -1], [0.42, 1]], ([y, side]) => leaf(0, -y * h, UP + side * 1.15, 11 + s * 1.6, 5.4, 0.45));
    return [
      line(heads.map((p) => stem(p, 0.15)).join(''), c.leaf, 2.6),
      fill(leaves, c.leaf),
      fill(all([0.24, 0.5], (y) => leaf(0, -y * h, UP + 1.15, 10, 1.4, 0.45)), c.leafLight, 0.6),
      ...(s === 2
        ? [fill(all(heads, ({ x, y }) => leaf(x, y + 4, UP, 13, 5.2, 0.45)), gold), fill(all(heads, ({ x, y }) => leaf(x, y + 5, UP - 0.62, 9, 2.8, 0.45) + leaf(x, y + 5, UP + 0.62, 9, 2.8, 0.45)), c.leaf)]
        : [
            fill(all(heads, ({ x, y, r }) => bloom(x, y, r, 12, 0.2, 0.55)), mix(gold, c.dark, 0.45)),
            fill(all(heads, ({ x, y, r }) => bloom(x, y, r * 0.94, 12, 0.46, 0.5)), gold),
            fill(all(heads, ({ x, y, r }) => dot(x, y, r * 0.46)), c.wash('#6A3B34')),
            fill(all(heads, ({ x, y, r }) => dot(x, y, r * 0.26)), c.wash('#472733')),
            fill(all(heads, ({ x, y, r }) => dot(x - r * 0.24, y - r * 0.22, 0.9) + dot(x + r * 0.1, y - r * 0.32, 0.8) + dot(x - r * 0.33, y + r * 0.06, 0.7)), c.centre, 0.8),
          ]),
    ];
  },

  // Round fruit among big leaves, low on the ground.
  pumpkin(c, s, g, random) {
    const k = (s === 2 ? 0.62 : s === 3 ? 0.8 : 0.98) + g * 0.12;
    const orange = mix(c.main, c.wash('#FF9430'), 0.82);
    const fruits = [[-18, -8.5, 10], [18, -7, 8.5], [1, -12, 14]].slice(s === 4 ? 0 : s === 3 ? 2 : 3).map(([x, y, r]) => [x * k, y * k, r * k * (0.95 + random() * 0.1)]);
    const leaves = [[-25, -20, 9], [24, -21, 9.5], [-9, -31, 10], [11, -32, 9], [-29, -5, 7], [30, -5, 6.5]].slice(0, s === 2 ? 4 : 6).map(([x, y, r]) => [x * k, y * k, r * k]);
    const [dark, main, light] = c.tones('#5BA04E');
    const blooms = s === 2 ? [[-7, -30]] : [[23, -29], [-20, -30], [1, -38]].slice(0, s - 1);
    return [
      line(all(leaves, ([x, y]) => `M0 0Q${n1(x * 0.5)} ${n1(y * 1.2)} ${n1(x)} ${n1(y)}`), dark, 1.8),
      fill(all(leaves, ([x, y, r]) => cloud(x, y, r, r * 0.84, 5, random)), dark),
      fill(all(leaves, ([x, y, r]) => cloud(x - 0.6, y - 1, r * 0.8, r * 0.64, 5, random)), main),
      fill(all(leaves, ([x, y, r]) => oval(x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.16)), light, 0.6),
      fill(all(blooms, ([x, y]) => bloom(x * k, y * k, 5.4, 5, UP, 0.42)), c.centre),
      ...fruits.flatMap(([x, y, r]) => [
        fill(oval(x - r * 0.5, y, r * 0.6, r * 0.86) + oval(x + r * 0.5, y, r * 0.6, r * 0.86), mix(orange, c.wash('#8A2F4A'), 0.42)),
        fill(oval(x - r * 0.24, y - 0.4, r * 0.52, r * 0.82) + oval(x + r * 0.24, y - 0.4, r * 0.52, r * 0.82), orange),
        fill(oval(x - r * 0.28, y - r * 0.3, r * 0.13, r * 0.32) + oval(x + r * 0.12, y - r * 0.36, r * 0.1, r * 0.3), c.wash('#FFD9A0'), 0.6),
      ]),
      ...(fruits.length ? [line(all(fruits, ([x, y, r]) => `M${n1(x)} ${n1(y - r * 0.76)}q0.4 ${n1(-r * 0.3)} ${n1(r * 0.3)} ${n1(-r * 0.4)}`), c.leafDark, 2.4)] : []),
    ];
  },

  // Caps with a light of their own under them.
  mushroom(c, s, g, random) {
    const h = grown(s, g) * 0.84;
    const caps = (s === 4
      ? [[-21, 0.42, 11], [22, 0.54, 12.5], [11, 0.22, 7.5], [-3, 0.86, 22 + g * 3], [-12, 0.2, 6]]
      : s === 3
        ? [[14, 0.5, 9.5], [-3, 0.86, 16 + g * 2], [-14, 0.3, 6.5]]
        : [[-2, 0.82, 11 + g * 2], [10, 0.4, 6]]
    ).map(([x, y, r]) => ({ x: x * (0.94 + random() * 0.12), y: -y * h, r }));
    const cream = c.wash('#E9DDF2');
    return [
      fill(all(caps, ({ x, y, r }) => `M${n1(x * 0.8 - r * 0.24)} 1Q${n1(x - r * 0.06)} ${n1(y * 0.5)} ${n1(x - r * 0.16)} ${n1(y)}H${n1(x + r * 0.16)}Q${n1(x + r * 0.1)} ${n1(y * 0.5)} ${n1(x * 0.8 + r * 0.26)} 1Z`), cream),
      fill(all(caps, ({ x, y, r }) => oval(x, y + r * 0.16, r * 0.8, r * 0.34)), c.centre, 0.12),
      fill(all(caps, ({ x, y, r }) => cap(x, y, r, r * 0.86, r * 0.34)), c.dark),
      fill(all(caps, ({ x, y, r }) => cap(x, y - r * 0.05, r * 0.97, r * 0.84, -r * 0.12)), c.main),
      fill(all(caps, ({ x, y, r }) => oval(x, y + r * 0.02, r * 0.74, r * 0.13)), c.wash('#FFE7B8')),
      fill(all(caps, ({ x, y, r }) => oval(x - r * 0.4, y - r * 0.46, r * 0.17, r * 0.12) + oval(x + r * 0.08, y - r * 0.62, r * 0.13, r * 0.09) + (r > 9 ? oval(x + r * 0.5, y - r * 0.34, r * 0.14, r * 0.1) + oval(x - r * 0.06, y - r * 0.28, r * 0.09, r * 0.06) : '')), c.light, 0.85),
    ];
  },

  // Reeds with their brown heads, and a water lily.
  pond(c, s, g, random) {
    const h = grown(s, g) * 0.9;
    const w = s === 2 ? 20 : s === 3 ? 27 : 33;
    const reeds = [[-9, 0.86], [9, 1], [-17, 0.68], [17, 0.76], [1, 0.72]].slice(0, s).map(([x, y]) => ({ x: x * (w / 33) + (random() - 0.5) * 2, y: -y * h }));
    const [dark, main] = c.tones('#57A874');
    const pink = mix(c.main, c.wash('#FF9FD0'), 0.7);
    return [
      ...water(c, w),
      fill(all([-0.34, -0.14, 0.12, 0.3], (a) => leaf(a * 24, 0, UP + a, h * (0.8 - Math.abs(a) * 0.7), 2.6, 0.35)), dark),
      line(all(reeds, ({ x, y }) => `M${n1(x * 0.7)} 0L${n1(x)} ${n1(y)}`), main, 1.7),
      fill(all([-0.44, 0.2, 0.42], (a) => leaf(a * 20, 1, UP + a, h * 0.6, 2.2, 0.35)), main),
      line(all(reeds, ({ x, y }) => `M${n1(x * 0.96)} ${n1(y + h * 0.05)}L${n1(x * 0.9)} ${n1(y + h * 0.2)}`), c.wash('#9A5F4C'), 5),
      line(all(reeds, ({ x, y }) => `M${n1(x * 0.96 - 1.1)} ${n1(y + h * 0.06)}L${n1(x * 0.91 - 1.1)} ${n1(y + h * 0.17)}`), c.wash('#C98A66'), 1.2),
      flat(oval(-w * 0.42, 2.4, w * 0.26, 2.6) + oval(w * 0.52, 3, w * 0.22, 2.2), main),
      ...(s > 2 ? lily({ ...c, main: pink, dark: mix(pink, c.dark, 0.4), light: mix(pink, c.white, 0.6) }, -w * 0.46, 2.2, s === 3 ? 9 : 11.5 + g) : []),
    ];
  },

  // One big flower over the water.
  lotus(c, s, g) {
    const h = grown(s, g) * 0.62;
    const w = s === 2 ? 19 : s === 3 ? 25 : 31;
    const r = s === 2 ? 11 : s === 3 ? 17 + g * 2 : 25 + g * 3;
    const y = -h + r * 0.42;
    const ring = (angles, long, wide, turn = 0) => all(angles, (a) => petal(0, y, UP + a + turn, long * r, wide * r));
    return [
      ...water(c, w),
      line(`M0 1Q-2 ${n1(y * 0.5)} 0 ${n1(y)}${s > 2 ? `M${n1(-w * 0.3)} 1Q${n1(-w * 0.62)} ${n1(y * 0.4)} ${n1(-w * 0.66)} ${n1(y * 0.72)}` : ''}`, c.leaf, 2.2),
      flat(oval(-w * 0.5, 2.2, w * 0.34, 3) + oval(w * 0.52, 2.6, w * 0.32, 2.8), c.leaf),
      flat(oval(-w * 0.52, 1.6, w * 0.2, 1.3) + oval(w * 0.5, 2, w * 0.18, 1.2), c.leafLight, 0.6),
      ...(s > 2 ? [fill(petal(-w * 0.66, y * 0.72 + 2, UP - 0.1, r * 0.55, r * 0.2), c.main)] : []),
      ...(s === 2
        ? [fill(ring([-0.42, 0.42], 0.95, 0.3), c.dark), fill(ring([0], 1.15, 0.36), c.main), fill(ring([0], 0.8, 0.12), c.light, 0.7)]
        : [
            fill(ring([-1.42, 1.42, -0.98, 0.98], 1.02, 0.24), c.dark),
            fill(ring([-0.56, 0.56, -1.2, 1.2], 1, 0.25), c.main),
            fill(ring([-0.24, 0.24], 1.04, 0.24), mix(c.main, c.light, 0.45)),
            fill(ring([-0.74, 0.74], 0.72, 0.2), mix(c.main, c.light, 0.45)),
            fill(ring([0, -0.42, 0.42], 0.72, 0.2), c.light),
            fill(oval(0, y - r * 0.12, r * 0.16, r * 0.14), c.centre),
          ]),
    ];
  },

  // Sprays of threads on tall stems.
  papyrus(c, s, g, random) {
    const h = grown(s, g) * 0.8;
    const stems = fan([3, 4, 6][s - 2], [8, 14, 21][s - 2], h, random);
    const r = [8, 11.5, 14 + g][s - 2];
    const rays = [-1.75, -1.3, -0.88, -0.44, 0, 0.44, 0.88, 1.3, 1.75];
    const tip = (p, a) => [p.x + Math.sin(a) * r, p.y - Math.cos(a) * r * 0.86 + a * a * r * 0.12];
    const [dark, main] = c.tones('#4FA682');
    return [
      line(stems.map((p) => stem(p, 0.2)).join(''), main, 1.9),
      fill(all([-0.8, 0.7, -0.35, 0.3], (a) => leaf(0, 1, UP + a, h * 0.36, 2.6, 0.4)), dark),
      line(all(stems, (p) => all(rays, (a) => { const [x, y] = tip(p, a); return `M${n1(p.x)} ${n1(p.y)}Q${n1(p.x + Math.sin(a) * r * 0.55)} ${n1(p.y - Math.cos(a) * r * 0.62 - r * 0.12)} ${n1(x)} ${n1(y)}`; })), mix(main, c.light, 0.35), 1),
      fill(all(stems, (p) => all(rays, (a) => { const [x, y] = tip(p, a); return dot(x, y, s === 2 ? 1.1 : 1.6); })), c.main),
      fill(all(stems, (p) => leaf(p.x, p.y + 1.5, UP - 1.2, r * 0.6, 1.5) + leaf(p.x, p.y + 1.5, UP + 1.2, r * 0.6, 1.5) + dot(p.x, p.y, 1.8)), c.light, 0.8),
    ];
  },

  // Morning glory up a wooden frame.
  trellis(c, s, g, random) {
    const h = grown(s, g) * 0.92;
    const w = h * 0.25;
    const at = (t, side) => [side * w * (1 - t * 0.8), -h * t];
    const rungs = [0.2, 0.42, 0.62, 0.8].slice(0, s);
    const steps = [5, 7, 11][s - 2];
    const vine = Array.from({ length: steps }, (_, i) => at(0.04 + (i / (steps - 1)) * 0.9, i === steps - 1 ? 0 : i % 2 ? 0.8 : -0.8));
    const spots = vine.slice(1).map(([x, y], i) => ({ x: x * 1.3, y: y + (random() - 0.5) * 3, side: x > 0 ? 1 : -1, i }));
    const blooms = spots.filter(({ i }) => (s === 2 ? i === 3 : s === 3 ? i % 3 !== 1 : i % 4 !== 1));
    const r = s === 2 ? 5 : 6.2 + g * 0.8;
    const turn = (side, a) => (side > 0 ? a : Math.PI - a);
    return [
      line(`M${n1(-w)} 1L${n1(-w * 0.12)} ${n1(-h)}M${n1(w)} 1L${n1(w * 0.12)} ${n1(-h)}${all(rungs, (t) => { const [x, y] = at(t, 1); return `M${n1(-x - 2)} ${n1(y)}H${n1(x + 2)}`; })}`, c.wash('#8B6F86'), 2),
      line(vine.map(([x, y], i) => (i ? `Q${n1(x * 1.3)} ${n1((y + vine[i - 1][1]) / 2 + h * 0.02)} ${n1(x)} ${n1(y)}` : `M${n1(x)} 1V${n1(y)}`)).join(''), c.leafDark, 1.8),
      fill(all(spots, ({ x, y, side, i }) => leaf(x * 0.55, y + 2, turn(side, i % 2 ? 0.4 : -0.45), 10.5, 5, 0.4)), c.leafDark),
      fill(all(spots, ({ x, y, side, i }) => leaf(x * 0.5, y + 5, turn(side, 0.75), 8, 3.8, 0.4) + leaf(x * 0.2, y + 1, turn(-side, i % 2 ? -0.3 : 0.3), 8.5, 4, 0.4)), c.leaf),
      fill(all(blooms, ({ x, y }) => bloom(x, y, r, 5, UP, 0.82)), c.main),
      fill(all(blooms, ({ x, y }) => bloom(x, y, r * 0.78, 5, UP - 0.63, 0.24)), c.light, 0.85),
      fill(all(blooms, ({ x, y }) => dot(x, y, r * 0.2)), c.centre),
    ];
  },

  // A round bush of round flowers.
  hydrangea(c, s, g, random) {
    const k = [0.6, 0.76, 0.94][s - 2] + g * 0.12;
    const balls = (s === 2 ? [[-9, -20, 9], [10, -26, 10.5]] : s === 3 ? [[-19, -21, 10], [18, -24, 10.5], [-1, -36, 12.5], [2, -15, 9]] : [[-24, -21, 10.5], [24, -23, 11], [-13, -41, 12.5], [14, -43, 12], [0, -26, 12.5]]).map(([x, y, r]) => [x * k, y * k, r * k * (0.95 + random() * 0.1)]);
    const under = [-1.35, -0.95, -0.5, 0.5, 0.95, 1.35];
    const spots = (r) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * 2.4) * Math.sqrt((i + 0.3) / 6) * r * 0.8, Math.sin(i * 2.4) * Math.sqrt((i + 0.3) / 6) * r * 0.74]);
    const petals = mix(mix(c.main, c.wash('#B98CFF'), 0.4), c.light, 0.7);
    return [
      line(all(balls, ([x, y]) => stem({ x, y })), c.leafDark, 2.2),
      fill(all(under, (a) => leaf(0, 0, UP + a, 27 * k, 7 * k, 0.55)), c.leafDark),
      fill(all(under.slice(0, 5), (a) => leaf(0, -1, UP + a + 0.18, 24 * k, 5 * k, 0.55)), c.leaf),
      fill(all(balls, ([x, y, r]) => cloud(x, y + r * 0.1, r * 1.02, r * 0.94, 9, random)), c.dark),
      fill(all(balls, ([x, y, r], ) => cloud(x - r * 0.04, y - r * 0.06, r * 0.86, r * 0.76, 8, random)), c.main),
      fill(all(balls, ([x, y, r]) => all(spots(r), ([dx, dy]) => bloom(x + dx, y + dy, 3.2 * k + 0.4, 4, dx, 0.3))), petals),
    ];
  },

  // A moon of leaves with white flowers.
  moongate(c, s, g, random) {
    const h = grown(s, g) * 0.94;
    const r = h * 0.37;
    const y = -h + r;
    const at = (a, k = 1) => [Math.cos(a) * r * k, y + Math.sin(a) * r * k];
    const [from, to] = [0.95, 5.2];
    const count = [5, 8, 12][s - 2];
    const along = Array.from({ length: count }, (_, i) => from + 0.1 + (i / (count - 1)) * (to - from - 0.2));
    const blooms = (s === 2 ? [3.6] : s === 3 ? [2.1, 3.4, 4.6] : [1.55, 2.45, 3.3, 4.1, 4.95]).map((a) => at(a + (random() - 0.5) * 0.2));
    const f = [5.6, 6.6, 7.6 + g][s - 2];
    return [
        line(`M0 1Q${n1(-2)} ${n1((y + r) * 0.5)} ${at(1.4).map(n1).join(' ')}M${at(from).map(n1).join(' ')}A${n1(r)} ${n1(r)} 0 1 1 ${at(to).map(n1).join(' ')}`, c.wash('#7A6590'), s === 2 ? 2.4 : 3.2),
      fill(all(along, (a) => { const [x, yy] = at(a); return leaf(x, yy, a + 0.7, 8 + s, 3.4, 0.5); }), c.leafDark),
      fill(all(along, (a) => { const [x, yy] = at(a + 0.12); return leaf(x, yy, a + 1.25, 7 + s, 3, 0.5) + leaf(x, yy, a + Math.PI - 0.5, 5 + s, 2.6, 0.5); }), c.leaf),
      fill(all(blooms, ([x, yy]) => dot(x, yy, f * 1.35)), c.white, 0.12),
      fill(all(blooms, ([x, yy], ) => bloom(x, yy, f, 5, x, 0.66)), mix(c.white, c.main, 0.12)),
      fill(all(blooms, ([x, yy]) => bloom(x, yy, f * 0.72, 5, x + 0.63, 0.16)), c.main, 0.75),
      fill(all(blooms, ([x, yy]) => dot(x, yy, 1.2)), c.centre),
    ];
  },

  // Lights hanging from arched boughs.
  lantern(c, s, g, random) {
    const h = grown(s, g) * 0.94;
    const w = h * 0.4;
    const boughs = [[-0.62, 0.72], [0.6, 0.78], [-1, 0.5], [1, 0.54], [0.24, 0.62], [-0.26, 0.5]].slice(0, [2, 4, 6][s - 2]).map(([x, y]) => ({ x: x * w, y: -y * h + (random() - 0.5) * 3 }));
    const k = [0.8, 0.95, 1.12][s - 2] + g * 0.08;
    const shade = ({ x, y }) => `M${n1(x)} ${n1(y)}C${n1(x + 7.4 * k)} ${n1(y + 1)} ${n1(x + 6 * k)} ${n1(y + 9 * k)} ${n1(x)} ${n1(y + 13 * k)}C${n1(x - 6 * k)} ${n1(y + 9 * k)} ${n1(x - 7.4 * k)} ${n1(y + 1)} ${n1(x)} ${n1(y)}Z`;
    return [
      line(`M0 1C-3 ${n1(-h * 0.4)} 2 ${n1(-h * 0.7)} 0 ${n1(-h * 0.9)}${all(boughs, ({ x, y }) => `M${n1(x * 0.02)} ${n1(Math.min(-h * 0.5, y + h * 0.06))}C${n1(x * 0.25)} ${n1(y - h * 0.26)} ${n1(x * 0.9)} ${n1(y - h * 0.3)} ${n1(x)} ${n1(y)}`)}`, c.wash('#5E8A6E'), s === 4 ? 2.6 : 2.1),
      fill(all(boughs, ({ x, y }) => leaf(x * 0.5, y - h * 0.2, UP + (x > 0 ? 0.6 : -0.6), 11 * k, 4.6 * k, 0.5) + leaf(x * 0.84, y - h * 0.15, x > 0 ? 0.25 : Math.PI - 0.25, 9 * k, 3.6 * k, 0.5)) + leaf(0, -h * 0.86, UP - 0.5, 10 * k, 4 * k) + leaf(0, -h * 0.86, UP + 0.4, 11 * k, 4 * k), c.leaf),
      fill(all(boughs, ({ x, y }) => dot(x, y + 6 * k, 11.5 * k)), c.centre, 0.05),
      fill(all(boughs, ({ x, y }) => dot(x, y + 6 * k, 8.6 * k)), c.centre, 0.12),
      fill(all(boughs, shade), c.main),
      fill(all(boughs, ({ x, y }) => oval(x, y + 5.6 * k, 2.6 * k, 4 * k)), c.wash('#FFE9A8'), 0.92),
      line(all(boughs, ({ x, y }) => `M${n1(x)} ${n1(y)}q${n1(-5.4 * k)} ${n1(4 * k)} 0 ${n1(12.6 * k)}M${n1(x)} ${n1(y)}q${n1(5.4 * k)} ${n1(4 * k)} 0 ${n1(12.6 * k)}`), c.dark, 0.9),
    ];
  },

  // Bare branches with cups of flowers standing on them.
  magnolia(c, s, g, random) {
    const h = grown(s, g) * 0.9;
    const w = h * 0.42;
    const tips = [[-0.5, 0.86], [0.42, 0.96], [-0.96, 0.6], [0.94, 0.66], [0, 0.72], [-0.62, 0.44], [0.6, 0.42]].slice(0, [3, 5, 7][s - 2]).map(([x, y]) => ({ x: x * w + (random() - 0.5) * 3, y: -y * h }));
    const r = [7.5, 9, 10.5][s - 2] + g;
    const cup = (at, wide) => all(tips, ({ x, y }) => all(at, (a) => petal(x, y + r * 0.35, UP + a + x * 0.006, r * 1.12, r * wide)));
    const small = s === 4 ? tips.map(({ x, y }) => ({ x: x * 0.62, y: y * 0.8 })) : [];
    return [
      fill(trunk(s === 4 ? 6 : 3.6, h * 0.34), c.bark),
      line(all(tips, ({ x, y }) => `M0 ${n1(Math.max(y * 0.5, -h * 0.32))}Q${n1(x * 0.75)} ${n1(y * 0.56)} ${n1(x)} ${n1(y)}`), c.bark, s === 4 ? 2.6 : 2),
      fill(all(small, ({ x, y }) => petal(x, y + 2, UP + x * 0.02, 7.5, 2.8)), c.main),
      fill(cup([-0.72, 0.72], 0.3), c.dark),
      fill(cup([-0.4, 0.4], 0.32), c.main),
      fill(cup([0], 0.3), mix(c.main, c.light, 0.7)),
      fill(all(tips, ({ x, y }) => oval(x - r * 0.1, y - r * 0.26, r * 0.07, r * 0.24)), c.white, 0.7),
      ...(s === 4 ? [flat(oval(-13, 1.6, 2.6, 1) + oval(11, 2.2, 2.4, 0.9) + oval(18, 0.8, 2, 0.8), c.main, 0.7)] : []),
    ];
  },

  cactus(c, s, g, random) {
    const h = grown(s, g) * 0.86;
    const w = [13, 13.5, 16][s - 2];
    const arms = (s === 2 ? [] : s === 3 ? [[1, 0.34, 0.66]] : [[-1, 0.3, 0.7], [1, 0.42, 0.84]]).map(([side, y, top]) => [side * (w * 0.5 + 9), -y * h, -top * h + (random() - 0.5) * 5]);
    const [dark, main, light] = c.tones('#3FA274');
    const limb = (dx) => `M${n1(dx * 0.5)} ${n1(-w * 0.3)}V${n1(-h + w * 0.5)}`;
    const elbow = (dx) => all(arms, ([x, y, top]) => `M0 ${n1(y)}H${n1(x * 0.6 + dx * 0.3)}Q${n1(x + dx * 0.4)} ${n1(y)} ${n1(x + dx * 0.4)} ${n1(y - 9)}V${n1(top)}`);
    const tips = [[0, -h], ...arms.map(([x, , top]) => [x, top - w * 0.3])];
    const dots = Array.from({ length: s * 2 }, (_, i) => [(i % 2 ? 1 : -1) * w * 0.2, -h * 0.12 - (i / (s * 2)) * h * 0.74]);
    return [
      line(elbow(0), dark, w * 0.66),
      line(limb(0), dark, w),
      line(elbow(-1.6), main, w * 0.42),
      line(limb(-3), main, w * 0.66),
      line(`M${n1(-w * 0.24)} ${n1(-w * 0.5)}V${n1(-h + w * 0.6)}`, light, 1.5),
      fill(all(dots, ([x, y]) => dot(x, y, 0.9)), c.white, 0.8),
      fill(all(s === 2 ? tips.slice(0, 1) : tips, ([x, y], i) => bloom(x, y, i ? 5.6 : 7.4, 6, UP + 0.5, 0.42)), mix(c.main, c.wash('#FF7FA8'), 0.75)),
      fill(all(tips, ([x, y], i) => dot(x, y, i ? 1.5 : 2)), c.centre),
    ];
  },

  aloe(c, s, g, random) {
    const h = grown(s, g);
    const long = h * (s === 4 ? 0.52 : 0.72);
    const fat = [4.6, 5.8, 7.4][s - 2];
    const [dark, main, light] = c.tones('#4FA795');
    const ring = (angles, l, w) => all(angles, (a) => leaf(a * 3, 1, UP + a, long * l * (1 - Math.abs(a) * 0.12), fat * w, 0.3));
    const back = [-1.3, -0.85, -0.3, 0.3, 0.85, 1.3];
    const spikes = (s === 2 ? [] : s === 3 ? [[4, 0.94]] : [[-8, 0.86], [9, 1]]).map(([x, y]) => ({ x: x + random() * 2, y: -y * h }));
    const tubes = ({ x, y }, r) => all([0, 1, 2, 3, 4], (i) => leaf(x, y + i * h * 0.045, Math.PI / 2 - 1.05 + i * 0.05, r + i * 0.8, 1.7) + leaf(x, y + i * h * 0.045, Math.PI / 2 + 1.05 - i * 0.05, r + i * 0.8, 1.7));
    return [
      line(all(spikes, (p) => stem(p, 0.6)), c.leaf, 2),
      fill(ring(back, 1, 1), dark),
      fill(ring([-1.05, -0.56, 0, 0.56, 1.05], 0.94, 0.9), main),
      fill(ring([-0.98, -0.5, 0.06, 0.62, 1.12], 0.7, 0.24), light, 0.75),
      ...(spikes.length ? [fill(all(spikes, (p) => tubes(p, 6)), mix(c.main, c.wash('#FF8A4C'), 0.72)), fill(all(spikes, (p) => leaf(p.x, p.y + 3, UP, 8, 2.4)), c.centre)] : []),
    ];
  },

  // Balls of leaves, one over the other, in a pot.
  topiary(c, s, g, random) {
    const h = grown(s, g) * 0.97;
    const pot = [9, 10.5, 13][s - 2];
    const balls = (s === 2 ? [[0.72, 0.29]] : s === 3 ? [[0.46, 0.25], [0.84, 0.17]] : [[0.37, 0.21], [0.66, 0.155], [0.89, 0.11]]).map(([y, r]) => [-y * h, r * h]);
    const [dark, main, light] = c.tones(mix('#2F9A68', '#2BD9A6', 0.25));
    const dots = balls.flatMap(([y, r]) => Array.from({ length: Math.round(r / 3) }, (_, i) => [Math.cos(i * 2.4 + y) * r * (0.35 + 0.1 * i), y + Math.sin(i * 2.4 + y) * r * (0.35 + 0.1 * i)]));
    return [
      line(`M0 ${n1(-pot * 0.8)}V${n1(-h * 0.85)}`, c.bark, 2.8),
      fill(`M${n1(-pot)} ${n1(-pot * 0.95)}H${n1(pot)}L${n1(pot * 0.72)} 1.5H${n1(-pot * 0.72)}Z`, c.wash('#C0705A')),
      fill(`M${n1(-pot * 1.14)} ${n1(-pot * 1.2)}H${n1(pot * 1.14)}V${n1(-pot * 0.84)}H${n1(-pot * 1.14)}Z`, c.wash('#DE8C6E')),
      fill(all(balls, ([y, r]) => cloud(0, y, r * 1.03, r, 13, random)), dark),
      fill(all(balls, ([y, r]) => cloud(-r * 0.06, y - r * 0.08, r * 0.86, r * 0.82, 11, random)), main),
      fill(all(balls, ([y, r]) => oval(-r * 0.3, y - r * 0.42, r * 0.36, r * 0.22)), light, 0.55),
      ...(s > 2 ? [fill(all(dots, ([x, y]) => bloom(x, y, 2.7, 5, x, 0.45)), c.white, 0.95)] : []),
    ];
  },

  bamboo(c, s, g, random) {
    const h = grown(s, g);
    const canes = [[0.02, 1], [-0.32, 0.84], [0.36, 0.76], [-0.68, 0.62], [0.7, 0.56]].slice(0, [3, 4, 5][s - 2]).map(([x, y]) => ({ x: x * (s === 4 ? 25 : 17), y: -y * h * 0.93, tilt: x * 5 + (random() - 0.5) * 2 }));
    const [dark, main, light] = c.tones(mix('#7DB956', '#2BD9A6', 0.2));
    const w = [3.4, 4.2, 5.2][s - 2];
    const node = (p, t) => [p.x + p.tilt * t, p.y * t];
    const nodes = (p) => Array.from({ length: Math.max(2, Math.round(-p.y / 14)) }, (_, i) => node(p, (i + 1) / (Math.max(2, Math.round(-p.y / 14)) + 1)));
    const tuft = (x, y, side, k) => all([-0.5, 0.15, 0.75], (a) => leaf(x, y, (side > 0 ? 0 : Math.PI) + side * a - side * 0.1, (a > 0.1 && a < 0.2 ? 15 : 12) * k, 2.7 * k, 0.4));
    const k = [0.72, 0.86, 1][s - 2];
    return [
      line(all(canes, (p) => `M${n1(p.x)} 1L${node(p, 1).map(n1).join(' ')}`), main, w),
      line(all(canes, (p) => `M${n1(p.x + w * 0.27)} 1L${n1(p.x + p.tilt + w * 0.27)} ${n1(p.y)}`), dark, w * 0.34),
      line(all(canes, (p) => all(nodes(p), ([x, y]) => `M${n1(x - w * 0.55)} ${n1(y)}h${n1(w * 1.1)}`)), light, 1.5),
      fill(all(canes, (p, ) => tuft(...node(p, 1), p.x < 0 ? -1 : 1, k) + tuft(...node(p, 0.98), p.x < 0 ? 1 : -1, k * 0.8)), mix(dark, main, 0.45)),
      fill(all(canes, (p) => { const [x, y] = node(p, 0.66); return tuft(x, y, p.x < 0 ? -1 : 1, k * 0.85); }), main),
      fill(all(canes, (p) => { const [x, y] = node(p, 1); return leaf(x, y, UP - 0.3, 11 * k, 2.4 * k, 0.4) + leaf(x, y, UP + 0.5, 9 * k, 2.2 * k, 0.4); }), light, 0.9),
    ];
  },

  fir(c, s, g, random) {
    const h = grown(s, g) * 1.01;
    const tiers = s + 1;
    const [dark, main, light] = c.tones(mix('#2C8A78', '#2BD9A6', 0.15));
    // Each tier: its top, its foot and half its width. The feet are scalloped.
    const at = Array.from({ length: tiers }, (_, i) => {
      const t = i / tiers;
      return { top: -h * (0.44 + 0.56 * ((i + 1) / tiers)), foot: -h * (0.13 + 0.64 * t), w: h * 0.34 * (1 - t * 0.68) * (0.96 + random() * 0.08) };
    });
    const tier = ({ top, foot, w }, k, dy) => {
      const n = 4;
      let d = `M0 ${n1(top)}Q${n1(-w * 0.35 * k)} ${n1((top + foot) / 2 + 2)} ${n1(-w * k)} ${n1(foot + dy)}`;
      for (let i = 1; i <= n; i += 1) d += `Q${n1((-w + (w * 2 * (i - 0.5)) / n) * k)} ${n1(foot + dy + w * 0.34)} ${n1((-w + (w * 2 * i) / n) * k)} ${n1(foot + dy + (i === n ? 0 : w * 0.12))}`;
      return `${d}Q${n1(w * 0.35 * k)} ${n1((top + foot) / 2 + 2)} 0 ${n1(top)}Z`;
    };
    const cones = at.flatMap(({ foot, w }, i) => [[(i % 2 ? 0.5 : -0.42) * w, foot + 1]]).slice(0, s === 2 ? 0 : tiers - 1);
    return [
      fill(trunk(s === 4 ? 6 : 4, h * 0.3), c.bark),
      ...at.flatMap((t, i) => [fill(tier(t, 1, 0), i % 2 ? mix(dark, main, 0.25) : dark), fill(tier(t, 0.86, -2.4), mix(main, light, i * 0.08))]),
      fill(all(at, ({ top, foot, w }) => `M${n1(-w * 0.84)} ${n1(foot - 2.6)}Q${n1(-w * 0.4)} ${n1(foot * 0.6 + top * 0.4)} ${n1(-w * 0.2)} ${n1(foot * 0.45 + top * 0.55)}Q${n1(-w * 0.22)} ${n1(foot * 0.75 + top * 0.25)} ${n1(-w * 0.42)} ${n1(foot * 0.8 + top * 0.2)}Q${n1(-w * 0.44)} ${n1(foot - 2)} ${n1(-w * 0.84)} ${n1(foot - 2.6)}Z`), c.white, 0.85),
      ...(cones.length ? [fill(all(cones, ([x, y]) => oval(x, y + 2, 1.9, 3.2)), c.centre)] : []),
    ];
  },

  // Poppies, then a round tree in blossom.
  blossom: {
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
  cloud: {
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
  wisteria: {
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
  flame: {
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

const FROM = [0, 0, 19, 47, 78];
const TO = [1, 19, 47, 78, 100];
/** The small ones are drawn a little bigger than life, so a new garden isn't an empty one. */
const BOOST = [1.4, 1.25, 1.2, 1.1, 1];
export const plantScale = (stage) => BOOST[stage];

/** How tall each size is, for the light over it, the room a tap has and the row it stands in. */
const TALL = [14, 26, 42, 60, 96];
/** The ones that spread instead of growing up: they stand in front. */
const LOW = { pumpkin: 0.6, hydrangea: 0.68, lotus: 0.72, aloe: 0.98 };
export const plantHeight = (stage, kind) => TALL[stage] * BOOST[stage] * (stage > 1 ? LOW[kind] || 1 : 1);

/**
 * The shapes of a plant, back to front: [{ d, fill, o } or { d, stroke, w }], with `still` on the ones that lie on the
 * ground and never lean. `strength` 0 to 100, `pale` 0 to 1 for one left alone, `far` 0 to 1 for the hills at the
 * back, where it takes a little of `haze`, the colour of the air.
 */
export function plantShapes({ species, color, stage, strength, id, pale = 0, far = 0, haze = '#27316B' }) {
  const c = palette(color, pale, far, haze);
  const g = Math.max(0, Math.min(1, (strength - FROM[stage]) / (TO[stage] - FROM[stage])));
  const random = randomOf(id);
  if (stage <= 0) return seed(c);
  if (stage === 1) return SPROUTS[FIRST[species] || 0](c, 9 + g * 9, 0.75 + g * 0.35, g);
  const kind = SPECIES[species] || SPECIES.flame;
  const shapes = typeof kind === 'function' ? kind(c, stage, g, random) : [kind.plant, kind.flower, kind.tree][stage - 2](c, g, random);
  return shapes.filter((s) => s.d);
}

/** What each one is called. */
export const NAMES = {
  blossom: 'Cherry tree',
  oak: 'Oak',
  sunflower: 'Sunflowers',
  palm: 'Palm',
  pumpkin: 'Pumpkins',
  mushroom: 'Mushrooms',
  pond: 'Reeds',
  cloud: 'Cloud pine',
  hydrangea: 'Hydrangea',
  papyrus: 'Papyrus',
  trellis: 'Morning glory',
  wisteria: 'Wisteria',
  magnolia: 'Magnolia',
  lantern: 'Lantern tree',
  lotus: 'Lotus',
  moongate: 'Moonflower',
  flame: 'Cypress',
  bamboo: 'Bamboo',
  topiary: 'Boxwood',
  fir: 'Fir',
  cactus: 'Cactus',
  aloe: 'Aloe',
};
export const ALL_KINDS = Object.keys(NAMES);
