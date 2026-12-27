/** Protects what the money, streak and food widgets say, and where a tap on them opens the app. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, hasFile } = require('./harness.cjs');

if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const app = createApp();
const { feature } = app;
const widgetData = feature('widgetData');
const nutrition = feature('nutrition');
const { DEFAULT_PLAN, EMPTY_BODY } = feature('plan');
const { MACRO } = feature('diarySheets');
setNow('2026-12-23');

test('a tap opens the right page', () => {
  const links = feature('links');
  const seen = [];
  links.onTap('shell', (x) => seen.push('shell ' + x));
  links.onTap('diary', (x) => seen.push('diary ' + x));
  assert.ok(links.openWidgetLink('alterrebirth://widget/spend'));
  assert.ok(links.openWidgetLink('alterrebirth://widget/scan'));
  assert.ok(!links.openWidgetLink('alterrebirth://spend?amount=3&place=x'));
  assert.ok(!links.openWidgetLink('alterrebirth://widget/nope'));
  assert.deepEqual(seen, ['shell spend', 'shell scan', 'diary scan']);
  assert.equal(links.tabFor('spend'), 'money');
  assert.equal(links.tabFor('workout'), 'train');
});

test('the money and the streak', () => {
  const today = '2026-12-23';
  const h = (id, name) => ({ id, name, emoji: 'x', xp: 10 });
  const person = {
    habits: [h('g', 'Gym'), h('c', 'Cardio'), h('m', 'Meditate')],
    completions: {},
    parts: {},
    journal: {},
    vacations: [],
    badDays: {},
    plan: { ...DEFAULT_PLAN },
    program: {
      startDay: '2026-12-01',
      judgeFrom: '2026-12-01',
      coreIds: ['g', 'c'],
      coreHistory: [{ from: '2026-12-01', ids: ['g', 'c'] }],
    },
    archivedHabits: [],
    training: { sessions: {} },
    focus: {},
    social: { log: [] },
    money: {
      log: [{ id: '1', day: today, amount: 4, cat: 'food' }],
      noSpend: {},
      budget: 310,
      income: null,
      subs: [],
      goals: [],
      wishes: [],
    },
  };
  const moneyShown = widgetData.moneyProps(person, today);
  assert.ok(widgetData.moneyProps(person, '2026-12-24').title);
  assert.ok(widgetData.moneyProps({ ...person, money: { ...person.money, budget: null } }, today).title);
  assert.ok(
    widgetData.moneyProps({ ...person, money: { ...person.money, log: [{ id: '1', day: today, amount: 400, cat: 'food' }] } }, today).title,
  );
  assert.equal(moneyShown.title, 'SAFE TO SPEND');
  assert.ok(moneyShown.progress > 0 && moneyShown.progress < 1);
  person.completions = { '2026-12-21': ['g', 'c'], '2026-12-22': ['g', 'c'], [today]: ['g'] };
  let streakShown = widgetData.streakProps(person, today, today);
  assert.deepEqual([streakShown.streak, streakShown.done, streakShown.total, streakShown.line], [2, 1, 2, '1 to a perfect day']);
  streakShown = widgetData.streakProps(person, '2026-12-24', today);
  assert.deepEqual([streakShown.streak, streakShown.done], [0, 0]);
  person.completions[today] = ['g', 'c'];
  streakShown = widgetData.streakProps({ ...person }, today, today);
  assert.deepEqual([streakShown.streak, streakShown.line], [3, 'Perfect day ✓']);
  streakShown = widgetData.streakProps({ ...person }, '2026-12-24', today);
  assert.deepEqual([streakShown.streak, streakShown.done], [3, 0]);
  for (const v of Object.values({ ...moneyShown, ...streakShown })) assert.ok(v !== null && v !== undefined);
});

test('the calories of the day', () => {
  const { todayProps } = widgetData;
  const eaten = (goal, kcal) => ({
    plan: DEFAULT_PLAN,
    body: { ...EMPTY_BODY },
    training: { sessions: {} },
    nutrition: {
      ...nutrition.EMPTY_NUTRITION,
      goal,
      diary: {
        '2026-12-23': kcal ? [{ id: 'a', name: 'x', serving: '1', kcal, protein: 40, carbs: 10, fat: 5, servings: 1, meal: 'lunch' }] : [],
      },
    },
  });
  let shown = todayProps(eaten(null, 395), '2026-12-23');
  assert.equal(shown.figure, '395');
  assert.equal(shown.caption, 'kcal eaten');
  assert.equal(shown.progress, 0);
  assert.equal(shown.color, MACRO.k);
  assert.equal(shown.macros[0].amount, '40 g');
  assert.equal(shown.macros[0].progress, 0);
  shown = todayProps(eaten(null, 0), '2026-12-23');
  assert.equal(shown.figure, '0');
  assert.ok(!JSON.stringify(shown).includes('null'));
  shown = todayProps(eaten({ mode: 'plan' }, 395), '2026-12-23');
  assert.equal(shown.caption, 'kcal left');
  assert.ok(shown.progress > 0 && shown.progress < 1);
  assert.ok(/ \/ /.test(shown.macros[0].amount));
  shown = todayProps(eaten({ mode: 'plan' }, 9000), '2026-12-23');
  assert.equal(shown.caption, 'kcal over');
  assert.equal(shown.color, MACRO.over);
});
