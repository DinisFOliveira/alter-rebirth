/**
 * The hour over the garden (pure: no React). The sky follows the real sun, so the garden isn't the same place in the
 * morning and at night: skyAt(now) gives its colours, where the sun is and tonight's moon.
 */
import { daysBetween, dayKey } from './dates';
import { mix } from './gardenArt';

/**
 * `sky`: from the top to the horizon. `back`: the hills far away; `far` and `near`: the first and the last row of the
 * garden; `lit`: the light on their edge; `grass`; `haze`: what the air does to what is far. `stars`: 0 to 1.
 */
export const NIGHT = { sky: ['#0B1030', '#1A2255', '#3A3F86'], back: '#343F88', far: '#2F3A7E', near: '#151C45', lit: '#8C9BE8', grass: '#58B79B', haze: '#27316B', stars: 1, day: 0 };
const DAWN = { sky: ['#2B3478', '#8A6BB0', '#F6B49A'], back: '#8773B4', far: '#4E5A96', near: '#232C5C', lit: '#FFD0B0', grass: '#7CC79A', haze: '#8A78B4', stars: 0.2, day: 0.4 };
const DAY = { sky: ['#2A66AE', '#5C9FD6', '#B5DCEC'], back: '#7DB4CC', far: '#4C9A8C', near: '#1D4F55', lit: '#D3F5D0', grass: '#A6E08C', haze: '#7FB3CE', stars: 0, day: 1 };
const DUSK = { sky: ['#25235E', '#9C4F86', '#FF9F68'], back: '#7A4A86', far: '#4B4585', near: '#201F4C', lit: '#FFBE8F', grass: '#8FB08A', haze: '#7A4F8C', stars: 0.25, day: 0.4 };
const RAIN = { sky: ['#1B2444', '#34436B', '#61749B'], back: '#4B5C86', far: '#3A5474', near: '#182643', lit: '#A9BEE0', grass: '#6FB79B', haze: '#4B5C86', stars: 0 };

const blend = (a, b, t) =>
  Object.fromEntries(Object.keys(a).map((k) => [k, k === 'sky' ? a.sky.map((c, i) => mix(c, b.sky[i], t)) : typeof a[k] === 'number' ? a[k] + ((b[k] ?? a[k]) - a[k]) * t : mix(a[k], b[k], t)]));

/** When the sun rises and sets, in hours: about right for the middle latitudes, by the clock of the phone. */
export function sunTimes(now) {
  const year = now.getFullYear();
  const day = daysBetween(`${year}-01-01`, dayKey(now));
  const long = 12 + 2.75 * Math.sin(((day - 80) / 365) * 2 * Math.PI);
  const winter = Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset());
  const noon = 12.6 + (winter - now.getTimezoneOffset()) / 60;
  return { rise: noon - long / 2, set: noon + long / 2 };
}

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const MOON = 29.530588 * 24 * 60 * 60 * 1000;
/** Tonight's moon, 0 to 1: new, growing, full at a half, going. */
export const moonAt = (now) => ((((now.getTime() - NEW_MOON) / MOON) % 1) + 1) % 1;

/** The lit part of a moon of radius `r` around (x, y). */
export function moonPath(x, y, r, phase) {
  const turn = Math.cos(phase * 2 * Math.PI);
  const grows = phase < 0.5;
  const half = `M${x} ${y - r}A${r} ${r} 0 0 ${grows ? 1 : 0} ${x} ${y + r}`;
  return `${half}A${(Math.abs(turn) * r + 0.01).toFixed(2)} ${r} 0 0 ${turn > 0 === grows ? 0 : 1} ${x} ${y - r}Z`;
}

const SEASONS = [
  { name: 'winter', dots: '#DCE8FF' },
  { name: 'spring', dots: '#FFFFFF' },
  { name: 'summer', dots: '#FFD66B' },
  { name: 'autumn', dots: '#F0905A' },
];

const STEP = 10 * 60 * 1000;
let kept = { key: '', sky: null }; // the last one made

/**
 * The sky at this moment. It's the same one for ten minutes, so nothing is drawn again before. `rain`: it's raining
 * softly, whatever the hour.
 */
export function skyAt(time, rain = false) {
  const key = `${Math.floor(time.getTime() / STEP)}${rain}`;
  if (kept.key !== key) kept = { key, sky: makeSky(new Date(Math.floor(time.getTime() / STEP) * STEP), rain) };
  return kept.sky;
}

function makeSky(now, rain) {
  const hour = now.getHours() + now.getMinutes() / 60;
  const { rise, set } = sunTimes(now);
  // The moments of a day, and what is between them is a mix of the two.
  const moments = [[0, NIGHT], [rise - 1.1, NIGHT], [rise, DAWN], [rise + 1.4, DAY], [set - 1.5, DAY], [set - 0.1, DUSK], [set + 1.1, NIGHT], [24, NIGHT]];
  const i = moments.findIndex(([at]) => at > hour);
  const [[from, a], [to, b]] = [moments[i - 1], moments[i]];
  const clear = a === b ? a : blend(a, b, (hour - from) / (to - from));
  const up = (hour - rise) / (set - rise);
  return {
    ...(rain ? blend(clear, RAIN, 0.72) : clear),
    rain,
    sun: !rain && up > -0.03 && up < 1.03 ? up : null, // from one side (0) to the other (1)
    moon: moonAt(now),
    dots: SEASONS[Math.floor(((now.getMonth() + 1) % 12) / 3)].dots,
  };
}
