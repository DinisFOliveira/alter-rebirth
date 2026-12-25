/**
 * What the food diary says at a glance (pure logic): the plate of a day, the last seven days against the goal, and
 * the one sentence worth reading about them. Going over is never a fault here, least of all while you gain.
 */
import { shiftDay } from './dates';
import { MEALS, QUICK_ADD, entryTime, entryTotals, foodTargets, goalOn, kcalGoal, mealForTime, remaining, servingUnit } from './nutrition';
import { wholeDays } from './plan';

/** This close to the goal is on it: nobody weighs an egg twice. */
const NEAR = 50;
const EASY = 150;

const num = (n) => Math.round(n).toLocaleString('en-US');
const tens = (n) => num(Math.round(n / 10) * 10);

/** Where the goal of a day takes you: 1 gaining, -1 losing, 0 holding. */
export function wayOf(state, day, targets = foodTargets(state, day)) {
  if (targets.plan) return targets.plan.lightest ? 0 : { build: 1, cut: -1 }[targets.plan.phase.key] || 0;
  const goal = goalOn(state, day);
  return goal?.reached ? 0 : { gain: 1, lose: -1 }[goal?.aim] || 0;
}

/** A day's food by meal, going by the time it was eaten: [{ key, label, kcal }], in the order of the day. */
export function mealsOf(state, day) {
  const kcal = {};
  for (const e of state.nutrition?.diary?.[day] || []) {
    const key = mealForTime(entryTime(e));
    kcal[key] = (kcal[key] || 0) + entryTotals(e).kcal;
  }
  const meals = ['breakfast', 'lunch', 'snacks', 'dinner'].filter((k) => kcal[k] > 0).map((k) => ({ key: k, label: MEALS.find((m) => m.key === k).label, kcal: kcal[k] }));
  const old = meals.length ? 0 : state.body.food[day]?.kcal || 0; // a day from before the diary only has its total
  return old ? [{ key: 'other', label: 'Food', kcal: old }] : meals;
}

/**
 * The plate of a day. `live`: it is today and its log isn't finished, so what is left still matters.
 * { meals, goal (exercise in it; 0 before there is one), eaten, left, protein: { got, want, hit },
 *   kind: 'eaten' | 'start' | 'left' | 'over' | 'protein' | 'done', big, small (the middle), note }
 */
export function plateOf(state, day, live = true, r = remaining(state, day)) {
  const t = r.targets;
  const eaten = r.food.kcal;
  const hasGoal = !!state.nutrition?.goal;
  const got = Math.round(r.food.protein);
  const base = { meals: mealsOf(state, day), goal: 0, eaten, left: 0, protein: { got, want: 0, hit: false }, note: '' };
  if (!hasGoal) return { ...base, kind: 'eaten', big: num(eaten), small: 'kcal eaten' };

  const way = wayOf(state, day, t);
  const over = -r.left;
  const hit = got >= t.protein;
  const [kind, big, small] = !live
    ? ['eaten', num(eaten), 'kcal eaten']
    : !eaten
      ? ['start', num(r.left), 'kcal to eat']
      : r.left > NEAR
        ? ['left', num(r.left), 'kcal left']
        : over > EASY && way < 1
          ? ['over', num(over), 'kcal over']
          : t.protein - got > 4
            ? ['protein', `${t.protein - got} g`, 'protein left']
            : ['done', '', 'Done for today'];
  const note =
    over > NEAR && way === 1
      ? `${num(over)} over. Fine while you gain.`
      : over > EASY
        ? 'One day over changes little. The week counts.'
        : kind === 'protein'
          ? 'The calories are there.'
          : r.exercise.kcal
            ? `${num(r.exercise.kcal)} more for exercise`
            : t.label;
  return { ...base, goal: t.kcal + r.exercise.kcal, left: r.left, protein: { got, want: t.protein, hit }, kind, big, small, note };
}

const DAYS = 7;

/**
 * The seven days before `today`:
 * { days: [{ day, kcal, goal, protein, hit, part (stopped logging halfway), meals }], logged, whole (days that count),
 *   avg, avgGoal, diff, proteinHit, proteinShort (grams a day), way, hasGoal }. The averages are null with no whole day.
 */
export function foodWeek(state, today) {
  const hasGoal = !!state.nutrition?.goal;
  const keys = Array.from({ length: DAYS }, (_, i) => shiftDay(today, i - DAYS));
  // A day you stopped logging after breakfast would drag the average down.
  const whole = new Set(wholeDays(state.body, keys));
  const days = keys.map((day) => {
    const food = state.body.food[day];
    const kcal = food?.kcal || 0;
    const t = hasGoal ? foodTargets(state, day) : null;
    const protein = food?.protein || 0;
    return {
      day,
      kcal,
      protein,
      goal: hasGoal ? kcalGoal(state, day) : 0,
      want: t?.protein || 0,
      hit: !!t && protein > 0 && protein >= t.protein,
      part: kcal > 0 && !whole.has(day),
      meals: kcal > 0 ? mealsOf(state, day) : [],
    };
  });
  const count = days.filter((d) => whole.has(d.day));
  const mean = (f) => (count.length ? count.reduce((n, d) => n + f(d), 0) / count.length : null);
  const avg = mean((d) => d.kcal);
  const avgGoal = hasGoal ? mean((d) => d.goal) : null;
  return {
    days,
    hasGoal,
    logged: days.filter((d) => d.kcal > 0).length,
    whole: count.length,
    avg,
    avgGoal,
    diff: avgGoal == null ? null : avg - avgGoal,
    proteinHit: days.filter((d) => d.hit).length,
    proteinShort: hasGoal ? Math.max(0, mean((d) => d.want - d.protein) || 0) : 0,
    way: hasGoal ? wayOf(state, shiftDay(today, -1)) : 0,
  };
}

const LOOK_BACK = 60;
const TIMES = 2;
/** Never the answer to eating enough, however often they are in the diary. */
const NOT_THIS = /\b(beer|cerveja|wine|vinho|gin|vodka|whisk(e)?y|rum|sangria|cider|cocktail|licor|aguardente|energy drink|red bull|monster|cola|coca-cola|refrigerante|sugar|a[cç][uú]car)\b/i;

/**
 * What you have eaten lately, the way you have it: [{ name, amount, kcal, protein, meal, times (days), often (most days of
 * this last week) }]. The last amount counts, and the meal it is usually in.
 */
export function eatenLately(state, today) {
  const foods = new Map();
  for (let i = 1; i <= LOOK_BACK; i += 1) {
    const seen = new Set();
    for (const e of state.nutrition?.diary?.[shiftDay(today, -i)] || []) {
      const key = `${e.name}|${e.serving}`;
      if (e.name === QUICK_ADD || seen.has(key)) continue;
      seen.add(key);
      const f = foods.get(key) || { e, times: 0, week: 0, meals: {} };
      const meal = mealForTime(entryTime(e));
      f.times += 1;
      if (i <= DAYS) f.week += 1;
      f.meals[meal] = (f.meals[meal] || 0) + 1;
      foods.set(key, f);
    }
  }
  return [...foods.values()].map(({ e, times, week, meals }) => {
    const n = e.servings ?? 1;
    const x = entryTotals(e);
    return {
      name: e.name,
      amount: e.grams ? `${Math.round(e.grams * n)} ${servingUnit(e)}` : `${n === 1 ? '' : `${n} × `}${e.serving || ''}`.trim(),
      kcal: x.kcal,
      protein: x.protein,
      meal: Object.keys(meals).sort((a, b) => meals[b] - meals[a])[0],
      times,
      often: week * 2 > DAYS,
    };
  });
}

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const WITH = { breakfast: 'with breakfast', lunch: 'with lunch', snacks: 'in the afternoon', dinner: 'with dinner' };

/** One food you already eat that about closes a gap of `gap` kcal (or grams of protein), or null. */
export function gapFood(state, today, gap, of = 'kcal') {
  const fits = eatenLately(state, today).filter((f) => f.times >= TIMES && !NOT_THIS.test(f.name) && f[of] >= gap * 0.8 && f[of] <= gap * (of === 'kcal' ? 1.6 : 2.5) && f.kcal <= 600);
  // The closest one, a little better when you have it often and when it brings protein.
  const score = (f) => Math.abs(f[of] - gap) / gap - Math.min(f.times, 15) / 30 - (4 * f.protein) / Math.max(1, f.kcal) / 2;
  return fits.sort((a, b) => score(a) - score(b))[0] || null;
}

/** "One more" of what is there most days already. */
const saying = (f) => `${f.often ? 'one more ' : ''}${f.name}${f.amount ? ` (${f.amount})` : ''} ${WITH[f.meal]}`;

/**
 * The sentence under the week: what would help, from food you already eat, or how it is going. '' when there's nothing to say.
 * `enough`: the scale says you don't need to eat more (eatsEnough in planCheck.js), so this never asks for it.
 */
export function weekTip(state, today, week = foodWeek(state, today), enough = false) {
  if (!week.logged) return '';
  if (!week.hasGoal) return 'With a goal, each day has something to compare with.';
  if (week.whole < 3) return `${week.whole === 1 ? 'One full day' : `${week.whole} full days`} so far. A few more and this says more.`;
  const under = -week.diff;
  const behind = under >= 80 && (week.way === 1 || under > EASY);
  if (behind && !enough) {
    const food = under <= 600 ? gapFood(state, today, under) : null;
    if (week.way === -1) return `${tens(under)} kcal under your goal a day.${food ? ` There is room for ${saying(food)}.` : ' There is room for a bit more.'}`;
    return `${tens(under)} kcal under your goal a day.${food ? ` ${capital(saying(food))} covers it.` : ''}`;
  }
  const short = Math.round(week.proteinShort);
  if (short >= 5 && week.proteinHit < 5) {
    const food = gapFood(state, today, short, 'protein');
    return `The calories are there, protein is ${short} g short a day.${food ? ` ${capital(saying(food))} covers it.` : ''}`;
  }
  if (behind) return `${tens(under)} kcal under your goal a day. Your weight says that is enough.`;
  if (week.diff > EASY) return week.way === 1 ? `${tens(week.diff)} kcal over your goal a day. Fine while you gain.` : `${tens(week.diff)} kcal over your goal a day.`;
  return week.proteinHit >= 6 ? 'Right on your goal, protein too. Keep it like this.' : 'Right on your goal. Keep it like this.';
}
