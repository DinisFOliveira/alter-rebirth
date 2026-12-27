/** Protects the verdict on the plan card: it never disagrees with the weight chart, never asks for less than is healthy, and corrects the calories in one tap. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { dates, feature, store } = createApp();
const nutrition = feature('nutrition');
const plan = feature('plan');
const planCheck = feature('planCheck');
const demo = feature('demo');
const { shiftDay } = dates;
const today = '2026-12-23';
const now = setNow(today, '17:30');

const copy = (o) => JSON.parse(JSON.stringify(o));
const personWith = (rate, kg, { goal = {}, n = 14, off = 0, food = 28, weighedToday = true } = {}) => {
  const s = copy(demo.demoState(store.migrate, 'x', now, 7919));
  s.body.weights = {};
  s.body.food = {};
  s.nutrition.diary = {};
  s.nutrition.burned = {};
  s.training.sessions = {};
  if (goal.mode === 'plan') s.nutrition.goal = goal;
  else Object.assign(s.nutrition.goal, goal);
  for (let i = 0; i < n; i++) if (i || weighedToday) s.body.weights[shiftDay(today, -i)] = Math.round((kg - (rate * i) / 7) * 100) / 100;
  for (let i = 1; i <= food; i++) {
    const d = shiftDay(today, -i);
    s.body.food[d] = { kcal: nutrition.foodTargets(s, d).kcal + off, protein: 100 };
  }
  return s;
};
const verdict = (...x) => planCheck.planCheck(personWith(...x), today);

let check;
test('how the weight is going, and what to do about it', () => {
  check = verdict(0.25, 73);
  assert.equal(check.title, 'On track');
  assert.equal(check.advice, 'Nothing to change.');
  assert.ok(/around/.test(check.when) && !/pace/.test(check.when));
  check = verdict(0.25, 73, { off: -400 });
  assert.equal(check.title, 'On track');
  assert.match(check.advice, /^Your weight is right/);
  check = verdict(0.05, 73);
  assert.equal(check.tone, 'close');
  assert.equal(check.title, 'A little slow');
  assert.match(check.advice, /needs more than the estimate/);
  assert.ok(check.fix >= 100 && check.fix <= 300, String(check.fix));
  assert.match(check.when, /^at this pace/);
  check = verdict(-0.2, 73);
  assert.equal(check.title, 'Going the wrong way');
  assert.equal(check.when, '', 'no date when it goes the other way');
  assert.equal(check.fix, 250);
  check = verdict(0.05, 73, { off: -300 });
  assert.match(check.advice, /under your goal/);
  check = verdict(0.6, 73, { off: 400 });
  assert.match(check.advice, /over your goal/);
  assert.equal(check.title, 'Too fast');
  check = verdict(0.05, 73, { food: 1 });
  assert.match(check.advice, /Log your food/);
  check = verdict(0.25, 73, { n: 3 });
  assert.equal(check.tone, 'unknown');
  assert.match(check.advice, /^Weigh in 3 more mornings/);
  assert.ok(!check.weigh);
  check = verdict(0.25, 73, { n: 6, weighedToday: false });
  assert.ok(check.weigh);
  assert.match(check.advice, /1 more morning /);
  check = verdict(0.9, 73, { goal: { set: shiftDay(today, -6) } });
  assert.equal(check.tone, 'unknown');
  assert.match(check.advice, /water/);
  check = verdict(0.0, 73, { goal: { aim: 'maintain', weekly: 0, goalKg: null } });
  assert.equal(check.title, 'On track');
  check = verdict(0.3, 73, { goal: { aim: 'maintain', weekly: 0, goalKg: null } });
  assert.equal(check.title, 'Drifting up');
  assert.match(check.advice, /less/);
});

test('nobody is told to eat under the least, and goals reached', () => {
  check = verdict(-0.02, 52, {
    goal: { aim: 'lose', weekly: -0.5, goalKg: 48, weightKg: 55, sex: 'female', heightCm: 158, age: 40, activity: 'sedentary' },
  });
  assert.match(check.advice, /Walk more/);
  check = verdict(0, 49, { goal: { aim: 'lose', weekly: -0.5, goalKg: 44, weightKg: 52, heightCm: 163 } });
  assert.equal(check.title, 'Time to hold');
  check = verdict(0, 77.1, { goal: { goalKg: 77 } });
  assert.equal(check.title, 'Goal reached');
  assert.match(check.advice, /77\.0 kg/);
});

test('the phases of the plan', () => {
  check = verdict(0.45, 73, { goal: { mode: 'plan' } });
  assert.equal(check.title, 'On track');
  assert.equal(check.own, null);
  check = verdict(0.1, 73, { goal: { mode: 'plan' } });
  assert.equal(check.title, 'Too slow');
  assert.ok(!/Eat about/.test(check.advice));
  {
    const s = personWith(0.45, 73, { goal: { mode: 'plan' } });
    const phases = planCheck.phaseBar(s, today);
    assert.deepEqual(
      phases.map((x) => x.key),
      ['build', 'cut', 'maintain'],
    );
    assert.ok(phases[0].part > 0 && phases[0].part < 1 && phases[1].part === 0);
    assert.match(planCheck.comingUp(s, today), /^Cut around 1 Mar/);
  }
  {
    const s = personWith(0.45, 73);
    s.nutrition.goal = null;
    assert.equal(planCheck.planCheck(s, today), null);
  }
});

test('the same trend, range and word as the weight chart, whatever the weights', () => {
  for (let i = 0; i < 300; i++) {
    const rate = (i % 60) / 40 - 0.75;
    const goal = i % 3 ? { weekly: [0.25, -0.5][i % 2], aim: ['gain', 'lose'][i % 2], goalKg: [90, 50][i % 2] } : { mode: 'plan' };
    const s = personWith(rate, 73, { goal, off: ((i * 37) % 500) - 250 });
    const own = nutrition.goalStatus(s, today);
    const trend = plan.trendStatus(s, today, own ? [own.weekly - 0.1, own.weekly + 0.1] : null);
    const check = planCheck.planCheck(s, today);
    if (check.tone !== 'unknown') assert.equal(check.tone, plan.rateTone(trend));
    assert.ok(
      check.title && check.advice && !/undefined|NaN|Infinity/.test(JSON.stringify([check.title, check.fact, check.advice, check.when])),
      JSON.stringify(check),
    );
  }
});

test('the made-up data has a trend from its first moment', () => {
  for (let i = 1; i < 6; i++) {
    const s = demo.demoState(store.migrate, 'x', now, i * 7919);
    assert.deepEqual(plan.trendStatus(s, today), plan.trendStatus(copy(s), today), 'demo trend');
  }
});

test('the one-tap correction of the calories', () => {
  let check = verdict(0.05, 73);
  assert.equal(check.fix, 200);
  check = verdict(-0.2, 73);
  assert.equal(check.fix, 250);
  check = verdict(0.6, 73);
  assert.equal(check.fix, -250);
  assert.ok(!('fix' in verdict(0.25, 73)));
  assert.equal(verdict(0.05, 73, { off: -300 }).fix, undefined);
  assert.equal(verdict(0.1, 73, { goal: { mode: 'plan' } }).fix, undefined);
  const state = personWith(0.05, 73);
  const was = nutrition.foodTargets(state, today);
  const wasBefore = nutrition.foodTargets(state, shiftDay(today, -1));
  const adjusted = copy(state);
  adjusted.nutrition.goal.adjusts = [{ day: today, kcal: 200 }];
  assert.equal(nutrition.foodTargets(adjusted, today).kcal, was.kcal + 200);
  assert.deepEqual(nutrition.foodTargets(adjusted, shiftDay(today, -1)), wasBefore, 'the days before keep theirs');
  assert.ok(nutrition.foodTargets(adjusted, today).protein > was.protein);
  const after = planCheck.planCheck(adjusted, today);
  assert.equal(after.tone, 'unknown');
  assert.match(after.advice, /two weeks/);
  assert.equal(after.fix, undefined);
  const later = personWith(0.05, 73);
  later.nutrition.goal.adjusts = [{ day: shiftDay(today, -20), kcal: 200 }];
  for (const d in later.body.food) later.body.food[d] = { kcal: nutrition.foodTargets(later, d).kcal, protein: 100 };
  const again = copy(later);
  assert.equal(planCheck.planCheck(again, today).fix, 200, 'and again two weeks later');
  // never under the least
  check = verdict(-0.02, 52, {
    goal: { aim: 'lose', weekly: -0.5, goalKg: 48, weightKg: 55, sex: 'female', heightCm: 158, age: 40, activity: 'sedentary' },
  });
  assert.equal(check.fix, undefined);
});
