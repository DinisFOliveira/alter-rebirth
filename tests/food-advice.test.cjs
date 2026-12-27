/** Protects that the app says one thing about food: the plan check, the tip of the week and Balance never contradict each other. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const planCheck = feature('planCheck');
const foodStats = feature('foodStats');
const { balance } = feature('balance');
const { shiftDay } = dates;
const today = '2026-12-25';
setNow(today, '15:00');
const demo = demoPerson(app);
setNow(today, '15:00');

let clash = 0;
let mixes = 0;

test('the plan check and the tip of the week agree', () => {
  for (const perWeek of [-1, -0.6, -0.3, 0, 0.2, 0.4, 0.7, 1, 1.4])
    for (const factor of [0.7, 0.85, 1, 1.15, 1.3]) {
      const weights = {};
      for (let i = 60; i >= 0; i--) weights[shiftDay(today, -i)] = Math.round((75 - (perWeek * i) / 7) * 10) / 10;
      const diary = Object.fromEntries(
        Object.entries(demo.nutrition.diary).map(([d, l]) => [d, l.map((e) => ({ ...e, servings: e.servings * factor }))]),
      );
      const food = Object.fromEntries(
        Object.entries(demo.body.food).map(([d, x]) => [
          d,
          { ...x, kcal: Math.round(x.kcal * factor), protein: Math.round(x.protein * factor) },
        ]),
      );
      const person = { ...demo, body: { ...demo.body, weights, food }, nutrition: { ...demo.nutrition, diary } };
      const check = planCheck.planCheck(person, today);
      const tip = foodStats.weekTip(person, today, foodStats.foodWeek(person, today), planCheck.eatsEnough(person, today, check));
      mixes++;
      const more = /covers it|room for/.test(tip) && !/protein is/.test(tip);
      if (check && (check.dir === -1 || check.tone === 'good') && more) {
        clash++;
      }
      if (/You eat what you planned/.test(check?.advice || '') && Math.abs(foodStats.foodWeek(person, today).diff) > 400) {
        clash++;
      }
    }
  assert.equal(clash, 0);
  assert.equal(mixes, 45);
});

test('balance never says "food" while the scale says you eat enough', () => {
  {
    // Balance never says "food" while the scale says you eat enough, for somebody who reaches the protein
    let mixes = 0;
    let bad = 0;
    for (const perWeek of [0, 0.2, 0.3, 0.45, 0.7])
      for (const factor of [0.75, 0.82, 0.9]) {
        const weights = {};
        for (let i = 60; i >= 0; i--) weights[shiftDay(today, -i)] = Math.round((75 - (perWeek * i) / 7) * 10) / 10;
        const food = Object.fromEntries(
          Object.entries(demo.body.food).map(([d, x]) => [
            d,
            { ...x, kcal: Math.round(feature('nutrition').kcalGoal(demo, d) * factor), protein: 200 },
          ]),
        );
        const person = { ...demo, body: { ...demo.body, weights, food } };
        if (!planCheck.eatsEnough(person, today)) continue;
        mixes++;
        const areas = balance(person, today);
        const foodArea = areas.areas.find((x) => x.key === 'food');
        const logged = [1, 2, 3, 4, 5, 6].filter((i) => food[shiftDay(today, -i)]?.kcal).length / 6;
        if (foodArea.part < logged - 0.01 || (areas.weakest?.key === 'food' && areas.weakest.level === 'low')) {
          bad++;
        }
      }
    assert.ok(mixes > 3);
    assert.equal(bad, 0);
  }
});

test('1100 kcal a day is never "enough"', () => {
  {
    // losing at the pace asked on 1100 kcal a day is never "enough"
    const weights = {};
    for (let i = 60; i >= 0; i--) weights[shiftDay(today, -i)] = Math.round((75 + (0.5 * i) / 7) * 10) / 10;
    const eating = (k) => ({
      ...demo,
      plan: { ...demo.plan },
      nutrition: {
        ...demo.nutrition,
        goal: {
          ...(demo.nutrition.goal || {}),
          mode: 'custom',
          aim: 'lose',
          weekly: -0.5,
          sex: 'male',
          weightKg: 75,
          heightCm: 175,
          age: 25,
          activity: 'light',
          goalKg: 70,
          set: undefined,
        },
      },
      body: { ...demo.body, weights, food: Object.fromEntries(Object.keys(demo.body.food).map((d) => [d, { kcal: k, protein: 150 }])) },
    });
    const tooLow = eating(1100);
    assert.equal(planCheck.eatsEnough(tooLow, today), false);
  }
});
