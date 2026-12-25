/**
 * What to eat when protein is missing, and the "eat more" check for the bulk (pure logic).
 */
import { entryTime, followsPlan, foodTargets, goalOn, kcalGoal } from './nutrition';

/** Simple protein foods, per portion. `label(n)` names n portions; `same`: the names you may have it under. */
const PROTEIN_FOODS = [
  { protein: 24, kcal: 120, max: 2, label: (n) => `${n} scoop${n === 1 ? '' : 's'} of whey`, same: /whey|prote[ií]na/i },
  { protein: 15.5, kcal: 83, max: 5, label: (n) => `${n * 50} g of chicken breast`, same: /chicken|frango/i },
  { protein: 11, kcal: 63, max: 5, label: (n) => `${n * 100} g of skyr`, same: /skyr/i },
  { protein: 26, kcal: 120, max: 2, label: (n) => `${n} can${n === 1 ? '' : 's'} of tuna`, same: /tuna|atum/i },
  { protein: 6.5, kcal: 75, max: 5, label: (n) => `${n} egg${n === 1 ? '' : 's'}`, same: /\begg|\bovo/i },
  { protein: 8.5, kcal: 160, max: 3, label: (n) => `${n * 250} ml of whole milk`, same: /\bmilk|\bleite/i },
];
/** A portion that falls a little short is enough: 38 g of the 40 doesn't take a second one. */
const SHORT = 0.2;

/**
 * Up to `count` simple foods that close the protein gap within the calories left, the ones you logged lately (`recent`)
 * first: { foods: ['300 g of skyr', '5 eggs'], covers }. When no sensible amount closes it, `covers` is false and there is one, the
 * biggest start. No foods when nothing fits.
 */
export function proteinFoods(left, { recent = [], kcalLeft = Infinity, count = 2 } = {}) {
  if (!(left > 0)) return { foods: [], covers: false };
  const all = PROTEIN_FOODS.map((f) => {
    const need = Math.max(1, Math.ceil(left / f.protein - SHORT));
    const n = Math.min(need, f.max, Math.floor(kcalLeft / f.kcal));
    return { n, text: f.label(n), protein: n * f.protein, covers: n === need, had: recent.some((x) => f.same.test(x.name)) };
  }).filter((x) => x.n >= 1);
  const enough = all.filter((x) => x.covers).sort((a, b) => b.had - a.had || Math.abs(a.protein - left) - Math.abs(b.protein - left));
  if (enough.length) return { foods: enough.slice(0, count).map((x) => x.text), covers: true };
  return { foods: all.sort((a, b) => b.protein - a.protein).slice(0, 1).map((x) => x.text), covers: false };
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
