/** Protects the sheets of the food diary: what they open with, what they save, and a slow answer that comes after you moved on. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const today = '2026-12-25';
setNow(today, '15:00');
const person = demoPerson(createApp(), today);

/** Opens the content of a sheet, with hooks that remember. `find(label)` is what has that label or text on it, drawn as it is now. */
function openSheet(file, props, { state = person, actions = {}, mocks = {} } = {}) {
  const kept = [];
  let at = 0;
  const keep = (first) => {
    const i = at++;
    if (!(i in kept)) kept[i] = first();
    return i;
  };
  const useState = (first) => {
    const i = keep(() => (typeof first === 'function' ? first() : first));
    return [kept[i], (next) => (kept[i] = typeof next === 'function' ? next(kept[i]) : next)];
  };
  const useRef = (value) => kept[keep(() => ({ current: value }))];
  const useNow = () => new Date();
  const app = createApp({
    mocks: { react: { useState, useRef }, './now': { useNow }, './store': { useStore: () => ({ state, ...actions }) }, ...mocks },
  });
  const sheet = app.feature(file).default ?? app.feature(file).EntrySheet;
  const body = sheet(props).props.children.find(Boolean);
  kept.length = 0; // what the sheet itself remembers isn't its content's
  const draw = () => {
    at = 0;
    const all = [];
    const walk = (node) => {
      if (!node?.props) return;
      all.push(node);
      for (const inside of [node.props.header, ...node.props.children]) walk(inside);
    };
    walk(body.type(body.props));
    return all;
  };
  const says = ({ props: p }, label) => p.label === label || p.title === label || p.accessibilityLabel === label || p.children?.includes(label);
  return {
    find: (label) => draw().find((node) => says(node, label))?.props,
    texts: () => draw().flatMap((node) => node.props.children.filter((x) => typeof x === 'string' || typeof x === 'number')),
  };
}
const entry = (x) => ({ id: 'e', name: 'Food', meal: 'lunch', at: '13:00', servings: 1, kcal: 100, protein: 5, carbs: 10, fat: 3, ...x });
const editing = (food, saved = []) =>
  openSheet('diarySheets', { entry: food, day: today, today, oldest: '2026-10-25', onClose() {} }, { actions: { updateDiary: (...x) => saved.push(x) } });

test('a drink is in millilitres in the diary too, not in grams', () => {
  const { amountText } = createApp().feature('nutrition');
  assert.equal(amountText(entry({ serving: '250 ml', grams: 250, servings: 2 })), '500 ml');
  assert.equal(amountText(entry({ serving: '1 slice (35 g)', grams: 35, servings: 2 })), '70 g');
  assert.equal(amountText(entry({ serving: '1 medium', servings: 1.5 })), '1.5 × 1 medium');
  assert.equal(amountText(entry({ serving: '' })), '');
  assert.ok(editing(entry({ serving: '250 ml', grams: 250 })).texts().includes('ml'));
});

test('saving an entry without touching its amount leaves its numbers as they were', () => {
  const { entryTotals } = createApp().feature('nutrition');
  const foods = [
    entry({ serving: '1 slice (35 g)', grams: 35, servings: 1.5, kcal: 385, protein: 9.3 }),
    entry({ serving: '3.4 g', grams: 3.4, kcal: 340 }),
    entry({ serving: '0.4 g', grams: 0.4, kcal: 4 }),
    entry({ serving: '', kcal: 650, protein: 32.4, carbs: 60.4, fat: 20.4 }),
  ];
  for (const food of foods) {
    const saved = [];
    editing(food, saved).find('Save').onPress();
    assert.equal(saved.length, 1, food.serving);
    assert.deepEqual(entryTotals({ ...food, ...saved[0][2] }), entryTotals(food), food.serving);
  }
});
