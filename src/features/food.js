/**
 * Quick food logging: protein top-ups and the "eat more" check for the bulk (pure logic).
 */
import { foodTargets } from './nutrition';

/** Simple protein foods, per portion. `label(n)` names n portions. */
export const PROTEIN_FOODS = [
  { key: 'whey', protein: 24, kcal: 120, max: 2, label: (n) => `${n} scoop${n === 1 ? '' : 's'} of whey` },
  { key: 'chicken', protein: 15.5, kcal: 83, max: 5, label: (n) => `${n * 50} g chicken breast` },
  { key: 'skyr', protein: 11, kcal: 63, max: 5, label: (n) => `${n * 100} g skyr` },
  { key: 'tuna', protein: 26, kcal: 120, max: 2, label: (n) => `${n} can${n === 1 ? '' : 's'} of tuna` },
  { key: 'eggs', protein: 6.5, kcal: 75, max: 5, label: (n) => `${n} egg${n === 1 ? '' : 's'}` },
  { key: 'milk', protein: 8.5, kcal: 160, max: 3, label: (n) => `${n * 250} ml whole milk` },
];

/**
 * Up to `count` ways to close the protein gap, closest to it first. Each portion is rounded up so it
 * covers what's left, capped at a sensible amount (then it's a start, not the whole gap).
 */
export function proteinSuggestions(left, count = 3) {
  if (!(left > 0)) return [];
  return PROTEIN_FOODS.map((f) => {
    const n = Math.min(f.max, Math.max(1, Math.ceil(left / f.protein)));
    return { key: f.key, text: f.label(n), protein: Math.round(n * f.protein), kcal: Math.round(n * f.kcal) };
  })
    .sort((a, b) => Math.abs(a.protein - left) - Math.abs(b.protein - left))
    .slice(0, count);
}

/** Calories still to eat before it counts as far behind in the bulk. */
export const FAR_BEHIND_KCAL = 800;

/**
 * In the build phase, how many kcal you're short of today's target once that is FAR_BEHIND_KCAL or
 * more; null otherwise (other phases, nothing logged yet, or close enough).
 */
export function bulkShortfall(state, day) {
  const kcal = state.body.food[day]?.kcal;
  if (kcal == null) return null;
  const t = foodTargets(state, day);
  if (t.mode !== 'plan' || t.plan.phase.key !== 'build') return null;
  const short = t.kcal - kcal;
  return short >= FAR_BEHIND_KCAL ? short : null;
}
