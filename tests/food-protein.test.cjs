/** Protects the protein still missing: foods that really cover it, said by the alter once a day and never on a hard one. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature } = app;
const { proteinFoods } = feature('food');
const proteinLine = feature('proteinLine');
const { habitLines } = feature('habitLines');
const alterLines = feature('alterLines');
const nutrition = feature('nutrition');

const today = '2026-12-25';
const person = demoPerson(app, today);
const at = (t) => setNow(today, t);
const havingEaten = (kcal, protein, x = {}) => ({
  ...person,
  badDays: {},
  vacations: [],
  ...x,
  nutrition: {
    ...person.nutrition,
    done: {},
    diary: {
      ...person.nutrition.diary,
      [today]: kcal
        ? [{ id: 'x', meal: 'lunch', at: '13:30', name: 'almoço', serving: '', servings: 1, kcal, protein, carbs: 126, fat: 60 }]
        : [],
    },
    ...(x.nutrition || {}),
  },
  body: { ...person.body, food: { ...person.body.food, [today]: kcal ? { kcal, protein } : undefined } },
});
const target = nutrition.foodTargets(person, today).protein;
const state = havingEaten(1410, target - 32);
test('the foods it names cover what is missing without going over the calories', () => {
  assert.deepEqual(proteinFoods(0), { foods: [], covers: false });
  assert.deepEqual(proteinFoods(32).foods.length, 2);
  assert.ok(proteinFoods(32).covers);
  const proteinIn = { scoop: 24, chicken: 0.31, skyr: 0.11, tuna: 26, egg: 6.5, milk: 0.034 };
  const kcalIn = { scoop: 120, chicken: 1.66, skyr: 0.63, tuna: 120, egg: 75, milk: 0.64 };
  const amountOf = (t, m) => {
    const k = Object.keys(m).find((k) => t.includes(k));
    return parseFloat(t) * m[k];
  };
  for (let left = 1; left <= 260; left++)
    for (const kcalLeft of [-200, 0, 50, 120, 300, 700, Infinity]) {
      const answer = proteinFoods(left, { kcalLeft });
      for (const f of answer.foods) {
        assert.ok(amountOf(f, kcalIn) <= kcalLeft + 1e-6, f);
        if (answer.covers) assert.ok(amountOf(f, proteinIn) >= left - 6, left + ' ' + f);
      }
      if (kcalLeft < 60) assert.equal(answer.foods.length, 0);
      if (!answer.covers) assert.ok(answer.foods.length <= 1);
    }
  assert.match(proteinFoods(32, { recent: [{ name: 'Ovos mexidos' }] }).foods[0], /egg/);
  assert.match(proteinFoods(24, { recent: [{ name: 'Atum em lata' }] }).foods[0], /tuna/);
});

test('it is said only when there is something to say', () => {
  delete person.demo;

  const now = proteinLine.proteinNow(state, at('18:08'));
  assert.equal(now.left, 32);
  assert.ok(now.lines.every((l) => !/undefined|NaN|Infinity/.test(l)));
  const moment = proteinLine.proteinMoment(state, at('18:08'));
  assert.equal(moment.text, now.lines[0]);
  assert.equal(proteinLine.proteinMoment(state, at('14:00')), null);
  assert.equal(proteinLine.proteinMoment(havingEaten(1410, target - 5), at('18:08')), null);
  assert.equal(proteinLine.proteinNow(havingEaten(1410, target + 1), at('18:08')), null);
  assert.equal(proteinLine.proteinNow(havingEaten(0, 0), at('18:08')), null);
  assert.equal(proteinLine.proteinNow({ ...state, nutrition: { ...state.nutrition, goal: null } }, at('18:08')), null);
  assert.equal(proteinLine.proteinNow({ ...state, nutrition: { ...state.nutrition, done: { [today]: true } } }, at('18:08')), null);
});

test('once a day by itself, never on a hard day or asleep', () => {
  const heard = {};
  const one = alterLines.pickLine(state, at('18:08'), 8, null, 0.5, { heard });
  const seen = [one.text];
  let last = one;
  heard[one.line] = today;
  for (let i = 0; i < 12; i++) {
    last = alterLines.pickLine(state, at('18:09'), 8, last, (i * 0.37) % 1, { heard });
    heard[last.line] = today;
    seen.push(last.text);
  }
  const again = alterLines.pickLine(state, at('19:30'), 8, null, 0.5, { heard });
  assert.notEqual(again.line, 'protein:' + today);
  assert.ok(
    !/protein:/.test(
      alterLines.pickLine(havingEaten(1410, target - 32, { badDays: { [today]: true } }), at('18:08'), 8, null, 0.5, { heard: {} }).line,
    ),
  );
  for (const name of ['Protein', 'Macros']) {
    const l = habitLines(state, { id: 'p', name }, at('18:08'));
    assert.ok(
      l.some((x) => x.includes('32 g of protein to go')),
      name,
    );
    assert.ok(!l.some((x) => /shake/.test(x)));
  }
  const source = readSource('src/features/CaloriesView.js');
  assert.ok(!/protein to go|proteinSuggestions/.test(source));
});

test('without a goal no amount of protein is asked for', () => {
  const nobody = { nutrition: {}, body: { weights: {}, food: {}, inbody: [] }, plan: feature('plan').DEFAULT_PLAN };
  assert.equal(nutrition.foodTargets(nobody, today).protein, Infinity);
});
