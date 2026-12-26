/** The garden on any day since the first one (pure logic): what GardenYear.js goes through. */
import { daysBetween, shiftDay } from './dates';
import { STAGES } from './habitStats';
import { isPerfectDay } from './program';

const FEW = 3; // points of strength that nobody sees
const kept = new Map(); // the same look is the same object, so a plant that didn't change isn't drawn again

/** What a plant looked like on `day`, in the shape habitStats() gives, or null before its first time. `stats` are today's. */
export function statsOn(stats, day) {
  if (!stats.first || day < stats.first) return null;
  const i = Math.min(stats.series.length - 1, daysBetween(stats.first, day));
  const { value, stage } = stats.series[i];
  let idle = 0;
  while (idle < 80 && i - idle >= 0 && !stats.series[i - idle].did) idle += 1;
  let total = 0;
  for (let k = 0; k <= i; k += 1) total += stats.series[k].did ? 1 : 0;
  const lean = Math.round(Math.max(0, Math.min(1, (idle / (7 / stats.times) - 2) / (stats.times === 1 ? 4 : 10))) * 5) / 5;
  const strength = Math.round(value / FEW) * FEW;
  // Its flowers at the foot come at 100, 200 and 365 times.
  const mark = [365, 200, 100].find((n) => total >= n) ?? 1;
  const key = `${stage} ${strength} ${lean} ${mark}`;
  if (!kept.has(key)) kept.set(key, { stage, strength, lean, total: mark });
  return kept.get(key);
}

/** The first day there was anything in it: the first tick of a habit you still have. */
export const firstDay = (list, today) => list.reduce((a, { stats }) => (stats.first && stats.first < a ? stats.first : a), today);

/**
 * What happened in it: { day: words }. A new plant, one that is fully grown, and every tenth perfect day. The last one of
 * a day wins, and they are in the order of what is worth more.
 */
export function gardenNews(state, list, from, today) {
  const news = {};
  let perfect = 0;
  const perfects = {};
  for (let d = from; d <= today; d = shiftDay(d, 1)) {
    if (isPerfectDay(state, d)) {
      perfect += 1;
      if (perfect === 1) news[d] = '⭐ Your first perfect day';
      else if (perfect % 10 === 0) news[d] = `⭐ ${perfect} perfect days`;
    }
    perfects[d] = perfect;
  }
  const top = STAGES.length - 1;
  for (const { habit, stats } of list) if (stats.first && stats.first > from) news[stats.first] = `🌱 ${habit.name} was planted`;
  for (const { habit, stats } of list) {
    const at = stats.series.find((d) => d.stage === top);
    if (at) news[at.day] = `🌳 ${habit.name} is fully grown`;
  }
  return { news, perfects };
}
