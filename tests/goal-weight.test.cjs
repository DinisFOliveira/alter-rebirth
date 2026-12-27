/** Protects the weight goal you set: calories follow the weight every Monday, it stops when you get there, and never goes under a healthy weight. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const nutrition = feature('nutrition');
const plan = feature('plan');
const { shiftDay } = dates;
setNow('2026-12-23');
const full = fullState(app);

const start = '2026-12-23';
const losing = {
  mode: 'custom',
  aim: 'lose',
  activity: 'light',
  weekly: -0.5,
  sex: 'male',
  age: 24,
  heightCm: 178,
  weightKg: 82,
  goalKg: 75,
  split: 'protein',
  set: start,
};
const stateWith = (kg, n, g = losing) => {
  const weights = {};
  for (let i = 0; i < n; i++) {
    const v = kg(i);
    if (v) weights[shiftDay(start, i)] = v;
  }
  return {
    plan: { ...plan.DEFAULT_PLAN },
    body: { weights: weights, food: {}, inbody: [] },
    nutrition: { goal: g },
    training: { sessions: {} },
  };
};
const goalOn = (s, i) => nutrition.goalOn(s, shiftDay(start, i));
let state;
test('it follows the weight and stops when you reach the goal', () => {
  state = stateWith((i) => 82 - (0.5 * i) / 7, 200);
  assert.equal(nutrition.goalOn(state, start).weightKg, 82);
  assert.equal(goalOn(state, 8).weightKg, 82, 'not before a whole week');
  assert.equal(shiftDay(start, 12), '2027-01-04');
  assert.equal(goalOn(state, 12).weightKg, 81.4);
  const kcalOn = (i) => nutrition.foodTargets(state, shiftDay(start, i)).kcal;
  assert.ok(kcalOn(60) < kcalOn(0) && kcalOn(60) > kcalOn(0) - 100, kcalOn(0) + ' → ' + kcalOn(60));
  for (let i = 0; i < 200; i++) {
    const weights = goalOn(state, i);
    assert.equal(weights.weekly, weights.reached ? 0 : -0.5);
  }
  const reachedOn = [...Array(200).keys()].find((i) => goalOn(state, i).reached);
  assert.ok(reachedOn > 98 && reachedOn < 112, 'reached on day ' + reachedOn);
  assert.ok(kcalOn(reachedOn) - kcalOn(reachedOn - 1) > 400, 'eats to hold it');
  assert.equal(nutrition.foodTargets(state, shiftDay(start, reachedOn)).label, 'Maintain');
});

test('holding it: half a kilo up and down changes nothing, more than one does', () => {
  state = stateWith((i) => (i < 100 ? 82 - 0.07 * i : 74.8 + (i % 14 < 7 ? 0.6 : 0)), 160);
  assert.equal(goalOn(state, 150).reached, true);
  assert.equal(
    goalOn(
      stateWith((i) => (i < 100 ? 82 - 0.07 * i : 76.4), 160),
      150,
    ).reached,
    false,
  );
  assert.equal(
    goalOn(
      stateWith(() => 0, 50),
      40,
    ).weightKg,
    82,
    'no weigh-ins',
  );
  assert.equal(
    nutrition.goalOn(
      stateWith(() => 80, 50, { ...losing, set: undefined }),
      shiftDay(start, 40),
    ).weightKg,
    82,
  );
  assert.equal(nutrition.goalOn({ nutrition: { goal: { mode: 'plan' } } }, start).mode, 'plan');
  assert.equal(nutrition.goalOn({}, start), undefined);
  const gaining = stateWith((i) => 70 + i * 0.04, 300, { ...losing, aim: 'gain', weekly: 0.25, weightKg: 70, goalKg: 75 });
  assert.equal(goalOn(gaining, 100).reached, false);
  assert.equal(goalOn(gaining, 160).reached, true);
  assert.equal(
    goalOn(
      stateWith(() => 79, 60, { ...losing, aim: 'maintain', weekly: 0, goalKg: null }),
      50,
    ).weightKg,
    79,
  );
});

test('how far the goal is, and in how many weeks', () => {
  const losing80 = {
    mode: 'custom',
    aim: 'lose',
    weekly: -0.5,
    weightKg: 80,
    goalKg: 74,
    set: '2026-12-01',
    sex: 'male',
    age: 30,
    heightCm: 175,
    activity: 'sedentary',
    split: 'protein',
  };
  const stateWith = (goal, weights = {}) => ({ nutrition: { goal }, body: { weights, food: {} }, plan: {} });
  const progress = (goal, w, d = '2026-12-23') => {
    const status = nutrition.goalStatus(stateWith(goal, w), d);
    return (
      status &&
      [status.now - status.from, status.done, status.weeks, status.days, status.reached].map((x) =>
        typeof x === 'number' ? Math.round(x * 100) / 100 : x,
      )
    );
  };
  assert.deepEqual(progress(losing80, { '2026-12-20': 78.4, '2026-12-22': 78.6 }), [-1.5, 0.25, 9, 23, false]);
  assert.deepEqual(progress(losing80, {}), [0, 0, 12, 23, false]);
  assert.deepEqual(progress(losing80, { '2026-12-22': 81 }), [1, 0, 14, 23, false], 'the wrong way counts as nothing yet');
  assert.equal(progress({ ...losing80, goalKg: null }, { '2026-12-22': 79 })[1], null);
  assert.deepEqual(progress({ ...losing80, aim: 'maintain', weekly: 0, goalKg: null }, { '2026-12-22': 79 }).slice(1, 3), [null, null]);
  assert.equal(nutrition.goalStatus(stateWith({ mode: 'plan' }), '2026-12-23'), null);
  assert.equal(nutrition.goalStatus(stateWith(null), '2026-12-23'), null);
  assert.equal(nutrition.goalStatus({ body: { weights: {}, food: {} } }, '2026-12-23'), null);
  assert.deepEqual(
    [
      nutrition.followsPlan(stateWith({ mode: 'plan' })),
      nutrition.followsPlan(stateWith(losing80)),
      nutrition.followsPlan(stateWith(null)),
      nutrition.followsPlan({}),
    ],
    [true, false, false, false],
  );
  const today = '2026-12-23';
  const shortfall = (goal) =>
    feature('food').bulkShortfall(
      {
        nutrition: { goal },
        body: { weights: {}, food: { [today]: { kcal: 1200, protein: 80 } } },
        plan: { firstStart: '2026-12-01', startWeight: 75, maintenance: 2700 },
      },
      today,
    );
  assert.equal(shortfall(null), null);
  assert.equal(shortfall(losing80), null);
});

const today = '2027-06-30';
const withGoal = (goal, kg) => {
  const weights = {};
  for (let i = 0; i < 60; i++) weights[dates.shiftDay(today, -i)] = kg;
  return {
    ...full,
    body: { ...full.body, weights },
    nutrition: {
      ...full.nutrition,
      goal: {
        mode: 'custom',
        aim: 'lose',
        activity: 'light',
        weekly: -0.5,
        sex: 'male',
        age: 30,
        heightCm: 180,
        weightKg: 70,
        goalKg: null,
        split: 'protein',
        set: '2027-01-04',
        ...goal,
      },
    },
  };
};
test('losing weight stops at the lightest healthy weight for the height', () => {
  assert.equal(plan.lowestKg(180), 60);
  assert.equal(plan.lowestKg(165), 50.5);

  const goalNow = (goal, kg) => {
    const x = nutrition.goalOn(withGoal(goal, kg), today);
    return [x.reached, !!x.lightest, x.goalKg, x.weekly];
  };
  assert.deepEqual(goalNow({}, 65), [false, false, null, -0.5]); // still losing, no target
  assert.deepEqual(goalNow({}, 59.8), [true, true, null, 0]); // no target: stops at 60
  assert.deepEqual(goalNow({ goalKg: 52 }, 59.8), [true, true, 60, 0]); // an old target below healthy
  assert.deepEqual(goalNow({ goalKg: 52 }, 64), [false, false, 60, -0.5]);
  assert.deepEqual(goalNow({ goalKg: 66 }, 65.9), [true, false, 66, 0]); // a normal target
  assert.deepEqual(goalNow({ goalKg: 60 }, 59.9), [true, false, 60, 0]);
  assert.deepEqual(goalNow({ weightKg: 58 }, 58), [true, true, null, 0]);
  assert.deepEqual(goalNow({ aim: 'gain', weekly: 0.25, weightKg: 55, goalKg: 58 }, 56), [false, false, 58, 0.25]); // gaining isn't touched
  assert.deepEqual(goalNow({ aim: 'maintain', weekly: 0, weightKg: 55 }, 55).slice(0, 3), [false, false, null]);
  assert.ok(nutrition.foodTargets(withGoal({}, 59.8), today).kcal > nutrition.foodTargets(withGoal({}, 61), today).kcal);
});

test('a weight goal is cheered once', () => {
  const cheer = (goal, kg) => nutrition.weightToCheer(withGoal(goal, kg), today);
  assert.deepEqual(cheer({ goalKg: 66 }, 65.9), { kg: 66, moved: 4, lost: true });
  assert.equal(cheer({ goalKg: 66 }, 68), null);
  assert.equal(cheer({ goalKg: 66, cheered: true }, 65.9), null);
  assert.equal(cheer({}, 59), null);
  assert.equal(cheer({ goalKg: 52 }, 59.8), null);
  assert.deepEqual(cheer({ aim: 'gain', weekly: 0.25, weightKg: 70, goalKg: 74 }, 74.1), { kg: 74, moved: 4, lost: false });
  assert.equal(nutrition.weightToCheer({ ...full, nutrition: { ...full.nutrition, goal: null } }, today), null);
  assert.equal(nutrition.weightToCheer({ ...full, nutrition: { ...full.nutrition, goal: { mode: 'plan' } } }, today), null);
});

test('the grams of each split make the calories of the goal', () => {
  const goal = { aim: 'maintain', sex: 'male', age: 30, heightCm: 175, weightKg: 80, activity: 'moderate' };
  for (const { key, carbs, protein, fat } of nutrition.SPLITS) {
    const grams = nutrition.goalNumbers({ ...goal, split: key });
    assert.ok(Math.abs(grams.carbs * 4 + grams.protein * 4 + grams.fat * 9 - grams.kcal) < 10, key);
    for (const [part, kcal] of [
      [carbs, grams.carbs * 4],
      [protein, grams.protein * 4],
      [fat, grams.fat * 9],
    ])
      assert.ok(Math.abs(kcal / grams.kcal - part / 100) < 0.01, key);
  }
});
