/** Protects one habit under two names: which names mean the same, that the second is never added, and that joining two loses nothing and can be undone. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, open, state, store } = app;
const sameHabit = feature('sameHabit');
const { HABIT_GROUPS } = feature('habitPresets');
setNow('2026-12-23');
const today = '2026-12-23';
open(store.makeDefaultState());

const same = (x, y) =>
  assert.equal(sameHabit.sameKey(x), sameHabit.sameKey(y), x + ' / ' + y + ': ' + sameHabit.sameKey(x) + ' | ' + sameHabit.sameKey(y));
const different = (x, y) => assert.notEqual(sameHabit.sameKey(x), sameHabit.sameKey(y), x + ' / ' + y);

test('no two ready-made habits are taken for one, whatever they were called', () => {
  const all = HABIT_GROUPS.flatMap((g) => g.habits).map((h) => h[0]);
  {
    const by = {};
    for (const n of all) {
      const k = sameHabit.sameKey(n);
      assert.ok(k && !by[k], n + ' = ' + by[k]);
      by[k] = n;
    }
  }
  for (const g of HABIT_GROUPS) for (const [n, , , o] of g.habits) if (o && o.was) for (const twins of [o.was].flat()) same(n, twins);
  same('10,000 steps', '10k steps');
  same('10,000 steps', '10 000 steps');
  same('10,000 steps', 'Walk 10k steps');
  same('10,000 steps', '8k steps');
  same('10,000 steps', '10.000 Steps 🚶'.replace(' 🚶', ''));
  same('3L of water', '2L water');
  same('3L of water', 'Drink water');
  same('3L of water', 'Drink 8 glasses of water');
  different('3L of water', 'Water the plants');
  same('Gym', 'Workout');
  same('Gym', 'Go to the gym');
  same('Gym', 'Gym 4x');
  different('Gym', 'Wash gym clothes');
  same('Read', 'Reading 20 minutes');
  same('Read', 'Read 10 pages');
  different('Read', 'Read the news');
  same('Creatine', 'Creatine 5g');
  same('Protein', 'Hit protein goal');
  same('Protein', '150g of protein');
  different('Protein', 'Protein every meal');
  different('Protein', 'Bedtime protein');
  same('Sleep 7+ h', 'Sleep 8 hours');
  same('Sleep 7+ h', '7-8h of sleep');
  different('Sleep 7+ h', 'Sleep schedule');
  same('Meditate', 'Meditation 10 min');
  different('Shower', 'Cold shower');
  different('Brush teeth', 'Brush teeth at night');
  different('Stretch', 'Evening stretch');
  different('Skincare', 'Morning skincare');
  different('Vitamins', 'Vitamin D');
  same('Log food', 'Track calories');
  same('Weigh in', 'Weigh myself');
  different('跑步', '阅读');
  assert.ok(sameHabit.sameKey('跑步'));
  assert.ok(sameHabit.sameKey('5'));
  assert.ok(sameHabit.sameKey('Daily'));
  assert.equal(typeof sameHabit.sameKey(''), 'string');
});

test('the second one is never added; joining two loses nothing and can be undone', () => {
  const names = () => state().habits.map((h) => h.name);
  const idOf = (n) => state().habits.find((h) => h.name === n).id;
  open().addHabits([
    { name: '10k steps', emoji: '🥾', stat: 'body' },
    { name: 'Read', emoji: '📖', stat: 'mind' },
  ]);
  open().addHabits([
    { name: '10,000 steps', emoji: '🚶', stat: 'body' },
    { name: 'Read 20 min', emoji: '📖', stat: 'mind' },
    { name: 'Creatine', emoji: '🥤', stat: 'body' },
    { name: 'Creatine 5g', emoji: '🥤', stat: 'body' },
  ]);
  assert.deepEqual(names(), ['Steps', 'Read', 'Creatine']);
  assert.equal(state().habits[0].goal, 10000);
  assert.equal(sameHabit.twins(state()), null);
  // two there already, from an older version: 10k steps is a core one
  const ago = (n) => dates.shiftDay(today, -n);
  const older = { id: 'pre', name: '10,000 steps', emoji: '🚶', stat: 'body', cheered: 7 };
  const core = idOf('Steps');
  open({ ...state(), habits: state().habits.map((h) => (h.id === core ? { ...h, name: '10k steps', goal: undefined } : h)) });
  const before = {
    ...state(),
    habits: [older, ...state().habits],
    completions: { [ago(3)]: ['pre'], [ago(2)]: ['pre', core, 'z'], [ago(1)]: [core], [ago(4)]: ['z'] },
    tickedAt: { [ago(3)]: { pre: '18:00' }, [ago(2)]: { pre: '18:00', [core]: '19:00' } },
    badDays: { [ago(3)]: { ids: ['pre'] }, [ago(2)]: true },
    habitTimers: { pre: { day: today, total: 1, left: 1, endsAt: 0 } },
    program: {
      ...state().program,
      coreIds: [core],
      coreHistory: [
        { from: ago(9), ids: ['pre'] },
        { from: ago(2), ids: [core] },
      ],
    },
  };
  open(before);
  const twins = sameHabit.twins(state());
  assert.equal(twins.keep.id, core);
  assert.equal(twins.drop.id, 'pre');
  assert.equal(twins.like.name, '10,000 steps');
  const undo = open().mergeHabits(twins.keep.id, twins.drop.id, twins.like);
  const joined = state();
  assert.deepEqual(names(), ['10,000 steps', 'Read', 'Creatine']);
  assert.equal(joined.habits[0].id, core);
  assert.equal(joined.habits[0].emoji, '🚶');
  assert.equal(joined.habits[0].cheered, 7);
  assert.deepEqual(joined.completions[ago(3)], [core]);
  assert.deepEqual([...joined.completions[ago(2)]].sort(), [core, 'z'].sort());
  assert.deepEqual(joined.completions[ago(1)], [core]);
  assert.deepEqual(joined.completions[ago(4)], ['z']);
  assert.deepEqual(joined.tickedAt[ago(3)], { [core]: '18:00' });
  assert.deepEqual(joined.tickedAt[ago(2)], { [core]: '19:00' });
  assert.deepEqual(joined.badDays, { [ago(3)]: { ids: [core] }, [ago(2)]: true });
  assert.deepEqual(joined.habitTimers, {});
  assert.deepEqual(joined.program.coreIds, [core]);
  assert.deepEqual(
    joined.program.coreHistory.map((e) => e.ids),
    [[core], [core]],
  );
  assert.ok(!JSON.stringify(joined).includes('"pre"'));
  assert.equal(sameHabit.twins(joined), null);
  undo();
  assert.deepEqual(state().habits, before.habits);
  assert.deepEqual(state().completions, before.completions);
  assert.deepEqual(state().program, before.program);
  assert.deepEqual(state().tickedAt, before.tickedAt);
  // kept apart when you say so; different amounts keep the core one's own name
  open().setPref('bothKept', [sameHabit.pairOf(older, { id: core })]);
  assert.equal(sameHabit.twins(state()), null);
  open({
    ...before,
    habits: [
      { id: 'r1', name: 'Read', emoji: '📖', stat: 'mind' },
      { id: 'r2', name: 'Read 30 pages', emoji: '📖', stat: 'mind', per: 'week', times: 3 },
    ],
    program: { ...before.program, coreIds: ['r2'] },
  });
  {
    const twins = sameHabit.twins(state());
    assert.equal(twins.keep.id, 'r2');
    assert.equal(twins.like.name, 'Read 30 pages');
    open().mergeHabits(twins.keep.id, twins.drop.id, twins.like);
    assert.equal(state().habits.length, 1);
    assert.ok(!state().habits[0].per, 'every day, like the other');
  }
  // three of them, two at a time
  open({
    ...before,
    habits: ['Gym', 'Workout', 'Training'].map((name, i) => ({ id: 'g' + i, name, emoji: '🏋️', stat: 'body' })),
    completions: { [ago(1)]: ['g0'], [ago(2)]: ['g1'], [ago(3)]: ['g2'] },
  });
  for (let i = 0; i < 2; i += 1) {
    const twins = sameHabit.twins(state());
    assert.equal(twins.like.name, 'Gym');
    open().mergeHabits(twins.keep.id, twins.drop.id, twins.like);
  }
  assert.deepEqual(names(), ['Gym']);
  assert.deepEqual(Object.values(state().completions), [['g0'], ['g0'], ['g0']]);
});

test('the first start uses the habits you already have', () => {
  open({ ...store.makeDefaultState(), habits: [{ id: 'st', name: '10k steps', emoji: '🥾', stat: 'body' }] });
  open().quickStart({ goal: 'lose', days: 3, guide: 'coach' });
  assert.equal(state().habits.filter((h) => /steps/.test(h.name)).length, 1);
  assert.ok(state().program.coreIds.includes('st'));
  assert.ok(state().program.coreIds.every(Boolean));
});
