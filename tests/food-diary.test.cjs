/** Protects the food diary: the meal by the hour, the meal you always eat, labels typed wrong and the numbers of an online product. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const nutrition = app.feature('nutrition');
const { shiftDay } = app.dates;

test('the meal you usually eat is offered, once it is a habit', () => {
  const today = '2026-12-23';
  let made = 0;
  const entry = (name, at = '08:10', x = {}) => ({
    id: 'e' + made++,
    name,
    serving: '40 g',
    servings: 2,
    kcal: 150,
    protein: 5.4,
    carbs: 25,
    fat: 3,
    at,
    meal: nutrition.mealForTime(at),
    ...x,
  });
  const withDays = (daysAgo, eaten = []) => ({
    nutrition: { diary: { [today]: eaten, ...Object.fromEntries(Object.entries(daysAgo).map(([b, l]) => [shiftDay(today, -b), l])) } },
  });
  const usual = (s, t = '08:30') => nutrition.usualMeal(s, today, t);
  let state = withDays({
    1: [entry('Oats'), entry('Skyr')],
    2: [entry('Oats')],
    3: [entry('Oats'), entry('Egg')],
    5: [entry('Rice', '13:00')],
  });
  let meal = usual(state);
  assert.deepEqual(
    [meal.meal, meal.names, meal.kcal, meal.protein, meal.picks.map((p) => p.day)],
    ['breakfast', ['Oats'], 300, 11, ['2026-12-22']],
  );
  assert.equal(usual(state, '13:00'), null);
  assert.equal(usual(state, '04:00'), null);
  assert.equal(usual(withDays({ 1: [entry('Oats')], 2: [entry('Oats')], 3: [entry('Oats')] }, [entry('Bread')])), null, 'already ate');
  assert.equal(usual(withDays({ 1: [entry('Oats')], 2: [entry('Oats')], 3: [entry('Oats')] }, [entry('Rice', '13:00')]))?.names[0], 'Oats');
  assert.equal(usual(withDays({ 1: [entry('Oats')], 2: [entry('Oats')] })), null);
  assert.equal(usual(withDays({ 1: [entry('Oats'), entry('Oats')], 2: [entry('Oats')] })), null, 'twice a day is one day');
  assert.equal(
    usual(withDays({ 1: [entry(nutrition.QUICK_ADD)], 2: [entry(nutrition.QUICK_ADD)], 3: [entry(nutrition.QUICK_ADD)] })),
    null,
  );
  assert.equal(
    usual(withDays(Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((b) => [b, [entry(b < 4 ? 'Oats' : 'Eggs' + b)]])))),
    null,
    'under half the days',
  );
  assert.equal(usual(withDays({ 1: [entry('Oats')], 8: [entry('Oats')], 20: [entry('Oats')] })), null, 'two weeks only');
  assert.equal(usual({ nutrition: {} }), null);
});

test('the meal by the hour: six in the afternoon is still a snack, dinner starts at half past', () => {
  const meals = {
    '00:30': 'snacks',
    '04:59': 'snacks',
    '05:00': 'breakfast',
    '07:30': 'breakfast',
    '10:59': 'breakfast',
    '11:00': 'lunch',
    '15:59': 'lunch',
    '16:00': 'snacks',
    '18:00': 'snacks',
    '18:29': 'snacks',
    '18:30': 'dinner',
    '21:15': 'dinner',
  };
  for (const [time, meal] of Object.entries(meals)) assert.equal(nutrition.mealForTime(time), meal, time);
  const today = '2026-12-25';
  const state = demoPerson(app, today, 1);
  setNow(today, '20:00');
  const entry = (id, at, meal) => ({ id, name: id, meal, at, servings: 1, serving: '1', kcal: 300, protein: 10, carbs: 30, fat: 5 });
  // what was logged as dinner at six moves by itself
  state.nutrition.diary[today] = [entry('Toast', '18:05', 'dinner')];
  assert.equal(nutrition.mealForTime(nutrition.dayLog(state, today)[0].hour), 'snacks');
  const usual = nutrition.usualMeal(state, today, '20:00');
  assert.ok(!usual || usual.meal === 'dinner');
  // a snack and a dinner within the same hour are two groups, each with its own colour
  state.nutrition.diary[today] = [
    entry('Soup', '18:45', 'dinner'),
    entry('Toast', '18:05', 'snacks'),
    entry('Rice', '18:30', 'dinner'),
    entry('Fruit', '19:10', 'dinner'),
    entry('Eggs', '10:40', 'breakfast'),
  ];
  const log = nutrition.dayLog(state, today);
  assert.deepEqual(
    log.map((g) => [g.hour, g.entries.map((x) => x.id).join(), nutrition.mealForTime(g.hour)]),
    [
      ['10:00', 'Eggs', 'breakfast'],
      ['18:00', 'Toast', 'snacks'],
      ['18:30', 'Rice,Soup', 'dinner'],
      ['19:00', 'Fruit', 'dinner'],
    ],
  );
  for (const g of log) for (const x of g.entries) assert.equal(nutrition.mealForTime(x.at), nutrition.mealForTime(g.hour));
});

test('something eaten after midnight is a late snack: breakfast is still to come', () => {
  const today = '2026-12-25';
  const eaten = (name, at) => ({ id: name + at, name, at, meal: nutrition.mealForTime(at), servings: 1, serving: '1 bowl', kcal: 300, protein: 10, carbs: 30, fat: 5 });
  const days = [1, 2, 3].map((back) => [shiftDay(today, -back), [eaten('Oats', '08:00'), eaten('Fruit', '16:30')]]);
  const state = { nutrition: { diary: { ...Object.fromEntries(days), [today]: [eaten('Cookies', '00:30')] } }, body: { food: {} } };
  assert.deepEqual(
    app.feature('foodStats').mealsOf(state, today).map((meal) => meal.label),
    ['Snacks'],
  );
  assert.deepEqual(nutrition.usualMeal(state, today, '08:30')?.names, ['Oats']);
  assert.deepEqual(nutrition.usualMeal(state, today, '16:30')?.names, ['Fruit'], 'nor is it the afternoon one');
});

test('a meal saved again under the same name shows its new numbers, also among the recent foods', () => {
  const store = app.storeWith(demoPerson(app, '2026-12-25'));
  const found = (query) => nutrition.searchFoods(store.state, query).filter((food) => food.name === 'Gym lunch');
  store.do.saveMeal({ name: 'Gym lunch', kcal: 500, protein: 30 });
  store.do.addDiary('2026-12-25', 'lunch', found('gym lunch')[0], 1, '13:00');
  store.do.saveMeal({ name: 'Gym lunch', kcal: 700, protein: 45 });
  for (const query of ['gym lunch', '']) assert.deepEqual(found(query).map((food) => [food.kcal, food.protein]), [[700, 45]]);
});

test('a label that does not add up is noticed, and no food of the app has one', () => {
  assert.equal(nutrition.macroKcal({ protein: 20, carbs: 30, fat: 10 }), 290);
  assert.equal(nutrition.macroKcal({}), 0);
  const isOdd = (kcal, protein, carbs, fat) => nutrition.oddLabel({ kcal, protein, carbs, fat });
  assert.ok(isOdd(45, 25, 40, 12), '45 typed for 450');
  assert.ok(isOdd(389, 17, 6.6, 69), 'carbs and fat swapped');
  assert.ok(!isOdd(389, 17, 66, 7), 'oats');
  assert.ok(!isOdd(884, 0, 0, 100), 'olive oil');
  assert.ok(!isOdd(165, 31, 0, 3.6));
  assert.ok(!isOdd(43, 0.5, 3.6, 0), 'beer');
  assert.ok(!isOdd(231, 0, 0, 0), 'spirits: no macros');
  assert.ok(!isOdd(17, 1.2, 3.1, 0.2));
  assert.ok(!isOdd(336, 14, 43, 8.5), 'bran: fibre');
  // every food the app ships agrees with its own macros, or nearly
  const foods = nutrition.searchFoods({ nutrition: { ...nutrition.EMPTY_NUTRITION } }, '');
  assert.ok(foods.length > 100);
  const oddOnes = foods.filter(nutrition.oddLabel).map((f) => f.name);
  // alcohol has calories that are in no macro
  assert.deepEqual(
    oddOnes.filter((name) => !/beer|wine|ginjinha/i.test(name)),
    [],
  );
});

test('the numbers of a product online: kilojoules, wrong ones and missing ones', () => {
  const product = (kcal, protein, carbs, fat, kj) =>
    app
      .feature('foodApi')
      .fromOff({
        code: '5600000000000',
        product_name: 'Test',
        nutriments: { 'energy-kcal_100g': kcal, proteins_100g: protein, carbohydrates_100g: carbs, fat_100g: fat, 'energy-kj_100g': kj },
      });
  let food = product(156, 6.4, 69.2, 17.4, 1954);
  assert.equal(food.kcal, 467);
  assert.ok(!food.odd);
  food = product(112, 18, 1.7, 37, 470);
  assert.equal(food.kcal, 112);
  assert.equal(food.odd, true);
  food = product(459, 6.4, 69.2, 17.4, 1920);
  assert.equal(food.kcal, 459);
  assert.ok(!('odd' in food));
  food = product(43, 0.5, 3.5, 0, 180);
  assert.ok(!food.odd, 'beer');
  food = product(20, 0, 5, 0);
  assert.ok(!food.odd);
  food = product(200, null, 20, 5);
  assert.equal(food.partial, true);
  assert.ok(!food.odd);
  assert.equal(product(undefined, 1, 1, 1, undefined).incomplete, true);
});
