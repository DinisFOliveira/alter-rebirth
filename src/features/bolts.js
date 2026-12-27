/** Where the lightning of a shadow strikes: every time somewhere else, around the figure or around a ring. */

export const KINDS = 6; // the shapes there are, a row each in the sheet
export const MOST = 7; // on a perfect day

/** How many can strike at once, with this much of the day done (0 to 1). */
export const boltsFor = (power, full) => (full ? MOST : power > 0 ? 1 + Math.round(power * 4) : 0);

/**
 * The next strike: `at` is its middle and `size` its width, as parts of the figure's square (or of the ring, with `round`),
 * `wait` the ms before it. `last` is where the one before it was (0 to 1, from one side over the head to the other): this
 * one is never next to it. The feet are left alone, and so is what is over
 * the head: there is writing there.
 */
export function strike(last, { round = false, full = false } = {}, random = Math.random) {
  const between = (a, b) => a + (b - a) * random();
  const side = (last + between(0.27, 0.73)) % 1;
  const angle = ((140 + 260 * side) * Math.PI) / 180;
  const far = round ? between(0.51, 0.62) : between(0.36, 0.56);
  const big = random() < 0.25; // now and then a long one
  const size = big ? between(0.36, 0.46) : between(0.17, 0.31);
  const y = 0.5 + Math.sin(angle) * far;
  return {
    side,
    at: [0.5 + Math.cos(angle) * far, round ? y : Math.max(y, size * 0.42)],
    size,
    kind: Math.floor(random() * KINDS) % KINDS,
    turn: Math.round(between(0, 360)),
    flip: random() < 0.5 ? -1 : 1,
    wait: Math.round(between(120, full ? 1300 : 2600)),
    ms: Math.round(between(380, 640)),
  };
}

/** The same ones every time, for a figure that stays still. `n`: how many. */
export function stillStrikes(n, round) {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(strike(out[i - 1]?.side ?? 0.62, { round }, random));
  return out;
}
