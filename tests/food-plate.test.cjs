/** Protects the plate of a day and the week of food: the wedges, what is left, the sentence with food you already eat, and that two years of diary stay fast. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, bestTime, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { feature, store } = app;
setNow('2026-12-23');
const full = fullState(app);

const plate = feature('plateArt');
const foodStats = feature('foodStats');
const dates = feature('dates');
const nutrition = feature('nutrition');
const today = '2026-12-23';
const ago = (i) => dates.shiftDay(today, -i);
const FULL_CIRCLE = Math.PI * 2;
const copy = (o) => JSON.parse(JSON.stringify(o));
let id = 0;
const entry = (at, name, serving, kcal, protein, x = {}) => ({
  id: 'e' + id++,
  at,
  name,
  serving,
  servings: 1,
  kcal,
  protein,
  carbs: 0,
  fat: 0,
  meal: 'lunch',
  ...x,
});
const withDiary = (byDay, goal = {}) => {
  const state = copy(full);
  state.nutrition.goal = goal && { ...state.nutrition.goal, ...goal };
  state.nutrition.diary = byDay;
  state.body.food = {};
  state.training.sessions = {};
  for (const [d, wedges] of Object.entries(byDay))
    if (wedges.length)
      state.body.food[d] = {
        kcal: wedges.reduce((n, x) => n + x.kcal * x.servings, 0),
        protein: wedges.reduce((n, x) => n + x.protein * x.servings, 0),
      };
  return state;
};

let wedges;
const gaining = withDiary({});
const targets = nutrition.foodTargets(gaining, today);
const kcalGoal = targets.kcal;
const proteinGoal = targets.protein;
const lose = { aim: 'lose', weekly: -0.5, goalKg: 68 };
let state;
const milk = (at = '08:00') => entry(at, 'Whole milk', '250 ml', 160, 8.5, { grams: 250 });
const weekOf = (short, pr, extra = () => []) =>
  Object.fromEntries(
    Array.from({ length: 7 }, (_, i) => {
      const more = extra(i);
      const m = more.reduce((n, y) => n + y.kcal, 0);
      const q = more.reduce((n, y) => n + y.protein, 0);
      return [ago(i + 1), [...more, entry('13:00', 'Lunch', '1', kcalGoal - short - m, proteinGoal - pr - q)]];
    }),
  );
let week;
test('the wedges add up to the day, however small they are', () => {
  const near = (is, want, why) => assert.ok(Math.abs(is - want) < 1e-6, `${why}: ${is} ${want}`);
  assert.deepEqual(plate.layPlate([], 2000), []);
  assert.deepEqual(plate.layPlate([{ key: 'lunch', kcal: 0 }], 2000), []);
  wedges = plate.layPlate(
    [
      { key: 'breakfast', kcal: 500 },
      { key: 'lunch', kcal: 500 },
    ],
    2000,
  );
  near(wedges[1].to, FULL_CIRCLE / 2, 'half');
  near(wedges[0].to, FULL_CIRCLE / 4, 'quarter');
  wedges = plate.layPlate(
    [
      { key: 'breakfast', kcal: 2 },
      { key: 'lunch', kcal: 998 },
    ],
    2000,
  );
  near(wedges[1].to, FULL_CIRCLE / 2, 'thin keeps the total');
  assert.ok(wedges[0].to > 0.15);
  near(wedges[0].to, wedges[1].from, 'no hole');
  for (const [meals, g] of [
    [[1500, 1500], 2000],
    [[100], 0],
    [[3], 3000],
    [[2, 2, 2, 2], 2900],
    [[900, 2, 2, 1000], 1500],
  ]) {
    const laid = plate.layPlate(
      meals.map((kcal, i) => ({ key: ['breakfast', 'lunch', 'snacks', 'dinner'][i], kcal })),
      g,
    );
    const sum = meals.reduce((x, y) => x + y);
    near(laid.at(-1).to, FULL_CIRCLE * Math.min(1, g ? sum / g : 1), 'end');
    laid.forEach((x) => {
      assert.ok(x.to > x.from);
      for (const plateWith of [
        plate.wedgePath(90, 38, 72, x.from + 0.001, x.to - 0.001),
        ...Object.values(plate.mealTexture(x.key, 90, 38, 72, x.from, x.to)),
      ])
        assert.ok(!/NaN|undefined|Infinity/.test(plateWith));
    });
  }
  assert.ok(
    !/NaN/.test(plate.wedgePath(90, 38, 72, 0, FULL_CIRCLE)) && plate.wedgePath(90, 38, 72, 0, FULL_CIRCLE).split('Z').length === 3,
  );
});

test('a texture stays where it is as the wedge grows, and the finger finds the meal', () => {
  const t1 = plate.mealTexture('lunch', 90, 38, 72, 0, 1).fill;
  const t2 = plate.mealTexture('lunch', 90, 38, 72, 0, 2).fill;
  assert.ok(t2.length > t1.length && t2.slice(0, 60) === t1.slice(0, 60));
  // the finger
  wedges = plate.layPlate(
    [
      { key: 'breakfast', kcal: 500 },
      { key: 'lunch', kcal: 500 },
    ],
    2000,
  );
  assert.equal(plate.mealAt(wedges, 180, 130, 50), 'breakfast');
  assert.equal(plate.mealAt(wedges, 180, 130, 130), 'lunch');
  assert.equal(plate.mealAt(wedges, 180, 40, 90), null);
  assert.equal(plate.mealAt(wedges, 180, 90, 90), null);
  assert.equal(plate.mealAt(wedges, 180, undefined, undefined), null);
  assert.equal(plate.mealAt(wedges, 180, 179, 1), null);
});

test('what the middle of the plate says, gaining and losing', () => {
  const plateWith = (list, goal, live) => foodStats.plateOf(withDiary({ [today]: list }, goal), today, live);
  let plateNow = plateWith([]);
  assert.equal(plateNow.kind, 'start');
  assert.equal(plateNow.big, kcalGoal.toLocaleString('en-US'));
  plateNow = plateWith([entry('08:00', 'Oats', '40 g', 500, 20)]);
  assert.equal(plateNow.kind, 'left');
  assert.equal(plateNow.left, kcalGoal - 500);
  assert.deepEqual(
    plateNow.meals.map((m) => m.key),
    ['breakfast'],
  );
  plateNow = plateWith([entry('13:00', 'Feast', '1', kcalGoal - 20, proteinGoal - 30)]);
  assert.equal(plateNow.kind, 'protein');
  assert.equal(plateNow.big, '30 g');
  plateNow = plateWith([entry('13:00', 'Feast', '1', kcalGoal + 600, proteinGoal)]);
  assert.equal(plateNow.kind, 'done');
  assert.match(plateNow.note, /600 over\. Fine while you gain/);
  assert.ok(plateNow.protein.hit);
  plateNow = plateWith([entry('13:00', 'Feast', '1', kcalGoal - 20, proteinGoal - 3)]);
  assert.equal(plateNow.kind, 'done');
  const losingGoal = nutrition.foodTargets(withDiary({}, lose), today);
  plateNow = plateWith([entry('13:00', 'Feast', '1', losingGoal.kcal + 100, losingGoal.protein)], lose);
  assert.equal(plateNow.kind, 'done');
  plateNow = plateWith([entry('13:00', 'Feast', '1', losingGoal.kcal + 400, losingGoal.protein)], lose);
  assert.equal(plateNow.kind, 'over');
  assert.equal(plateNow.big, '400');
  assert.match(plateNow.note, /One day over changes little/);
  plateNow = plateWith([entry('13:00', 'Feast', '1', 500, 10)], {}, false);
  assert.equal(plateNow.kind, 'eaten');
  assert.equal(plateNow.big, '500');
  plateNow = plateWith([entry('13:00', 'Feast', '1', 500, 10)], null);
  assert.equal(plateNow.kind, 'eaten');
  assert.equal(plateNow.goal, 0);
  assert.equal(plateNow.protein.want, 0);
  state = withDiary({});
  state.body.food[today] = { kcal: 900, protein: 50 };
  plateNow = foodStats.plateOf(state, today);
  assert.deepEqual(
    plateNow.meals.map((m) => [m.key, m.kcal]),
    [['other', 900]],
  );
  assert.equal(plateNow.left, kcalGoal - 900);
  state = withDiary({ [today]: [entry('13:00', 'A', '1', 500, 10)] });
  state.nutrition.exercise = { [today]: [{ id: '1', name: 'Run', kcal: 300 }] };
  plateNow = foodStats.plateOf(state, today);
  assert.equal(plateNow.goal, kcalGoal + 300);
  assert.match(plateNow.note, /300 more for exercise/);
  assert.deepEqual(
    [
      foodStats.wayOf(gaining, today),
      foodStats.wayOf(withDiary({}, lose), today),
      foodStats.wayOf(withDiary({}, { aim: 'maintain', weekly: 0 }), today),
    ],
    [1, -1, 0],
  );
  for (const [key, way] of [
    ['build', 1],
    ['cut', -1],
    ['maintain', 0],
  ])
    assert.equal(foodStats.wayOf(gaining, today, { plan: { phase: { key } } }), way);
  assert.equal(foodStats.wayOf(gaining, today, { plan: { lightest: true, phase: { key: 'cut' } } }), 0);
});

test('the week against the goal, and the food that would cover it', () => {
  week = foodStats.foodWeek(withDiary({}), today);
  assert.equal(week.logged, 0);
  assert.equal(week.avg, null);
  assert.equal(foodStats.weekTip(withDiary({}), today), '');
  state = withDiary({ [ago(1)]: [entry('13:00', 'Lunch', '1', kcalGoal, proteinGoal)] });
  week = foodStats.foodWeek(state, today);
  assert.equal(week.logged, 1);
  assert.equal(week.proteinHit, 1);
  assert.match(foodStats.weekTip(state, today), /One full day so far/);
  state = withDiary(weekOf(130, 0, (i) => (i < 3 ? [milk()] : [])));
  week = foodStats.foodWeek(state, today);
  assert.equal(Math.round(week.diff), -130);
  assert.deepEqual(
    week.days.map((d) => d.day),
    [7, 6, 5, 4, 3, 2, 1].map(ago),
  );
  assert.equal(foodStats.weekTip(state, today), '130 kcal under your goal a day. Whole milk (250 ml) with breakfast covers it.');
  state = withDiary(weekOf(130, 0, () => [milk()]));
  assert.equal(foodStats.weekTip(state, today), '130 kcal under your goal a day. One more Whole milk (250 ml) with breakfast covers it.');
  state = withDiary(weekOf(130, 0));
  assert.equal(foodStats.weekTip(state, today), '130 kcal under your goal a day.'); // Lunch is no answer, nothing else eaten
  state = withDiary(weekOf(130, 0, (i) => [entry('20:00', 'Cerveja', '330 ml', 140, 1)]));
  assert.equal(foodStats.weekTip(state, today), '130 kcal under your goal a day.');
  state = withDiary(weekOf(130, 0, (i) => (i < 1 ? [milk()] : [])));
  assert.ok(!/milk/.test(foodStats.weekTip(state, today))); // once isn't a habit
  state = withDiary(weekOf(0, 20, (i) => (i < 3 ? [entry('17:00', 'Skyr', '150 g', 95, 16.5, { grams: 150 })] : [])));
  assert.equal(
    foodStats.weekTip(state, today),
    'The calories are there, protein is 20 g short a day. Skyr (150 g) in the afternoon covers it.',
  );
  state = withDiary(weekOf(-300, 0));
  assert.equal(foodStats.weekTip(state, today), '300 kcal over your goal a day. Fine while you gain.');
  state = withDiary(weekOf(0, 0));
  assert.match(foodStats.weekTip(state, today), /Right on your goal, protein too/);
  state = withDiary(weekOf(0, 0), lose);
  assert.ok(!/Fine while/.test(foodStats.weekTip(state, today)));
  state = withDiary(weekOf(0, 0), null);
  week = foodStats.foodWeek(state, today);
  assert.equal(week.diff, null);
  assert.match(foodStats.weekTip(state, today), /With a goal/);
});

test('half a day is not in the average, and no sentence is broken', () => {
  state = withDiary({ ...weekOf(0, 0), [ago(3)]: [entry('08:00', 'Oats', '40 g', 300, 10)] });
  week = foodStats.foodWeek(state, today);
  assert.equal(week.whole, 6);
  assert.ok(week.days[4].part);
  assert.equal(Math.round(week.diff), 0);
  for (const tip of [130, 300, 900, -90, 0])
    for (const g of [{}, lose, { aim: 'maintain', weekly: 0 }]) {
      const other = foodStats.weekTip(
        withDiary(
          weekOf(tip, 25, () => [milk()]),
          g,
        ),
        today,
      );
      assert.ok(other && !/NaN|undefined|null|—/.test(other), other);
    }
});

test('older and broken data', () => {
  for (const cut of [
    (s) => {
      delete s.nutrition.diary;
    },
    (s) => {
      delete s.nutrition.exercise;
    },
    (s) => {
      s.nutrition.goal = null;
    },
    (s) => {
      s.nutrition.goal = { mode: 'plan' };
    },
    (s) => {
      s.body.food = {};
    },
  ]) {
    const other = copy(full);
    cut(other);
    const m = store.migrate(other);
    for (const v of [foodStats.plateOf(m, today), foodStats.foodWeek(m, today), foodStats.weekTip(m, today)])
      assert.ok(!/NaN/.test(JSON.stringify(v)));
  }
});

test('two years of diary are still fast', () => {
  for (const goal of ['custom', 'plan']) {
    const big = {};
    for (let i = 0; i < 730; i++)
      big[ago(i)] = Array.from({ length: 12 }, (_, j) =>
        entry(`${String(8 + j).padStart(2, '0')}:00`, 'Food ' + ((i * j) % 40), '100 g', 200 + j, 12),
      );
    const other = withDiary(big, { set: ago(729) });
    if (goal === 'plan') other.nutrition.goal = { mode: 'plan' };
    other.body.weights = Object.fromEntries(Array.from({ length: 730 }, (_, i) => [ago(i), 75 + i / 900]));
    const fresh = () => ({ ...other, body: { ...other.body }, nutrition: { ...other.nutrition } });
    const took = bestTime(() => {
      const z = fresh();
      foodStats.plateOf(z, today);
      foodStats.weekTip(z, today);
    });
    assert.ok(took < 20, `${goal}: ${took} ms`);
  }
});
