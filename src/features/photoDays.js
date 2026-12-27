/** Progress photos (pure logic): a photo is a file whose name says the day and the pose, so nothing about them is in the state. */
import { daysBetween, shiftDay } from './dates';

export const POSES = [
  { key: 'front', label: 'Front' },
  { key: 'side', label: 'Side' },
  { key: 'back', label: 'Back' },
  { key: 'face', label: 'Face' },
];
/** Against last week you only see the light. */
const APART = 56;
const WEIGHED = 4; // days a weight still says something about a photo

const NAME = /^(\d{4}-\d\d-\d\d)-(front|side|back|face)(?:-\d+)?\.(?:jpe?g|png)$/;

/** `at` makes each one a name of its own: a photo taken again under the same name would show the old one, kept in memory. */
export const photoName = (day, pose, at) => `${day}-${pose}-${at}.jpg`;

/** The photos behind a list of file names, the oldest first: { name, day, pose }. A day has one of each pose, the last taken. */
export function photosIn(names) {
  const byDay = new Map();
  for (const name of [...names].sort()) {
    const [, day, pose] = NAME.exec(name) || [];
    if (day) byDay.set(`${day}-${pose}`, { name, day, pose });
  }
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** The files a new photo of that day and pose takes the place of. */
export const replaced = (names, day, pose) => names.filter((name) => name.startsWith(`${day}-${pose}`));

/**
 * What to look at for a pose: { after, before, others }. `after` is the last one, `before` the one you picked, or the last from
 * at least eight weeks earlier, or the first there is. Null without a photo, and `before` null with only one.
 */
export function comparePose(photos, pose, picked = null) {
  const mine = photos.filter((p) => p.pose === pose);
  const after = mine[mine.length - 1];
  if (!after) return null;
  const others = mine.slice(0, -1);
  const far = shiftDay(after.day, -APART);
  const before = others.find((p) => p.name === picked) ?? others.findLast((p) => p.day <= far) ?? others[0] ?? null;
  return { after, before, others };
}

/** The pose to take next on a day: the first of the ones you take that has none yet, or null when they are all there. */
export function nextPose(photos, today) {
  const used = POSES.map((p) => p.key).filter((key) => photos.some((p) => p.pose === key && p.day < today));
  const todays = photos.filter((p) => p.day === today).map((p) => p.pose);
  return (used.length ? used : ['front', 'side', 'back']).find((key) => !todays.includes(key)) ?? null;
}

/** The weight closest to a day, or null when you didn't weigh yourself around it. */
export function weightAround(weights, day) {
  for (let i = 0; i <= WEIGHED; i += 1) {
    for (const d of i ? [shiftDay(day, -i), shiftDay(day, i)] : [day]) if (weights?.[d] != null) return weights[d];
  }
  return null;
}

/** "8 weeks" between two days, in the largest unit that says enough. */
export function apart(from, to) {
  const days = daysBetween(from, to);
  const [n, unit] = days < 14 ? [days, 'day'] : days < 98 ? [Math.round(days / 7), 'week'] : days < 700 ? [Math.round(days / 30.4), 'month'] : [Math.round(days / 365), 'year'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}
