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

/**
 * What each season does to the garden: `dots` are the small things in the grass, `falls` what comes down (snow only in
 * December), `snow` lies on the hills and `high` is the big sun of the summer. `tint` is [colour by night, by day, how
 * much of it].
 */
const SEASONS = [
  { name: 'winter', dots: [], snow: true, tint: { far: ['#6478BE', '#E3EEF8', 0.6], near: ['#3F5299', '#B9D0E6', 0.5], grass: ['#A9B8EA', '#FFFFFF', 0.75], back: ['#5F74BE', '#D6E6F3', 0.55] } },
  { name: 'spring', dots: ['#FFFFFF', '#FFB3D1', '#FFE27A'], falls: 'petals', tint: { near: ['#1C4A4A', '#3E8A4E', 0.35], far: ['#3A5A80', '#7CC06A', 0.4], grass: ['#7BD08A', '#B9F07A', 0.5] } },
  { name: 'summer', dots: ['#FFD66B', '#FF9E7A'], high: true, tint: { near: ['#25433F', '#5C8A2E', 0.4], far: ['#3F5478', '#B7B34A', 0.45], grass: ['#8FB56A', '#F0E07A', 0.55], lit: ['#A9B0E0', '#FFF3B0', 0.5] } },
  { name: 'autumn', dots: ['#F0905A', '#E8B84A', '#C9573A'], falls: 'leaves', tint: { near: ['#33264A', '#8A4F22', 0.5], far: ['#54406E', '#D08A3E', 0.5], grass: ['#9A6A5A', '#F0B45A', 0.6], back: ['#4E4380', '#C99A7A', 0.35] } },
];
export const seasonAt = (now) => SEASONS[Math.floor(((now.getMonth() + 1) % 12) / 3)];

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
  const season = seasonAt(now);
  const colors = rain ? blend(clear, RAIN, 0.72) : clear;
  const tint = Object.fromEntries(Object.entries(season.tint).map(([k, [night, day, much]]) => [k, mix(colors[k], mix(night, day, colors.day), rain ? much * 0.5 : much)]));
  return {
    ...colors,
    ...tint,
    rain,
    sun: !rain && up > -0.03 && up < 1.03 ? up : null, // from one side (0) to the other (1)
    moon: moonAt(now),
    dots: season.dots,
    season: season.name,
    snow: season.snow ? mix('#A9BAEE', '#FFFFFF', clear.day) : null,
    high: !!season.high,
    falls: rain ? null : season.snow ? (now.getMonth() === 11 ? 'snow' : null) : (season.falls ?? null),
  };
}
