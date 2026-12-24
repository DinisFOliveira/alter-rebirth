/**
 * The body of the muscle map (pure): plates drawn as points, front and back, and which muscle a tap is on.
 * Only one half is written down, as [distance from the middle, y] in a 180 x 340 drawing; the other mirrors it.
 */
export const BODY_W = 164;
export const BODY_H = 340;
const MID = BODY_W / 2;

// The body under the plates: torso with the neck, arm, leg.
const SHAPE = [
  [[0, 38], [9, 38, 2], [9, 54, 6], [30, 62, 10], [47, 63], [58, 77], [58, 100, 4], [42, 102, 4], [40, 118], [30, 142], [31, 160], [38, 182, 4], [20, 200, 4], [0, 197, 2]],
  [[40, 78, 4], [55, 78], [60, 104], [66, 128], [72, 150], [73, 186, 4], [77, 203], [71, 216], [62, 212], [60, 188, 4], [52, 162], [45, 130]],
  [[1.5, 186, 2], [36, 174, 6], [44, 206], [40, 238], [31, 258], [37, 282], [28, 308], [26, 320, 4], [32, 335, 4], [8, 335, 4], [11, 312, 6], [6, 284], [10, 256], [3, 226]],
];

/** What isn't a muscle but gives the body its shape: hands, feet, neck, hips, knees. */
const HAND = [[63.5, 189], [71, 189], [74, 203], [69.5, 212], [64, 208]];
const FOOT = [[14, 320], [24, 320], [29, 332], [11, 332]];
const JOINTS = {
  front: [
    [[9, 57], [27, 65], [23, 69], [5, 71], [5, 60]],
    [[17, 173], [31, 170], [34, 177], [15, 190], [5, 190], [11, 182]],
    [[3.5, 195], [12, 193], [10, 206], [5.5, 218]],
    [[14, 257], [26, 256], [27, 265], [20, 272], [13, 265]],
    HAND,
    FOOT,
  ],
  back: [HAND, FOOT],
};

const FOREARM = [[51, 143], [61, 141], [68, 154], [71, 171], [70.5, 184], [62, 185], [56, 168], [51, 154]];
const PLATES = {
  front: {
    chest: [[[2, 76], [19, 72], [35, 76], [39, 88], [35, 101], [21, 109], [8, 106], [2, 98]]],
    shoulders: [[[32, 65], [45, 65], [54, 76], [58, 94], [55, 107], [48, 100], [43, 84], [36, 74]]],
    arms: [[[44, 105], [54, 111], [62, 125], [61, 137], [51, 139], [46, 126]], FOREARM],
    core: [
      [[2, 114], [9, 112], [14, 115], [14, 125], [2, 126]],
      [[2, 129], [14, 128], [14, 139], [2, 140]],
      [[2, 143], [14, 142], [13, 154], [2, 155]],
      [[2, 158], [13, 157], [10, 171], [5, 182], [2, 183]],
      [[17.5, 115], [35, 106], [37, 113], [33, 122], [17.5, 127]],
      [[17.5, 131], [32, 125], [29, 139], [17.5, 144]],
      [[17, 148], [28, 143], [30, 158], [29, 167], [16, 161]],
    ],
    quads: [
      [[34, 182], [41, 206], [38, 230], [31, 248], [27, 240], [29, 214], [28, 194]],
      [[25, 187], [26, 210], [24, 236], [20, 247], [15, 238], [12.5, 214], [15, 195]],
      [[10, 212], [13, 234], [17, 250], [13, 254], [8.5, 246], [5.5, 228]],
    ],
    calves: [
      [[29, 268], [35, 284], [29, 303], [23, 313], [24.5, 290]],
      [[11, 270], [16, 278], [17, 296], [13, 310], [8.5, 288]],
    ],
  },
  back: {
    back: [
      [[2, 52], [8, 54], [12, 62], [33, 68], [25, 78], [14, 96], [6, 118], [2, 126]],
      [[29, 79], [40, 87], [43, 98], [36, 103], [23, 98], [19, 91]],
      [[17, 99], [25, 105], [40, 107], [39, 119], [32, 139], [23, 152], [12, 144], [10, 122]],
      [[2, 133], [7, 128], [9, 147], [18, 157], [12, 168], [2, 172]],
    ],
    shoulders: [[[38, 65], [47, 66], [55, 78], [58, 94], [55, 106], [48, 98], [42, 84], [32, 75]]],
    arms: [[[44, 104], [51, 107], [54, 132], [49, 136], [44, 119]], [[54.5, 110], [60, 115], [65, 130], [60, 139], [57, 131]], FOREARM],
    core: [[[25, 157], [29, 150], [31, 166], [24, 169], [18, 163]]],
    hams: [
      [[2, 179], [14, 173], [28, 173], [37, 185], [40, 201], [28, 211], [10, 211], [2, 203]],
      [[24, 216], [39, 208], [41, 227], [34, 247], [27, 256], [23, 245]],
      [[5, 215], [20, 216], [20, 240], [17, 256], [11, 251], [5, 230]],
    ],
    calves: [
      [[21, 263], [28, 261], [35, 278], [31, 293], [22, 295]],
      [[11, 263], [18, 263], [19, 295], [12, 295], [7.5, 280]],
      [[13, 299], [28, 298], [24, 315], [13, 315]],
    ],
  },
};

// The same body for the Complex view: some plates are cut in two, the others only change name.
const F = PLATES.front;
const B = PLATES.back;
const FULL = {
  front: {
    upperChest: [[[2, 76], [19, 72], [35, 76], [38, 86], [2, 88]]],
    midChest: [[[2, 91], [38.5, 89], [35, 101], [21, 109], [8, 106], [2, 99]]],
    frontDelts: [[[32, 65], [42, 65], [47, 78], [49, 100], [43, 84], [36, 74]]],
    sideDelts: [[[45, 65], [54, 76], [58, 94], [55, 107], [52, 102], [50, 79]]],
    biceps: [F.arms[0]],
    forearms: [FOREARM],
    abs: F.core.slice(0, 4),
    obliques: F.core.slice(4),
    quads: F.quads,
    calves: F.calves,
  },
  back: {
    traps: [B.back[0]],
    upperBack: [B.back[1]],
    lats: [B.back[2]],
    lowerBack: [B.back[3]],
    rearDelts: [[[38, 65], [44, 65], [49, 79], [51, 101], [48, 98], [42, 84], [32, 75]]],
    sideDelts: [[[47, 66], [55, 78], [58, 94], [55, 106], [53, 102], [52, 79]]],
    triceps: B.arms.slice(0, 2),
    forearms: [FOREARM],
    obliques: B.core,
    glutes: [B.hams[0]],
    hamstrings: B.hams.slice(1),
    calves: B.calves,
  },
};

const n1 = (n) => Math.round(n * 10) / 10;

/** A closed shape through its points, with every corner cut round by its own radius (or `round`). */
function plate(points, round) {
  return (
    points
      .map(([x, y, r = round], i) => {
        const cut = ([ax, ay]) => {
          const d = Math.hypot(ax - x, ay - y);
          const k = Math.min(r, d / 2) / d;
          return `${n1(x + (ax - x) * k)} ${n1(y + (ay - y) * k)}`;
        };
        const before = points[(i + points.length - 1) % points.length];
        const after = points[(i + 1) % points.length];
        return `${i ? 'L' : 'M'}${cut(before)}Q${n1(x)} ${n1(y)} ${cut(after)}`;
      })
      .join('') + 'Z'
  );
}

const right = (points) => points.map(([x, ...rest]) => [MID + x, ...rest]);
/** The other half goes round the same way as the first, so where shapes overlap nothing is cut out. */
const left = (points) => points.map(([x, ...rest]) => [MID - x, ...rest]).reverse();
const both = (points, round) => plate(right(points), round) + plate(left(points), round);
/** Half shapes that touch the middle line: one outline, down one side and up the other. */
const whole = (points, round) => plate([...right(points), ...left(points.filter(([x]) => x))], round);

const SOFT = 99;
const CRISP = 5;

/** The body itself, and what is on it that isn't a muscle. */
export const BODY_PATH = `${whole(SHAPE[0], SOFT)}${both(SHAPE[1], SOFT)}${both(SHAPE[2], SOFT)}M${MID - 16.5} 25a16.5 19.5 0 1 1 33 0a16.5 19.5 0 1 1 -33 0Z`;
const joints = (side) => JOINTS[side].map((points) => both(points, CRISP)).join('');
export const JOINT_PATH = { front: joints('front'), back: joints('back') };
/** The eyes, as [x, y]: they tell the front from the back. */
export const EYES = [
  [MID - 6.5, 26],
  [MID + 6.5, 26],
];

const platesOf = (plates) =>
  Object.entries(plates).flatMap(([muscle, list]) =>
    list.map((points) => {
      const ys = points.map((p) => p[1]);
      return { muscle, points, d: both(points, CRISP), top: Math.min(...ys), bottom: Math.max(...ys) };
    })
  );
/** Every plate of a side, with its mirror image: { muscle, points, d, top, bottom }. */
export const BODY_PLATES = { front: platesOf(F), back: platesOf(B) };
/** The same for PARTS, the Complex view. */
export const PART_PLATES = { front: platesOf(FULL.front), back: platesOf(FULL.back) };

/** How far a point is from a plate: 0 inside it. */
function distance(points, x, y) {
  let inside = false;
  let near = Infinity;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  });
  return inside ? 0 : near;
}

const REACH = 14; // a finger is wider than a calf

/** The muscle under a tap at x, y (in the drawing), or the closest one within reach; null for none. */
export function muscleAt(side, x, y, plates = BODY_PLATES) {
  let best = null;
  for (const p of plates[side]) {
    const d = distance(p.points, Math.abs(x - MID), y);
    if (d <= REACH && (!best || d < best.d)) best = { d, muscle: p.muscle };
  }
  return best?.muscle ?? null;
}
