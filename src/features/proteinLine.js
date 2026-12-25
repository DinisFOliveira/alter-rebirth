/** The protein still missing today and what would cover it, as your alter says it (pure logic). Food has no card for it. */
import { nowHHMM } from './clock';
import { dayKey } from './dates';
import { proteinFoods } from './food';
import { remaining } from './nutrition';

const FROM = '17:00'; // before that there are meals to come, and nothing is missing yet
const WORTH = 0.1; // of the day's protein: less than this isn't worth a word

/** { eaten, left, lines }, or null without a goal, before the first food, once it is reached or when the day is closed. */
export function proteinNow(state, now) {
  const day = dayKey(now);
  if (!state.nutrition?.goal || state.nutrition.done?.[day]) return null;
  const { food, targets, left: kcalLeft } = remaining(state, day);
  const left = Math.round(targets.protein - food.protein);
  if (!(food.protein > 0) || !(left > 0) || left >= 1000) return null;
  const { foods, covers } = proteinFoods(left, { recent: state.nutrition.recent, kcalLeft });
  const [first, second] = foods;
  const to = `${left} g of protein to go.`;
  const lines = !first ? [to] : covers ? [`${to} ${first}${second ? `, or ${second}` : ' does it'}.`, `${first} and the protein is done.`] : [`${to} Start with ${first}.`];
  return { eaten: Math.round(food.protein), left, target: targets.protein, lines };
}

/** What it says by itself, once in the evening: { key, text } or null. */
export function proteinMoment(state, now) {
  if (nowHHMM(now) < FROM) return null;
  const x = proteinNow(state, now);
  return x && x.left >= x.target * WORTH ? { key: `protein:${dayKey(now)}`, text: x.lines[0] } : null;
}
