/**
 * Quick food logging: protein top-ups and the "eat more" check for the bulk (pure logic).
 */
import { entryTime, followsPlan, foodTargets, goalOn, kcalGoal } from './nutrition';

/** Simple protein foods, per portion. `label(n)` names n portions; `same`: the names you may have it under. */
const PROTEIN_FOODS = [
  { key: 'whey', protein: 24, carbs: 3, fat: 1.5, kcal: 120, max: 2, label: (n) => `${n} scoop${n === 1 ? '' : 's'} of whey`, same: /whey|prote[ií]na/i },
  { key: 'chicken', protein: 15.5, carbs: 0, fat: 1.8, kcal: 83, max: 5, label: (n) => `${n * 50} g chicken breast`, same: /chicken|frango/i },
  { key: 'skyr', protein: 11, carbs: 4, fat: 0.2, kcal: 63, max: 5, label: (n) => `${n * 100} g skyr`, same: /skyr/i },
  { key: 'tuna', protein: 26, carbs: 0, fat: 1.8, kcal: 120, max: 2, label: (n) => `${n} can${n === 1 ? '' : 's'} of tuna`, same: /tuna|atum/i },
  { key: 'eggs', protein: 6.5, carbs: 0.5, fat: 5, kcal: 75, max: 5, label: (n) => `${n} egg${n === 1 ? '' : 's'}`, same: /\begg|\bovo/i },
  { key: 'milk', protein: 8.5, carbs: 12, fat: 9, kcal: 160, max: 3, label: (n) => `${n * 250} ml whole milk`, same: /\bmilk|\bleite/i },
];

/** One of your foods is a protein food with this much a serving, and this share of its calories. */
const OWN_MIN_G = 10;
const OWN_MIN_SHARE = 0.3;
const OWN_MAX = 3;
/** More than one serving only while it stays a snack, not a second dinner. */
const OWN_MAX_KCAL = 450;

/**
 * Up to `count` ways to close the protein gap within the calories left: foods you have logged lately first
 * (`own`, at most two), then simple ones, closest to the gap first. Each about covers what's
 * left, capped at a sensible amount (then it's a start, not the whole gap).
 * [{ key, text, food, servings, protein, kcal }], food and servings ready for the diary.
 */
export function proteinSuggestions(left, { own = [], kcalLeft = Infinity, count = 3 } = {}) {
  if (!(left > 0)) return [];
  // A serving that falls a little short is enough: 38 g of the 40 doesn't take a second one.
  const portions = (f, max) => Math.min(max, Math.max(1, Math.ceil(left / f.protein - 0.2)), Math.floor(kcalLeft / f.kcal));
  const closest = (a, b) => Math.abs(a.protein - left) - Math.abs(b.protein - left);

  const mine = own
    .filter((f) => f.protein >= OWN_MIN_G && f.kcal > 0 && (f.protein * 4) / f.kcal >= OWN_MIN_SHARE)
    .map((f) => ({ f, n: portions(f, Math.min(OWN_MAX, Math.max(1, Math.floor(OWN_MAX_KCAL / f.kcal)))) }))
    .filter(({ n }) => n >= 1)
    .map(({ f, n }) => ({ key: `own-${f.name}-${f.serving}`, text: n > 1 ? `${n} × ${f.name}` : f.name, food: f, servings: n, protein: Math.round(n * f.protein), kcal: Math.round(n * f.kcal) }))
    .sort(closest)
    .filter((x, i, all) => all.findIndex((y) => y.key === x.key) === i)
    .slice(0, 2);

  const simple = PROTEIN_FOODS.filter((f) => !mine.some((x) => f.same.test(x.food.name)))
    .map((f) => ({ f, n: portions(f, f.max) }))
    .filter(({ n }) => n >= 1)
    .map(({ f, n }) => {
      const of = (k) => Math.round(n * f[k]);
      const food = { name: f.label(n), serving: '', kcal: of('kcal'), protein: of('protein'), carbs: of('carbs'), fat: of('fat') };
      return { key: f.key, text: food.name, food, servings: 1, protein: food.protein, kcal: food.kcal };
    })
    .sort(closest);
  return [...mine, ...simple].slice(0, count);
}

/** Calories still to eat before it counts as far behind in the bulk. */
export const FAR_BEHIND_KCAL = 800;
/** Before something is logged from this time on, dinner is still to come: nobody is behind yet. */
const DINNER_FROM = '18:00';

/**
 * In the build phase, or with a goal of your own to gain weight, how many kcal you're short of today's target once that is FAR_BEHIND_KCAL or
 * more; null otherwise (not gaining, no dinner logged yet, or close enough).
 */
export function bulkShortfall(state, day) {
  const kcal = state.body.food[day]?.kcal;
  if (kcal == null || !state.nutrition?.diary?.[day]?.some((e) => entryTime(e) >= DINNER_FROM)) return null;
  const t = foodTargets(state, day);
  const own = goalOn(state, day);
  const gaining = t.mode === 'custom' ? own.aim === 'gain' && !own.reached : followsPlan(state) && t.plan.phase.key === 'build';
  if (!gaining) return null;
  const short = kcalGoal(state, day) - kcal;
  return short >= FAR_BEHIND_KCAL ? short : null;
}
