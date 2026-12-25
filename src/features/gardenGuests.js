/**
 * What comes to live in the garden (pure: no React). Nobody buys it and nothing announces what is next: each one moves in
 * when there have been that many days with at least one habit done, and it stays. Days, not perfect days, so a bad week
 * only means they come later.
 */
import { bloom, dot, fill, flat, leaf, line, mix, n1, oval, UP } from './gardenArt';
import { perObject } from './memo';

/** Each one, after how many days, and what the card says on the day it comes. */
export const GUESTS = [
  { key: 'lamp', days: 7, text: 'Someone left a lamp' },
  { key: 'bird', days: 21, text: 'A bird moved in' },
  { key: 'hedgehog', days: 50, text: 'A hedgehog moved in' },
  { key: 'cat', days: 100, text: 'A cat moved in' },
  { key: 'cabin', days: 200, text: 'There is a light on the hill' },
  { key: 'balloon', days: 365, text: 'A balloon came to see it' },
];

const tended = perObject((completions) => Object.keys(completions).filter((day) => completions[day].length).sort());

/** Who lives there on this day: { here: [keys], came: the one that came today, or null }. */
export function guestsOn(state, today) {
  const days = tended(state.completions || {}).filter((d) => d <= today);
  const here = GUESTS.filter((g) => days.length >= g.days);
  const came = days[days.length - 1] === today ? here.find((g) => g.days === days.length) : null;
  return { here: here.map((g) => g.key), came: came || null };
}

/** The light of a lamp or a window: a few soft rounds, one inside the other. */
const glow = (x, y, r, o) => [fill(dot(x, y, r), '#FFD98A', o * 0.35), fill(dot(x, y, r * 0.62), '#FFD98A', o * 0.6), fill(dot(x, y, r * 0.34), '#FFE9B8', o)];

/** Each drawing stands on (0, 0), like the plants. `day`: 0 at night, 1 in full day. */
const DRAW = {
  lamp: (day) => [
    fill(oval(0, 1, 5, 1.4), '#070A20', 0.35),
    ...glow(8, -31, 17, 0.42 * (1 - day)),
    line('M0 1V-40M0 -38Q8 -42 8 -36', '#4A4F7E', 2.2),
    line('M-0.6 0V-37', '#7C83B8', 0.7),
    fill('M4.4 -28.4L5.2 -35H10.8L11.6 -28.4Z', day > 0.6 ? '#D9DEEE' : '#FFE3A0'),
    fill('M3.8 -34.6Q8 -39 12.2 -34.6ZM3.8 -28.8H12.2V-27H3.8Z', '#3C4170'),
  ],
  // A small bird by day, an owl by night: on the lamp.
  bird: (day) =>
    day > 0.3
      ? [
          fill(leaf(-2.6, -44.6, Math.PI - 0.35, 8, 1.7, 0.7), '#3E66B0'),
          fill(oval(-0.4, -45.2, 4.4, 3.6) + dot(3, -48.2, 2.9), '#6FA8F0'),
          fill(oval(0.8, -44.2, 2.8, 2.2), '#FFD9B8'),
          fill(leaf(1.4, -46.4, Math.PI - 0.5, 6.4, 2, 0.5), '#3E66B0'),
          fill('M5.4 -48.8L8.6 -47.7L5.4 -47Z', '#FFB347'),
          fill(dot(3.8, -48.8, 0.65), '#101430'),
        ]
      : [
          fill('M-5 -49Q-5.6 -55 -4.4 -57L-2 -55.4H2L4.4 -57Q5.6 -55 5 -49Q5 -41 0 -40.6Q-5 -41 -5 -49Z', '#8A7391'),
          fill(oval(0, -45.4, 3, 3.8), '#CDB8C8'),
          fill(leaf(-4.6, -49.6, Math.PI / 2 + 0.05, 8, 1.7, 0.4) + leaf(4.6, -49.6, Math.PI / 2 - 0.05, 8, 1.7, 0.4), '#6A5674'),
          fill(dot(-2.1, -52, 2.1) + dot(2.1, -52, 2.1), '#FFE9A8'),
          fill(dot(-2, -52, 1) + dot(2, -52, 1), '#1A1430'),
          fill('M-0.9 -50.6H0.9L0 -48.8Z', '#FFB347'),
        ],
  hedgehog: () => [
    fill(oval(0, 1, 10, 1.6), '#070A20', 0.35),
    fill([-2.9, -2.6, -2.3, -2, -1.7, -1.4, -1.1, -0.8].map((a) => leaf(-1.6 + Math.cos(a) * 4, -3 + Math.sin(a) * 3.4, a, 6, 1.7, 0.3)).join(''), '#5A4660'),
    fill('M-9 0.6Q-9.6 -8 -1.6 -8.6Q5 -8.6 6.4 0.6Z', '#7A6076'),
    fill('M2.4 0.8Q2 -5.4 6 -5.2Q8.6 -4.8 11.6 -1.4Q10.6 0.8 7 0.8Z', '#E9C9AC'),
    fill(dot(11.4, -1.5, 1.1) + dot(7, -2.9, 0.75), '#1A1430'),
    fill(dot(4.2, -4.9, 1.5), '#D3A98F'),
    line([-6.4, -3.6, -0.8].map((x) => `M${x} -5.6l-1.4 -2`).join(''), '#A58A9C', 0.9),
  ],
  cat: (day) => [
    fill(oval(0, 1, 8.5, 1.6), '#070A20', 0.35),
    line('M5 -1.4C13 -0.6 13.4 -7 10.2 -9.6', '#33305A', 2.6),
    fill('M-5.8 0.8Q-6.6 -8 -2.6 -11.4H2.8Q7 -7 6.2 0.8Z', '#33305A'),
    fill('M-6 -14.6L-6 -21.6L-2.4 -19H2.2L5.8 -21.6V-14.6Q5.4 -9.8 -0.1 -9.8Q-5.6 -9.8 -6 -14.6Z', '#3C3968'),
    line('M-5.6 -1Q-5.8 -7.4 -2.8 -10.6', '#8C93DA', 0.9),
    fill(oval(-2.5, -15.1, 1.15, day > 0.6 ? 0.8 : 1.5) + oval(2.4, -15.1, 1.15, day > 0.6 ? 0.8 : 1.5), '#FFE08A'),
    fill(oval(-2.5, -15.1, 0.4, day > 0.6 ? 0.7 : 1.1) + oval(2.4, -15.1, 0.4, day > 0.6 ? 0.7 : 1.1), '#15122E'),
    fill('M-0.9 -12.9H0.8L0 -12Z', '#FF9DB0'),
  ],
  cabin: (day) => [
    ...glow(-1.5, -6, 14, 0.4 * (1 - day)),
    fill('M-9 1V-9H9V1Z', '#5A4C74'),
    fill('M-12 -8.6L0 -18.6L12 -8.6Z', '#3A3260'),
    fill('M5.4 -12.4V-19H8.4V-10Z', '#4A3F68'),
    line('M7 -20.6q2.4 -2.4 0 -4.8t0.8 -4.6', day > 0.6 ? '#E4F0F6' : '#8D97CC', 1.3),
    fill('M-4.4 -7.6H-0.2V-3.4H-4.4Z', day > 0.6 ? '#BFD6EE' : '#FFDF94'),
    fill('M2.6 1V-6.4H6.2V1Z', '#3A3260'),
  ],
  balloon: (day) => [
    ...glow(0, -13, 17, 0.3 * (1 - day)),
    fill('M0 -8C-5 -12 -10 -15 -10 -22A10 10 0 0 1 10 -22C10 -15 5 -12 0 -8Z', '#E8697A'),
    fill('M0 -8C-2.6 -12 -4.6 -16 -4.6 -22Q-4.6 -30 0 -32Q4.6 -30 4.6 -22C4.6 -16 2.6 -12 0 -8Z', '#FFD98A'),
    fill(leaf(-6, -17, UP + 0.05, 11, 1.6), '#FFFFFF', 0.35),
    line('M-2 -9.4L-1.8 -4M2 -9.4L1.8 -4', '#C9B7A8', 0.6),
    fill('M-2.6 -4.4H2.6L2 0H-2Z', '#8A5F4C'),
  ],
};

export const guestShapes = (key, day) => DRAW[key](day);

/** The flowers at the foot of a habit done many times, in its own colour: 2 from 100, 3 from 200, 5 from 365. */
export function footFlowers(total, color, random) {
  const n = total >= 365 ? 5 : total >= 200 ? 3 : total >= 100 ? 2 : 0;
  if (!n) return [];
  const first = random() < 0.5 ? 1 : -1;
  const at = Array.from({ length: n }, (_, i) => [(i % 2 ? -first : first) * (14 + Math.floor(i / 2) * 6 + random() * 5), 1 + random() * 5, 0.85 + random() * 0.4]);
  return [
    flat(at.map(([x, y, k]) => `M${n1(x - 0.5)} ${n1(y)}v${n1(-5 * k)}h1v${n1(5 * k)}Z`).join(''), '#4FA682'),
    flat(at.map(([x, y, k]) => bloom(x, y - 5.6 * k, 3 * k, 5, x, 0.4)).join(''), mix(color, '#FFFFFF', 0.62)),
    flat(at.map(([x, y, k]) => dot(x, y - 5.6 * k, 0.9 * k)).join(''), '#FFC845'),
  ];
}
