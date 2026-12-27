/** Protects what the year's plan asks for each day: calories and protein from your weight, what you really burn, and the least that is healthy. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const plans = feature('plan');
const { shiftDay } = dates;
const near = (is, want) => assert.ok(Math.abs(is - want) < 1e-9, `${is} vs ${want}`);
setNow('2026-12-23');

test('protein follows the weight the phase started with', () => {
  const stateWith = (w) => ({ plan: { ...plans.DEFAULT_PLAN }, body: { weights: w, food: {}, inbody: [] } });
  const protein = (w, d) => plans.dayTargets(stateWith(w), d).protein;
  assert.equal(protein({ '2026-12-22': 80 }, '2026-12-23'), 176, 'installed late');
  assert.equal(protein({ '2026-12-22': 80 }, '2026-12-15'), 154, 'no future weights');
  assert.equal(protein({}, '2026-12-23'), 154);
  assert.equal(protein({ '2026-12-02': 75, '2026-12-22': 80 }, '2026-12-23'), 165, 'phase start wins');
  assert.equal(protein({ '2026-12-04': 75 }, '2026-12-02'), 165);
  assert.equal(protein({ '2026-12-22': 80, '2027-01-20': 84 }, '2027-01-21'), 176, 'steady through the phase');
  assert.equal(
    protein({ '2027-02-10': 84 }, '2027-03-20'),
    Math.round(plans.dayTargets(stateWith({}), '2027-03-20').info.proteinPerKg * 84),
    'last before the cut',
  );
});

test('the calories change when the scale and the food agree that they should', () => {
  const targetsAfter = (days, kg, kcal, t, first = '2026-12-01') => {
    const weights = {};
    const food = {};
    for (let i = 0; i < days; i++) {
      const d = shiftDay(first, i);
      weights[d] = 78 + (kg * i) / 7;
      const k = kcal(i);
      if (k) food[d] = { kcal: k };
    }
    return plans.dayTargets(
      { plan: { ...plans.DEFAULT_PLAN }, body: { weights: weights, food: food, inbody: [] } },
      t || shiftDay(first, days),
    );
  };
  let targets = targetsAfter(60, 0.1, () => 2350);
  assert.equal(targets.kcal <= 3100 + 0, true, 'no runaway: ' + targets.kcal);
  assert.deepEqual([targets.changes.length, targets.held?.eaten], [0, 2350]);
  const kept = targets.kcal;
  targets = targetsAfter(24, 0.1, () => kept);
  assert.equal(targets.changes.length > 0, true);
  assert.equal(targets.kcal > kept, true, 'eating it and still slow: more');
  assert.equal(targets.held, null);
  targets = targetsAfter(24, 0.1, () => 0);
  assert.equal(targets.changes.length > 0, true, 'nothing logged: the scale decides');
  targets = targetsAfter(24, 0.45, () => 2350);
  assert.deepEqual([targets.changes.length, targets.held], [0, null], 'on track: nothing');
  targets = targetsAfter(24, 1.2, () => kept + 600);
  assert.equal(targets.changes.length, 0);
  assert.equal(targets.held.eaten, kept + 600, 'gaining fast by eating over it');
  targets = targetsAfter(24, 1.2, () => kept);
  assert.equal(targets.kcal < kept, true);
});

test('what you burn, measured from food and weight, without the days half logged', () => {
  const today = '2027-01-20';
  const stateWith = (kcal, kg = 0) => {
    const weights = {};
    const food = {};
    for (let i = 1; i <= 28; i++) {
      const d = shiftDay(today, -i);
      weights[d] = 78 - (kg * i) / 7;
      const k = kcal(i);
      if (k) food[d] = { kcal: k };
    }
    return { plan: { ...plans.DEFAULT_PLAN }, body: { weights: weights, food: food, inbody: [] } };
  };
  const burned = (...x) => plans.measuredMaintenance(stateWith(...x), today);
  assert.equal(burned(() => 2500).value, 2500);
  assert.equal(burned((i) => (i % 5 === 0 ? 400 : 2500)).value, 2500, 'breakfast only');
  assert.equal(burned((i) => (i % 5 === 0 ? 400 : 2500)).foodDays, 23);
  assert.equal(burned((i) => (i % 2 ? 2200 : 2800)).value, 2500, 'normal ups and downs stay');
  assert.equal(burned((i) => (i % 7 === 0 ? 1500 : 2500)).foodDays, 28, 'a light day stays');
  assert.equal(
    burned(() => 700),
    null,
    'nobody lives on this',
  );
  assert.equal(
    burned(() => 6000),
    null,
  );
  assert.equal(
    burned((i) => (i % 3 === 0 ? 0 : 2500)),
    null,
    'too few days',
  );
  assert.ok(Math.abs(burned(() => 2500, 0.3).value - (2500 - (0.3 * 7700) / 7)) <= 10);
});

test('a half-logged day stays out of the averages you see', () => {
  const sunday = '2026-12-20';
  const ago = (i) => dates.shiftDay(sunday, -i);
  const food = {};
  [2800, 2900, 400, 3000, 2700, 2850, 2950].forEach((k, i) => {
    food[ago(i)] = { kcal: k, protein: 100 };
  });
  assert.deepEqual(plans.wholeDays({ food }, Object.keys(food)).length, 6);
  assert.deepEqual(plans.wholeDays({ food }, []), []);
  assert.equal(plans.wholeDays({ food: { x: { kcal: 500 } } }, ['x']).length, 1);
  const state = {
    ...fullState(app),
    program: { ...fullState(app).program, startDay: '2026-10-01' },
    body: { ...fullState(app).body, food },
  };
  const week = feature('foodStats').foodWeek(state, dates.shiftDay(sunday, 1));
  assert.equal(week.whole, 6);
  assert.equal(Math.round(week.avg), Math.round((2800 + 2900 + 3000 + 2700 + 2850 + 2950) / 6));
});

test('body scans: fat and lean, their order and when the next one is', () => {
  let change = plans.bodyChange({ weight: 80, fatPct: 20 }, { weight: 83, fatPct: 20 });
  near(change.fat, 0.6);
  near(change.lean, 2.4);
  change = plans.bodyChange({ weight: 80, fatPct: 20 }, { weight: 75, fatPct: 15 });
  near(change.fat, -4.75);
  near(change.lean, -0.25);
  const state = {
    body: {
      inbody: [
        { day: '2026-12-20', weight: 80, fatPct: 15 },
        { day: '2026-12-01', weight: 79, fatPct: 15 },
      ],
    },
  };
  assert.deepEqual(
    plans.allInbody(state).map((x) => x.day),
    ['2026-12-01', '2026-12-20'],
  );
  assert.equal(state.body.inbody[0].day, '2026-12-20', 'not sorted in place');
  assert.equal(plans.nextInbody(state, '2026-12-23').due, '2027-01-03');
  assert.deepEqual(plans.allInbody({ body: {} }), []);
});

test('the word for a pace', () => {
  const word = (rate, lo, hi) => plans.paceWord({ rate, range: [lo, hi], status: rate > hi ? 'high' : rate < lo ? 'low' : 'ok' });
  const cases = [
    [0.45, 0.4, 0.5, '✓'],
    [0.1, 0.4, 0.5, 'too slow'],
    [0.9, 0.4, 0.5, 'too fast'],
    [-0.2, 0.4, 0.5, 'wrong way'],
    [-0.6, -0.7, -0.5, '✓'],
    [-0.2, -0.7, -0.5, 'too slow'],
    [-1.2, -0.7, -0.5, 'too fast'],
    [0.3, -0.7, -0.5, 'wrong way'],
    [0, -0.1, 0.1, '✓'],
    [0.3, -0.1, 0.1, 'gaining'],
    [-0.3, -0.1, 0.1, 'losing'],
    [0, 0.4, 0.5, 'too slow'],
    [0, -0.7, -0.5, 'too slow'],
    [-0.2, 0, 0.2, 'wrong way'],
    [0.3, -0.2, 0, 'wrong way'],
    [-0.3, -0.2, 0, 'too fast'],
    [0.5, -0.05, 0.3, 'too fast'],
    [-0.2, -0.05, 0.3, 'wrong way'],
    [-0.5, -0.3, 0.05, 'too fast'],
    [0.2, -0.3, 0.05, 'wrong way'],
  ];
  for (const [rate, lo, hi, want] of cases) assert.equal(word(rate, lo, hi), want, [rate, lo, hi].join());
  assert.equal(plans.paceWord({ rate: null, status: 'unknown', range: [0, 1] }), '');
});

test('when the weight never moves the target stops at what is safe', () => {
  const targetsOver = (kg, maint, log, cut, trend = 0, from = '2026-12-01', n = 24, extra = {}) => {
    const state = store.migrate({ ...store.makeDefaultState() });
    state.plan = {
      ...state.plan,
      firstStart: '2026-09-01',
      startWeight: kg,
      maintenance: maint,
      cutStarts: cut ? { '2026/27': from } : {},
      ...extra,
    };
    let weights = {};
    let food = {};
    const out = [];
    for (let i = -30; i < n * 7; i++) {
      const day = dates.dayKey(dates.addDays(dates.parseDay(from), i));
      weights = { ...weights, [day]: kg + (trend * Math.max(0, i)) / 7 + (i % 2) * 0.1 };
      state.body = { ...state.body, weights, food };
      const targets = plans.dayTargets(state, day);
      if (log) food = { ...food, [day]: { kcal: targets.kcal, protein: 150 } };
      if (i >= 0 && i % 7 === 0) out.push(targets.kcal);
    }
    return out;
  };
  const cases = {
    'cut, weight stuck, all logged as asked': targetsOver(75, 2600, true, true),
    'cut, weight stuck, food not logged': targetsOver(75, 2600, false, true),
    'light person': targetsOver(50, 1900, true, true),
    'build, weight stuck, logged': targetsOver(75, 2600, true, false, 0, '2026-09-01'),
    'build, not logged': targetsOver(75, 2600, false, false, 0, '2026-09-01'),
  };
  assert.ok(Math.min(...cases['cut, weight stuck, all logged as asked']) >= 1500);
  assert.ok(Math.min(...cases['cut, weight stuck, food not logged']) >= 1500);
  assert.ok(Math.min(...cases['light person']) >= 1200);
});

test('the weekly average and the closest weigh-in equal a plain walk through the days', () => {
  const firstDay = '2026-01-01';
  const day = (n) => dates.shiftDay(firstDay, n);
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const weights = {};
  for (let i = 0; i < 300; i++) if (next() < 0.6) weights[day(i)] = 80 + next() * 3;
  const body = { weights, food: {}, inbody: [] };
  const averageByHand = (day) => {
    const from = dates.shiftDay(day, -6);
    const v = Object.entries(weights)
      .filter(([k]) => k >= from && k <= day)
      .map(([, kg]) => kg);
    return v.length ? { kg: v.reduce((x, y) => x + y, 0) / v.length, count: v.length } : null;
  };
  for (let i = -10; i < 320; i++) {
    const is = plans.weekAverage(body, day(i));
    const want = averageByHand(day(i));
    if (!want) assert.equal(is, null);
    else {
      assert.equal(is.count, want.count);
      assert.ok(Math.abs(is.kg - want.kg) < 1e-9);
    }
  }
  assert.equal(plans.weekAverage({ ...body, weights: {} }, day(5)), null);
  assert.equal(plans.weekAverage({ ...body, weights: { [day(5)]: 70 } }, day(5)).kg, 70, 'new weights, new average');
  // the weigh-in closest to a day, as it was worked out before
  {
    const nearestByHand = (state, day, until = day) => {
      const days = Object.keys(state.body.weights).sort();
      let best = null;
      for (const k of days) {
        const d = Math.abs(dates.daysBetween(k, day));
        if (d <= 7 && (!best || d < best.d)) best = { d, k };
      }
      const f = best?.k ?? days.find((k) => k > day && k <= until) ?? days.filter((k) => k < day && dates.daysBetween(k, day) <= 60).pop();
      return f ? state.body.weights[f] : state.plan.startWeight;
    };
    for (let round = 0; round < 40; round++) {
      const some = {};
      for (let i = 0; i < 300; i++) if (next() < [0.6, 0.05, 0.01][round % 3]) some[day(i)] = 60 + i * 0.1;
      const state = { body: { weights: some }, plan: { startWeight: 1 } };
      for (let i = -70; i < 370; i += 3)
        for (const u of [undefined, day(i + 50), day(i - 9)])
          assert.equal(plans.weightNear(state, day(i), u), nearestByHand(state, day(i), u), `${i} ${u}`);
    }
  }
});

test('the cut of the plan stops at the lightest healthy weight', () => {
  const inThePlan = (kg, plan = {}, food = 1800) => {
    const weights = {};
    const eaten = {};
    for (let i = 0; i < 60; i++) {
      const d = dates.shiftDay('2027-05-26', -i);
      weights[d] = kg;
      eaten[d] = { kcal: food, protein: 120 };
    }
    return {
      ...fullState(app),
      plan: { ...plans.DEFAULT_PLAN, heightCm: 180, sex: 'male', ...plan },
      body: { ...fullState(app).body, weights, food: eaten },
      nutrition: { ...fullState(app).nutrition, goal: { mode: 'plan' } },
    };
  };
  const today = '2027-05-26';
  let s1 = inThePlan(70);
  let targets = plans.dayTargets(s1, today);
  const inCut = targets.info.adjust < 0;
  if (!inCut) throw new Error('not in a cut on ' + today + ': ' + targets.phase.key);
  assert.equal(targets.lightest, false);
  targets = plans.dayTargets(inThePlan(59.5), today);
  assert.equal(targets.lightest, true);
  assert.equal(targets.held, null);
  const maintenance = plans.maintenanceOn(inThePlan(59.5), '2027-05-24').value;
  assert.ok(targets.kcal >= Math.round(maintenance / 10) * 10);
  assert.deepEqual(plans.trendStatus(inThePlan(59.5), today).range, plans.PHASE_INFO.maintain.range);
  assert.equal(plans.trendStatus(inThePlan(59.5), today).status, 'ok');
  assert.deepEqual(plans.trendStatus(inThePlan(70), today).range, plans.PHASE_INFO.cut.range);
  assert.equal(plans.dayTargets(inThePlan(50, { heightCm: plans.DEFAULT_PLAN.heightCm }), today).lightest, false); // the default height isn't yours
  assert.equal(plans.dayTargets(inThePlan(50), '2026-11-15').lightest, false); // building
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => plans.dayTargets(inThePlan(59.5), dates.shiftDay('2027-05-17', i)).kcal);
  assert.equal(new Set(week).size, 1); // steady all week
});
