/**
 * Calories (pure logic): the calorie goal, the food diary and a small food list.
 *
 * state.nutrition = {
 *   goal: null | { mode: 'plan' }            follow the year plan (plan.js)
 *        | { mode: 'custom', aim: 'lose' | 'maintain' | 'gain', weekly (kg/week, minus to lose),
 *            activity, sex, age, heightCm, weightKg, goalKg, split, set (day) },
 *   diary: { [day]: [{ id, meal, at?, name, serving, servings, kcal, protein, carbs, fat, brand?, code?, grams? }] }
 *          (numbers per serving; grams = what one serving weighs, when known;
 *          at = 'HH:MM' it was eaten, older entries go by when they were logged)
 *   exercise: { [day]: [{ id, name, kcal }] }, and the watch's: see healthExercise.js
 *   foods: [food],    foods you created (with a barcode when you scanned one)
 *   recent: [food]    the last foods you logged; `last`: how many servings, when it wasn't one
 *   done: { [day]: true }                                        days you marked as fully logged
 *   notes: { [day]: 'text' }                                     a note for the day
 * }
 * A food: { id, name, serving, kcal, protein, carbs, fat, brand?, code? (barcode), grams?, source? }.
 * The day's totals also go to state.body.food[day] = { kcal, protein }, which the rest of the app reads.
 */
import { codeVariants } from './barcode';
import { daysBetween, shiftDay } from './dates';
import { perObject } from './memo';
import { countSets, weekStart } from './training';
import { PT_DISHES, PT_PRODUCTS } from './foodsPT';
import { MIN_KCAL, dayTargets, lowestKg, phaseFor, stateOn, weekAverage, weekWeight } from './plan';

export const EMPTY_NUTRITION = { goal: null, diary: {}, exercise: {}, foods: [], recent: [], done: {}, notes: {} };

/** The name of a calories-only entry. It never goes to the recent foods. */
export const QUICK_ADD = 'Quick add';

export const MEALS = [
  { key: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { key: 'lunch', label: 'Lunch', emoji: '🍛' },
  { key: 'dinner', label: 'Dinner', emoji: '🍽️' },
  { key: 'snacks', label: 'Snacks', emoji: '🍎' },
];

export const AIMS = [
  { key: 'lose', label: 'Lose weight', emoji: '📉' },
  { key: 'maintain', label: 'Maintain weight', emoji: '⚖️' },
  { key: 'gain', label: 'Gain weight', emoji: '📈' },
  { key: 'plan', label: 'Follow my year plan', emoji: '🗓️', hint: 'Build, cut and maintain, adjusted every Monday from your weight' },
];

/** Activity outside workouts (workouts are logged as exercise and added back). */
export const ACTIVITIES = [
  { key: 'sedentary', label: 'Not very active', factor: 1.2, hint: 'Mostly sitting: desk job, classes, gaming' },
  { key: 'light', label: 'Lightly active', factor: 1.375, hint: 'On your feet part of the day: teacher, shop' },
  { key: 'active', label: 'Active', factor: 1.55, hint: 'On your feet most of the day: waiter, nurse' },
  { key: 'very', label: 'Very active', factor: 1.725, hint: 'Hard physical work: builder, courier on a bike' },
];

export const WEEKLY = {
  lose: [-0.25, -0.5, -0.75, -1],
  gain: [0.25, 0.5],
  maintain: [0],
};

/** Macro splits in % of calories: carbs, protein, fat. */
export const SPLITS = [
  { key: 'balanced', label: 'Balanced', carbs: 50, protein: 20, fat: 30 },
  { key: 'protein', label: 'High protein', carbs: 40, protein: 30, fat: 30 },
  { key: 'lowcarb', label: 'Lower carb', carbs: 25, protein: 35, fat: 40 },
];

const KCAL_PER_KG = 7700;
const round10 = (n) => Math.round(n / 10) * 10;

/** Calories burned at rest (Mifflin–St Jeor). */
export function bmr({ sex, age, heightCm, weightKg }) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'female' ? -161 : 5);
}

/** Everything a custom goal works out to: calories, macros in grams, the date you'd get there. */
export function goalNumbers(goal) {
  const activity = ACTIVITIES.find((a) => a.key === goal.activity) || ACTIVITIES[0];
  // The formula, and what your own scale said about it since (`adjusts`, from the plan card).
  const maintenance = round10(bmr(goal) * activity.factor) + (goal.adjust || 0);
  const weekly = goal.aim === 'maintain' ? 0 : goal.weekly || 0;
  const raw = round10(maintenance + (weekly * KCAL_PER_KG) / 7);
  const min = MIN_KCAL[goal.sex] || MIN_KCAL.male;
  const kcal = Math.max(raw, min);
  const split = SPLITS.find((s) => s.key === goal.split) || SPLITS[1];
  const gap = goal.goalKg != null && weekly ? goal.goalKg - goal.weightKg : null;
  const weeks = gap != null && Math.sign(gap) === Math.sign(weekly) ? Math.ceil(Math.abs(gap / weekly)) : null;
  return {
    kcal,
    maintenance,
    floored: raw < min,
    min,
    weekly,
    weeks,
    split,
    carbs: Math.round((kcal * split.carbs) / 100 / 4),
    protein: Math.round((kcal * split.protein) / 100 / 4),
    fat: Math.round((kcal * split.fat) / 100 / 9),
  };
}

const AIM_COLOR = { lose: '#FF7A59', maintain: '#2BD9A6', gain: '#5CA8FF' };

export const weeklyLabel = (w) => (w === 0 ? 'Maintain' : `${w < 0 ? 'Lose' : 'Gain'} ${Math.abs(w)} kg a week`);

/** How a goal has gone by each Monday since it was set, the start first. Kept by weigh-ins and goal: a day years later asks for all of them. */
const walks = perObject(() => new WeakMap());
function goalWalk(body, goal, start) {
  const known = walks(body.weights);
  if (!known.has(goal)) known.set(goal, [start]);
  return known.get(goal);
}

/**
 * Your own goal as it stands on `day`: from the first whole week on, with the weight of the week before
 * instead of the one you started at. Once you get to the weight you wanted (`reached`) it holds it, until
 * you're a kilo away again. Losing also stops at the lightest healthy weight for your height (`lightest`).
 */
export function goalOn(state, day) {
  const then = stateOn(state, day);
  if (then !== state) return goalOn(then, day);
  const goal = state.nutrition?.goal;
  if (goal?.mode !== 'custom' || !goal.set) return goal;
  const way = Math.sign(goal.weekly || 0);
  const low = goal.aim === 'lose' && goal.heightCm > 0 ? lowestKg(goal.heightCm) : null;
  const to = low == null ? goal.goalKg : Math.max(goal.goalKg ?? low, low);
  const first = weekStart(shiftDay(goal.set, 13));
  const mondays = Math.max(0, Math.floor(daysBetween(first, day) / 7) + 1);
  const walk = goalWalk(state.body, goal, { weightKg: goal.weightKg, reached: low != null && goal.weightKg <= low });
  while (walk.length <= mondays) {
    const before = walk[walk.length - 1];
    const kg = weekWeight(state.body, shiftDay(first, 7 * (walk.length - 1)));
    const now = kg == null ? null : Math.round(kg * 10) / 10;
    const past = to != null && way ? way * (now - to) : -Infinity;
    walk.push(now == null ? before : { weightKg: now, reached: past >= 0 || (before.reached && past > -1) });
  }
  const { weightKg, reached } = walk[mondays];
  const lightest = reached && low != null && to === low && goal.goalKg !== low;
  // A day keeps the calories it had: a change counts from the day you made it.
  const adjust = (goal.adjusts || []).reduce((n, a) => (a.day <= day ? n + a.kcal : n), 0);
  return { ...goal, goalKg: goal.goalKg == null ? null : to, weightKg, reached, lightest, adjust, weekly: reached ? 0 : goal.weekly };
}

/** The weight you wanted, reached and not celebrated yet: { kg, moved, lost } or null. */
export function weightToCheer(state, day) {
  const goal = state.nutrition?.goal;
  if (goal?.mode !== 'custom' || goal.goalKg == null || goal.cheered) return null;
  const now = goalOn(state, day);
  if (!now.reached || now.lightest) return null;
  return { kg: goal.goalKg, moved: Math.abs(goal.goalKg - goal.weightKg), lost: goal.goalKg < goal.weightKg };
}

/** Do your calories follow the plan (the year plan, or one you imported)? Not with a goal of your own, nor before you set any. */
export const followsPlan = (state) => state.nutrition?.goal?.mode === 'plan';

/** Eating to lose weight these days, by your own goal or the plan's phase: then a lift that holds is a lift that goes well. */
export function isCutting(state, day) {
  const goal = state.nutrition?.goal;
  return goal?.mode === 'custom' ? goal.aim === 'lose' : !!goal && phaseFor(state.plan, day).key === 'cut';
}

/**
 * How your own goal is going on `day`, in kg: where you started, where you are (this week's average) and
 * where you want to be; `done` from 0 to 1 and the `weeks` left, null when they can't be known. Null
 * without a goal of your own.
 */
export function goalStatus(state, day) {
  const goal = goalOn(state, day);
  if (goal?.mode !== 'custom') return null;
  const from = state.nutrition.goal.weightKg;
  const now = weekAverage(state.body, day)?.kg ?? goal.weightKg;
  const to = goal.goalKg ?? null;
  const weekly = goal.aim === 'maintain' ? 0 : goal.weekly || 0;
  const left = to == null ? 0 : to - now;
  return {
    aim: goal.aim,
    reached: !!goal.reached,
    lightest: !!goal.lightest,
    weekly,
    from,
    now,
    to,
    done: to == null || to === from ? null : Math.max(0, Math.min(1, (now - from) / (to - from))),
    weeks: weekly && Math.sign(left) === Math.sign(weekly) ? Math.ceil(Math.abs(left / weekly)) : null,
    days: goal.set ? Math.max(1, daysBetween(goal.set, day) + 1) : null,
  };
}

/**
 * The day's food targets: from the custom goal, or from the year plan (also the default before any
 * goal is set). `mode` says which; `plan` holds the year plan's targets when it's that one.
 * Before any goal no protein is enough: the plan's numbers aren't yours yet, so no day reaches them.
 */
export function foodTargets(state, day) {
  const goal = goalOn(state, day);
  if (goal?.mode === 'custom') {
    const g = goalNumbers(goal);
    return { mode: 'custom', kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat, color: AIM_COLOR[goal.reached ? 'maintain' : goal.aim] || '#2BD9A6', label: weeklyLabel(g.weekly), maintenance: g.maintenance };
  }
  const t = dayTargets(state, day);
  return { mode: 'plan', kcal: t.kcal, protein: goal ? t.protein : Infinity, carbs: t.carbs, fat: t.fat, color: t.info.color, label: `${t.info.name} phase`, maintenance: t.maintenance.value, plan: t };
}

// ---------- The diary ----------

const r1 = (n) => Math.round(n * 10) / 10;

/** An entry's numbers for the servings eaten. */
export const entryTotals = (e) => {
  const n = e.servings ?? 1;
  return { kcal: Math.round(e.kcal * n), protein: r1((e.protein || 0) * n), carbs: r1((e.carbs || 0) * n), fat: r1((e.fat || 0) * n) };
};

/** The calories macros add up to: 4 a gram of protein and carbs, 9 of fat. */
export const macroKcal = (f) => Math.round(4 * (f.protein || 0) + 4 * (f.carbs || 0) + 9 * (f.fat || 0));

/** Do a label's calories and macros disagree by so much that one was mistyped? (Fibre and alcohol explain small gaps.) */
export const oddLabel = (f) => {
  const sum = macroKcal(f);
  return sum > 0 && f.kcal != null && Math.abs(sum - f.kcal) > Math.max(40, 0.35 * Math.max(sum, f.kcal));
};

const addUp = (list) =>
  list.reduce(
    (t, e) => {
      const x = entryTotals(e);
      return { kcal: t.kcal + x.kcal, protein: r1(t.protein + x.protein), carbs: r1(t.carbs + x.carbs), fat: r1(t.fat + x.fat) };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

const MEAL_TIMES = { breakfast: '08:00', lunch: '13:00', snacks: '16:00', dinner: '20:00' };
const pad = (n) => String(n).padStart(2, '0');

/** When an entry was eaten ('HH:MM'): its own time, else when it was logged (its id starts with that), else its meal's. */
export function entryTime(e) {
  if (e.at) return e.at;
  const ms = parseInt(String(e.id || '').slice(0, -5), 36);
  if (ms > 1.5e12 && ms < 4e12) {
    const d = new Date(ms);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return MEAL_TIMES[e.meal] || '12:00';
}

/** From this time on it is dinner: something at six is still a snack. */
export const DINNER_FROM = '18:30';

/** Before this time it is still last night: a late snack, not breakfast. */
export const NIGHT_OVER = '05:00';

/** The meal a time of day falls in (entries still keep a meal, for the older parts of the app). */
export function mealForTime(hhmm) {
  return hhmm < NIGHT_OVER ? 'snacks' : hhmm < '11:00' ? 'breakfast' : hhmm < '16:00' ? 'lunch' : hhmm < DINNER_FROM ? 'snacks' : 'dinner';
}

const USUAL_DAYS = 14;
const USUAL_TIMES = 3;

/**
 * What you keep eating at this time of day, to log with one tap: { meal, picks: [{ day, id }], names, kcal,
 * protein }, or null. A food is usual when it was in this meal on at least 3 of the last 14 days and on half
 * of the days with this meal logged. Nothing once this meal has food today.
 */
export function usualMeal(state, today, hhmm) {
  if (hhmm < NIGHT_OVER) return null;
  const meal = mealForTime(hhmm);
  const eaten = (day) => (state.nutrition?.diary?.[day] || []).filter((e) => entryTime(e) >= NIGHT_OVER && mealForTime(entryTime(e)) === meal);
  if (eaten(today).length) return null;
  const foods = new Map(); // name and serving -> how many days, and the last time
  let days = 0;
  for (let i = 1; i <= USUAL_DAYS; i += 1) {
    const day = shiftDay(today, -i);
    const list = new Map(eaten(day).map((e) => [`${e.name}|${e.serving}`, e]));
    if (list.size) days += 1;
    for (const [key, entry] of list) {
      if (entry.name === QUICK_ADD) continue;
      const known = foods.get(key);
      if (known) known.times += 1;
      else foods.set(key, { times: 1, day, entry });
    }
  }
  const usual = [...foods.values()].filter((f) => f.times >= USUAL_TIMES && f.times * 2 >= days);
  if (!usual.length) return null;
  const totals = addUp(usual.map((f) => f.entry));
  return { meal, picks: usual.map((f) => ({ day: f.day, id: f.entry.id })), names: usual.map((f) => f.entry.name), kcal: totals.kcal, protein: Math.round(totals.protein) };
}

/**
 * A day's food by the hour: [{ hour: 'HH:00', entries (each with at), totals }], earliest first. The hour dinner
 * starts in is two groups, so a late snack and an early dinner don't end up in one.
 */
export function dayLog(state, day) {
  const list = (state.nutrition?.diary?.[day] || []).map((e, i) => ({ ...e, at: entryTime(e), i }));
  list.sort((a, b) => (a.at === b.at ? a.i - b.i : a.at < b.at ? -1 : 1));
  const groups = [];
  for (const e of list) {
    const sharp = `${e.at.slice(0, 2)}:00`;
    const hour = sharp < DINNER_FROM && e.at >= DINNER_FROM ? DINNER_FROM : sharp;
    let g = groups[groups.length - 1];
    if (!g || g.hour !== hour) {
      g = { hour, entries: [] };
      groups.push(g);
    }
    g.entries.push(e);
  }
  return groups.map((g) => ({ ...g, totals: addUp(g.entries) }));
}

/** The diary for a day, by meal, with totals. */
export function dayDiary(state, day) {
  const entries = state.nutrition?.diary?.[day] || [];
  const meals = MEALS.map((m) => {
    const list = entries.filter((e) => e.meal === m.key);
    return { ...m, entries: list, totals: addUp(list) };
  });
  return { meals, totals: addUp(entries), count: entries.length };
}

/** What you weigh, near enough to work out calories with. */
export const bodyKg = (state) => state.nutrition?.goal?.weightKg || state.plan?.startWeight || 70;

/** Calories of a finished strength workout: the watch's, or a rough guess (about 5 METs for 3 minutes a working set). */
export function workoutKcal(state, day) {
  const s = state.training?.sessions?.[day];
  if (!s?.finished) return 0;
  if (s.watch?.kcal) return s.watch.kcal;
  const sets = countSets(s);
  return Math.round(0.25 * bodyKg(state) * sets);
}

/**
 * Exercise for a day: what you typed, what the watch recorded (see healthExercise.js) and the workout finished here,
 * which is the watch's own when it recorded one. The year plan's maintenance already counts the gym: there those are
 * `planned`, shown without adding their calories.
 */
export function dayExercise(state, day) {
  const saved = state.nutrition?.exercise?.[day] || [];
  const planned = state.nutrition?.goal?.mode === 'custom' ? {} : { planned: true };
  const worn = state.training?.sessions?.[day]?.watch;
  const gym = saved.some((e) => e.strength) || (planned.planned && !worn?.kcal) ? 0 : workoutKcal(state, day);
  const own = gym ? [{ id: 'workout', name: `Strength workout (${worn?.kcal ? 'your watch' : 'estimate'})`, kcal: gym, auto: true, ...planned }] : [];
  const list = [...own, ...saved.filter((e) => !e.gone).map((e) => (e.strength ? { ...e, ...planned } : e))];
  return { list, kcal: list.reduce((n, e) => n + (e.planned ? 0 : e.kcal), 0) };
}

/** The calories a day asks for, exercise in it: the number the diary counts down from. */
export const kcalGoal = (state, day) => foodTargets(state, day).kcal + dayExercise(state, day).kcal;

/** Goal − food + exercise = remaining, for a day. */
export function remaining(state, day) {
  const t = foodTargets(state, day);
  const diary = dayDiary(state, day);
  // Days logged before the diary existed only have totals.
  const legacy = !diary.count ? state.body.food[day] : null;
  const food = legacy ? { kcal: legacy.kcal || 0, protein: legacy.protein || 0, carbs: 0, fat: 0 } : diary.totals;
  const ex = dayExercise(state, day);
  return { targets: t, diary, food, exercise: ex, left: t.kcal - food.kcal + ex.kcal, legacy: !!legacy };
}

/** "If every day were like this one": weight in 5 weeks, or null without a weight to start from. */
export function projection(state, day, weightKg) {
  const r = remaining(state, day);
  if (!r.food.kcal || !weightKg) return null;
  const burn = r.targets.maintenance + r.exercise.kcal;
  return weightKg + ((r.food.kcal - burn) * 35) / KCAL_PER_KG;
}

// ---------- Food list ----------

/** The weight in a serving such as "150 g" or "1 bowl (300 ml)", or null when it has none. */
export function weightOf(serving) {
  const m = /(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i.exec(serving || '');
  const n = m ? Number(m[1].replace(',', '.')) : 0;
  return n > 0 ? n : null;
}

/** Portuguese words for the list below, so "frango" or "aveia" finds them too. */
const AKA = {
  Oats: 'aveia flocos',
  'Whole milk': 'leite gordo',
  'Semi-skimmed milk': 'leite meio gordo',
  'Chocolate milk': 'leite com chocolate achocolatado',
  'Greek yogurt 0%': 'iogurte grego',
  'Skyr, plain': 'skyr natural iogurte',
  'Cottage cheese': 'queijo cottage',
  Egg: 'ovo',
  'Egg whites': 'claras de ovo',
  'White bread': 'pão branco de forma',
  'Wholemeal bread': 'pão integral',
  'Bread roll': 'pão papo-seco carcaça',
  'Tortilla wrap': 'wrap tortilha',
  Butter: 'manteiga',
  'Peanut butter': 'manteiga de amendoim',
  Honey: 'mel',
  Sugar: 'açúcar',
  'Sliced ham': 'fiambre',
  'Cheese slice': 'queijo flamengo fatia',
  'Cereal (corn flakes)': 'cereais',
  'Whey protein': 'proteína whey',
  'Protein bar': 'barra de proteína',
  Apple: 'maçã',
  Orange: 'laranja',
  Strawberries: 'morangos',
  'White rice, cooked': 'arroz branco cozido',
  'Pasta, cooked': 'massa cozida esparguete',
  'Potatoes, boiled': 'batata cozida',
  'Sweet potato, baked': 'batata-doce assada',
  'French fries': 'batatas fritas',
  'Chicken breast, cooked': 'peito de frango',
  'Turkey breast, cooked': 'peito de peru',
  'Beef mince 5%, cooked': 'carne picada de vaca',
  'Steak, cooked': 'bife de vaca',
  'Pork loin, cooked': 'lombo de porco',
  'Salmon, cooked': 'salmão',
  'Cod, cooked': 'bacalhau pescada',
  'Tuna in water': 'atum ao natural',
  'Tuna in oil': 'atum em óleo azeite',
  'Sardines in oil': 'sardinhas em lata',
  'Shrimp, cooked': 'camarão',
  'Red beans, cooked': 'feijão encarnado',
  'Chickpeas, cooked': 'grão-de-bico',
  'Lentils, cooked': 'lentilhas',
  Broccoli: 'brócolos',
  'Mixed salad': 'salada alface',
  Tomato: 'tomate',
  'Vegetable soup': 'sopa de legumes',
  'Olive oil': 'azeite',
  Avocado: 'abacate',
  Almonds: 'amêndoas',
  Peanuts: 'amendoins',
  Walnuts: 'nozes',
  'Dark chocolate': 'chocolate negro',
  'Milk chocolate': 'chocolate de leite',
  'Rice cakes': 'tortitas bolachas de arroz',
  Crisps: 'batatas fritas de pacote',
  'Plain biscuits': 'bolacha maria',
  Cheeseburger: 'hambúrguer com queijo',
  'Large burger': 'hambúrguer',
  'Coffee with milk': 'café com leite',
  Espresso: 'café bica expresso',
  'Orange juice': 'sumo de laranja',
  Cola: 'coca-cola refrigerante',
  Beer: 'cerveja',
  Wine: 'vinho',
};

/** Typical values per serving: [name, serving, kcal, protein, carbs, fat]. */
const FOODS = [
  ['Oats', '40 g', 150, 5, 27, 3],
  ['Whole milk', '250 ml', 160, 8.5, 12, 9],
  ['Semi-skimmed milk', '250 ml', 120, 8.5, 12, 4],
  ['Chocolate milk', '250 ml', 200, 8, 30, 5],
  ['Greek yogurt 0%', '170 g', 100, 17, 6, 0.5],
  ['Skyr, plain', '150 g', 95, 16.5, 6, 0.3],
  ['Cottage cheese', '100 g', 98, 11, 3.4, 4.3],
  ['Egg', '1 large', 75, 6.5, 0.5, 5],
  ['Egg whites', '100 g', 52, 11, 0.7, 0.2],
  ['White bread', '1 slice (30 g)', 80, 2.7, 15, 1],
  ['Wholemeal bread', '1 slice (35 g)', 85, 4, 14, 1.2],
  ['Bread roll', '1 roll (50 g)', 140, 4.5, 28, 1],
  ['Tortilla wrap', '1 wrap (60 g)', 180, 5, 30, 4.5],
  ['Butter', '10 g', 72, 0.1, 0, 8],
  ['Peanut butter', '1 tbsp (15 g)', 90, 4, 3, 7.5],
  ['Honey', '1 tbsp (15 g)', 46, 0, 12.4, 0],
  ['Sugar', '1 tsp (5 g)', 20, 0, 5, 0],
  ['Sliced ham', '2 slices (30 g)', 35, 6, 0.5, 1],
  ['Cheese slice', '1 slice (20 g)', 70, 5, 0, 5.5],
  ['Cereal (corn flakes)', '30 g', 113, 2, 25, 0.3],
  ['Granola', '45 g', 200, 5, 29, 7],
  ['Whey protein', '1 scoop (30 g)', 120, 24, 3, 1.5],
  ['Protein bar', '1 bar (60 g)', 210, 20, 20, 7],
  ['Banana', '1 medium', 105, 1.3, 27, 0.4],
  ['Apple', '1 medium', 95, 0.5, 25, 0.3],
  ['Orange', '1 medium', 70, 1.3, 17, 0.2],
  ['Strawberries', '100 g', 32, 0.7, 7.7, 0.3],
  ['White rice, cooked', '150 g', 195, 4, 43, 0.4],
  ['Pasta, cooked', '180 g', 285, 10.5, 56, 1.6],
  ['Potatoes, boiled', '200 g', 170, 3.6, 40, 0.2],
  ['Sweet potato, baked', '150 g', 135, 3, 31, 0.2],
  ['French fries', '1 medium portion (115 g)', 365, 4, 48, 17],
  ['Chicken breast, cooked', '150 g', 248, 46.5, 0, 5.4],
  ['Turkey breast, cooked', '150 g', 220, 45, 0, 3],
  ['Beef mince 5%, cooked', '125 g', 220, 32, 0, 10],
  ['Steak, cooked', '150 g', 300, 45, 0, 13],
  ['Pork loin, cooked', '150 g', 270, 41, 0, 11],
  ['Salmon, cooked', '150 g', 310, 33, 0, 18.5],
  ['Cod, cooked', '150 g', 158, 34.5, 0, 1.3],
  ['Tuna in water', '1 can (80 g drained)', 90, 20, 0, 1],
  ['Tuna in oil', '1 can (80 g drained)', 160, 20, 0, 8.5],
  ['Sardines in oil', '1 can (85 g)', 175, 21, 0, 10],
  ['Shrimp, cooked', '100 g', 99, 24, 0.2, 0.3],
  ['Red beans, cooked', '150 g', 190, 13, 34, 0.8],
  ['Chickpeas, cooked', '150 g', 246, 13, 41, 4],
  ['Lentils, cooked', '150 g', 174, 13.5, 30, 0.6],
  ['Broccoli', '100 g', 35, 2.4, 7, 0.4],
  ['Mixed salad', '100 g', 20, 1.3, 3.5, 0.2],
  ['Tomato', '1 medium', 22, 1, 4.7, 0.2],
  ['Vegetable soup', '1 bowl (300 ml)', 120, 4, 18, 3.5],
  ['Olive oil', '1 tbsp (10 g)', 88, 0, 0, 10],
  ['Avocado', '½ fruit (70 g)', 112, 1.4, 6, 10],
  ['Almonds', '30 g', 174, 6.4, 6.5, 15],
  ['Peanuts', '30 g', 170, 7.7, 4.8, 14.6],
  ['Walnuts', '30 g', 196, 4.6, 4, 19.5],
  ['Dark chocolate', '20 g', 120, 1.6, 9, 8.6],
  ['Milk chocolate', '20 g', 107, 1.5, 11.5, 6],
  ['Rice cakes', '2 cakes (18 g)', 70, 1.4, 15, 0.5],
  ['Crisps', '30 g', 160, 2, 15, 10],
  ['Plain biscuits', '4 biscuits (24 g)', 105, 1.7, 18, 3],
  ['Croissant', '1 (60 g)', 245, 5, 26, 13],
  ['Pizza', '1 slice (⅛ large)', 285, 12, 36, 10],
  ['Cheeseburger', '1 small', 300, 15, 33, 12],
  ['Large burger', '1 burger', 550, 25, 45, 30],
  ['Coffee with milk', '1 cup (200 ml)', 90, 4.5, 7, 4.5],
  ['Espresso', '1 cup', 2, 0.1, 0, 0],
  ['Orange juice', '250 ml', 112, 1.7, 26, 0.5],
  ['Cola', '1 can (330 ml)', 139, 0, 35, 0],
  ['Beer', '1 bottle (330 ml)', 140, 1.5, 11, 0],
  ['Wine', '1 glass (150 ml)', 125, 0.1, 4, 0],
].map(([name, serving, kcal, protein, carbs, fat]) => ({
  id: `db-${name}`,
  name,
  serving,
  ...(weightOf(serving) ? { grams: weightOf(serving) } : {}),
  kcal,
  protein,
  carbs,
  fat,
  ...(AKA[name] ? { aka: AKA[name] } : {}),
}));

/** Lower case without accents, for searching ("Pão" finds "pao"). */
export const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const keys = new WeakMap();
/** What a search looks in: the name, the brand and the Portuguese words. */
const keyOf = (f) => {
  let k = keys.get(f);
  if (k == null) {
    k = norm([f.name, f.brand, f.aka].filter(Boolean).join(' '));
    keys.set(f, k);
  }
  return k;
};
/** Two foods are the same when name and brand match ("Leite Meio-Gordo" from two brands are not). */
const idOf = (f) => `${norm(f.name)}|${norm(f.brand || '')}`;

/**
 * Foods for the add-food sheet. Without a search: your recent foods, meals and foods, then Portuguese
 * dishes and the basic list. With one: every food whose name, brand or Portuguese name has all the
 * words, yours first, then the lists, then the products sold in Portugal.
 */
export function searchFoods(state, query) {
  const mine = state.nutrition?.foods || [];
  // The newest first: saved again under the same name, it is the one that counts.
  const meals = [...(state.meals || [])].reverse().map((m) => ({ id: `meal-${m.id}`, name: m.name, serving: 'my meal', kcal: m.kcal, protein: m.protein, carbs: m.carbs || 0, fat: m.fat || 0 }));
  const recent = (state.nutrition?.recent || [])
    .filter((f) => f.name !== QUICK_ADD)
    .map((f) => {
      const { kcal, protein, carbs, fat } = (f.serving === 'my meal' && meals.find((m) => m.name === f.name)) || f;
      return { ...f, kcal, protein, carbs, fat };
    });
  const words = norm(query || '').split(/\s+/).filter(Boolean);
  const seen = new Set();
  const pick = (list, tag) => {
    const found = list.filter((f) => {
      const id = idOf(f);
      if (seen.has(id)) return false;
      if (words.length && !words.every((w) => keyOf(f).includes(w))) return false;
      seen.add(id);
      return true;
    });
    // Names that start with what you typed come first ("leite" before "café com leite").
    if (words.length) found.sort((a, b) => (norm(a.name).startsWith(words[0]) ? 0 : 1) - (norm(b.name).startsWith(words[0]) ? 0 : 1));
    return found.map((f) => (tag ? { ...f, tag } : f));
  };
  if (!words.length) return [...pick(recent, 'recent'), ...pick(meals, 'meal'), ...pick(mine, 'mine'), ...pick(PT_DISHES, null), ...pick(FOODS, null)];
  return [...pick(meals, 'meal'), ...pick(mine, 'mine'), ...pick(recent, 'recent'), ...pick(FOODS, null), ...pick(PT_DISHES, null), ...pick(PT_PRODUCTS, null)];
}

/** A food you have (your foods, recent ones) or a product sold in Portugal with this barcode. */
export function findFoodByCode(state, code) {
  const variants = new Set(codeVariants(code));
  for (const list of [state.nutrition?.foods || [], state.nutrition?.recent || [], PT_PRODUCTS]) {
    const f = list.find((x) => x.code && variants.has(String(x.code)));
    if (f) return f;
  }
  return null;
}

/** "ml" for drinks and soups, else "g". */
export const servingUnit = (food) => (/\bml\b/.test(food?.serving || '') ? 'ml' : 'g');

/** How much of it was eaten: "500 ml", "70 g" or "1.5 × 1 medium". '' for only calories. */
export function amountText(e) {
  const n = e.servings ?? 1;
  if (e.grams) return `${Math.round(e.grams * n)} ${servingUnit(e)}`;
  return e.serving ? `${n === 1 ? '' : `${n} × `}${e.serving}` : '';
}

/** A food rewritten for an amount in grams (or ml), when its serving weight is known. */
export function scaleFood(food, amount) {
  if (!(food?.grams > 0) || !(amount > 0)) return null;
  const f = amount / food.grams;
  return {
    ...food,
    serving: `${r1(amount)} ${servingUnit(food)}`,
    grams: r1(amount),
    kcal: Math.round(food.kcal * f),
    protein: r1((food.protein || 0) * f),
    carbs: r1((food.carbs || 0) * f),
    fat: r1((food.fat || 0) * f),
  };
}
