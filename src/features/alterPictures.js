/**
 * The themed alters are pictures, each cut into pieces: `base` (no eyes), `eyes` (with where they go, on a sheet of
 * 1024), `glow` (its light, blurred, that pulses over it), `near` (head and shoulders, for small places) and `dark`
 * (the black shape while it is locked). The Mythic ones that don't exist yet are the themed ones.
 */
const THEMED = [
  {
    base: require('../../assets/alters/themed/1.webp'),
    glow: require('../../assets/alters/themed/1-glow.webp'),
    near: require('../../assets/alters/themed/1-near.webp'),
    dark: require('../../assets/alters/themed/1-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/2.webp'),
    eyes: require('../../assets/alters/themed/2-eyes.webp'),
    box: [408, 404, 209, 70],
    pupils: [[477, 434], [563, 440]],
    glow: require('../../assets/alters/themed/2-glow.webp'),
    near: require('../../assets/alters/themed/2-near.webp'),
    dark: require('../../assets/alters/themed/2-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/3.webp'),
    eyes: require('../../assets/alters/themed/3-eyes.webp'),
    box: [425, 400, 175, 65],
    pupils: [[473, 427], [559, 433]],
    glow: require('../../assets/alters/themed/3-glow.webp'),
    near: require('../../assets/alters/themed/3-near.webp'),
    dark: require('../../assets/alters/themed/3-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/4.webp'),
    eyes: require('../../assets/alters/themed/4-eyes.webp'),
    box: [421, 404, 183, 66],
    pupils: [[462, 444], [564, 441]],
    glow: require('../../assets/alters/themed/4-glow.webp'),
    near: require('../../assets/alters/themed/4-near.webp'),
    dark: require('../../assets/alters/themed/4-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/5.webp'),
    eyes: require('../../assets/alters/themed/5-eyes.webp'),
    box: [408, 433, 206, 57],
    pupils: [[460, 461], [567, 462]],
    glow: require('../../assets/alters/themed/5-glow.webp'),
    near: require('../../assets/alters/themed/5-near.webp'),
    dark: require('../../assets/alters/themed/5-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/6.webp'),
    eyes: require('../../assets/alters/themed/6-eyes.webp'),
    box: [424, 376, 186, 72],
    pupils: [[471, 400], [557, 399]],
    glow: require('../../assets/alters/themed/6-glow.webp'),
    near: require('../../assets/alters/themed/6-near.webp'),
    dark: require('../../assets/alters/themed/6-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/7.webp'),
    eyes: require('../../assets/alters/themed/7-eyes.webp'),
    box: [437, 376, 151, 53],
    pupils: [[484, 401], [546, 401]],
    glow: require('../../assets/alters/themed/7-glow.webp'),
    near: require('../../assets/alters/themed/7-near.webp'),
    dark: require('../../assets/alters/themed/7-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/8.webp'),
    eyes: require('../../assets/alters/themed/8-eyes.webp'),
    box: [416, 376, 192, 65],
    pupils: [[461, 410], [566, 411]],
    glow: require('../../assets/alters/themed/8-glow.webp'),
    near: require('../../assets/alters/themed/8-near.webp'),
    dark: require('../../assets/alters/themed/8-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/9.webp'),
    eyes: require('../../assets/alters/themed/9-eyes.webp'),
    box: [421, 412, 183, 70],
    pupils: [[459, 447], [565, 447]],
    glow: require('../../assets/alters/themed/9-glow.webp'),
    near: require('../../assets/alters/themed/9-near.webp'),
    dark: require('../../assets/alters/themed/9-dark.webp'),
  },
  {
    base: require('../../assets/alters/themed/10.webp'),
    eyes: require('../../assets/alters/themed/10-eyes.webp'),
    box: [437, 429, 149, 53],
    pupils: [[467, 457], [554, 456]],
    glow: require('../../assets/alters/themed/10-glow.webp'),
    near: require('../../assets/alters/themed/10-near.webp'),
    dark: require('../../assets/alters/themed/10-dark.webp'),
  },
];
const MYTHIC = {
  1: {
    base: require('../../assets/alters/mythic/1.webp'),
    glow: require('../../assets/alters/mythic/1-glow.webp'),
    near: require('../../assets/alters/mythic/1-near.webp'),
    dark: require('../../assets/alters/mythic/1-dark.webp'),
  },
  8: {
    base: require('../../assets/alters/mythic/8.webp'),
    eyes: require('../../assets/alters/mythic/8-eyes.webp'),
    box: [408, 392, 206, 57],
    pupils: [[457, 417], [564, 417]],
    glow: require('../../assets/alters/mythic/8-glow.webp'),
    near: require('../../assets/alters/mythic/8-near.webp'),
    dark: require('../../assets/alters/mythic/8-dark.webp'),
  },
  9: {
    base: require('../../assets/alters/mythic/9.webp'),
    eyes: require('../../assets/alters/mythic/9-eyes.webp'),
    box: [437, 384, 151, 53],
    pupils: [[472, 413], [551, 413]],
    glow: require('../../assets/alters/mythic/9-glow.webp'),
    near: require('../../assets/alters/mythic/9-near.webp'),
    dark: require('../../assets/alters/mythic/9-dark.webp'),
  },
  10: {
    base: require('../../assets/alters/mythic/10.webp'),
    eyes: require('../../assets/alters/mythic/10-eyes.webp'),
    box: [425, 314, 175, 78],
    pupils: [[463, 352], [566, 353]],
    glow: require('../../assets/alters/mythic/10-glow.webp'),
    near: require('../../assets/alters/mythic/10-near.webp'),
    dark: require('../../assets/alters/mythic/10-dark.webp'),
  },
};

/** The picture of a level (`stage` 0 to 9) in a style, or null when that style is drawn by hand. */
export function pictureOf(style, stage) {
  if (style === 'mythic') return MYTHIC[stage + 1] ?? THEMED[stage];
  return style === 'themed' ? THEMED[stage] : null;
}
