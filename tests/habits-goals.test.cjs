/** Protects the amount asked of a habit (steps, sleep, water, minutes): it leaves the name, decides the tick, and older data is read the same way. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, needs } = require('./harness.cjs');

const app = createApp();
const { dates, feature, open, state, store } = app;
const goals = feature('habitGoals');
const sameHabit = feature('sameHabit');
const presets = feature('habitPresets');
setNow('2026-12-23');
const today = '2026-12-23';

const habit = (name, x = {}) => ({ id: name, name, emoji: '⭐', stat: 'body', ...x });
const none = { body: {}, habits: [] };
const copy = (o) => JSON.parse(JSON.stringify(o));
const reads = (name, want) => {
  const { id, emoji, stat, ...changed } = copy(goals.withGoal(habit(name)));
  assert.deepEqual(changed, want, name);
};
const asks = (name, want) => {
  const g = goals.goalOf(none, habit(name));
  assert.equal(g ? g.kind + ' ' + g.value : null, want, name);
};

test('the amount leaves the name', () => {
  for (const n of ['10k steps', '10,000 steps', '10 000 steps', 'Walk 10,000 steps', '10.000 Steps'])
    reads(n, { name: 'Steps', kind: 'steps', goal: 10000 });
  reads('8k steps', { name: 'Steps', kind: 'steps', goal: 8000 });
  reads('Steps', { name: 'Steps', kind: 'steps' });
  reads('Sleep 8 hours', { name: 'Sleep', kind: 'sleep', goal: 480 });
  reads('Sleep 7+ h', { name: 'Sleep', kind: 'sleep', goal: 420 });
  reads('7.5h of sleep', { name: 'Sleep', kind: 'sleep', goal: 450 });
  reads('Get enough sleep', { name: 'Get enough sleep', kind: 'sleep' });
  reads('3L of water', { name: 'Water', kind: 'water', goal: 3000 });
  reads('Drink 8 glasses of water', { name: 'Water', kind: 'water', goal: 2000 });
  reads('Drink 2L of water before lunch', { name: 'Drink 2L of water before lunch', kind: 'water', goal: 2000 });
  reads('Drink water', { name: 'Drink water', kind: 'water' });
  reads('Read for 20 min', { name: 'Read' });
  reads('Read 30 min', { name: 'Read', minutes: 30 });
  reads('Practice guitar for 45 min', { name: 'Practice guitar', minutes: 45 });
  reads('10 min walk', { name: 'Walk', minutes: 10 });
  reads('Study 2 hours', { name: 'Study', minutes: 120 });
  reads('Journal (15 min)', { name: 'Journal', minutes: 15 });
});

test('and stays where it is not one', () => {
  for (const n of [
    'No caffeine 8 h before sleep',
    'First 30 min without the phone',
    'Screen time under 60 min',
    'Water the plants',
    'Sleep schedule',
    'Read 10 pages',
    'Creatine 5g',
    'Floss',
    'Cold shower',
    'No phone after 22h',
    'Water plants 2x',
    '跑步',
  ])
    reads(n, { name: n });
});

test('what can be asked of a habit: a timer only where time is the point', () => {
  for (const [n, g] of [
    ['Steps', 'steps 10000'],
    ['Sleep', 'sleep 420'],
    ['Read', 'time 20'],
    ['Meditate', 'time 10'],
    ['Practice guitar', 'time 0'],
    ['Cardio', 'time 20'],
    ['Floss', null],
    ['Take a photo', null],
    ['Creatine', null],
    ['Sleep schedule', null],
    ['Skincare', null],
    ['Morning skincare', null],
    ['Weigh in', null],
    ['Protein', null],
    ['Gym', null],
    ['No junk food', null],
    ['Laundry', null],
    ['Vitamin D', null],
  ])
    asks(n, g);
  assert.equal(goals.goalOf(none, habit('Skincare', { parts: 'skincare' })), null);
  asks('Water', 'water ' + goals.goalOf(none, habit('Water')).value);
  for (const g of presets.ALL_HABITS) {
    const changed = goals.goalOf(none, habit(g[0]));
    if (changed) {
      assert.ok(goals.choicesFor(changed).includes(changed.value), g[0]);
      assert.ok(goals.goalText(changed));
    }
    if (g[3]?.min) assert.equal(changed.kind, 'time', g[0]);
  }
  assert.equal(goals.goalText({ kind: 'steps', value: 12500 }), '12,500');
  assert.equal(goals.goalText({ kind: 'water', value: 2500 }), '2.5 L');
  assert.equal(goals.goalText({ kind: 'sleep', value: 480 }), '8h');
  assert.equal(goals.goalText({ kind: 'time', value: 20 }), '20 min');
  assert.equal(goals.goalText({ kind: 'time', value: 0 }), 'No timer');
  assert.ok(goals.choicesFor({ kind: 'steps', value: 12345 }).includes(12345));
  assert.deepEqual(
    goals
      .choicesFor({ kind: 'steps', value: 12345 })
      .slice()
      .sort((x, y) => x - y),
    goals.choicesFor({ kind: 'steps', value: 12345 }),
  );
});

test('how much of it is done today', () => {
  const christmas = '2026-12-25';
  const counted = { day: christmas, steps: 1850, water: 1750 };
  assert.deepEqual(goals.goalToday(none, habit('Steps'), counted, christmas), { part: 0.185, text: '1,850 of 10,000' });
  assert.deepEqual(goals.goalToday(none, habit('Steps'), { day: christmas, water: 1 }, christmas), { part: 0, text: '10,000 a day' });
  assert.deepEqual(goals.goalToday(none, habit('Steps'), { ...counted, day: '2026-12-24' }, christmas), { part: 0, text: '10,000 a day' });
  assert.equal(goals.goalToday(none, habit('Water', { kind: 'water', goal: 3000 }), counted, christmas).text, '1.75 L of 3 L');
  assert.deepEqual(
    goals.goalToday(
      { ...none, sleep: { [christmas]: { bed: '23:00', wake: '06:12' } } },
      habit('Sleep', { kind: 'sleep', goal: 480 }),
      null,
      christmas,
    ),
    { part: 0.9, text: '7h 12m of 8h' },
  );
  assert.equal(goals.goalToday(none, habit('Sleep'), null, christmas).text, '7h a night');
  assert.equal(goals.goalToday(none, habit('Read'), null, christmas).text, '20 min');
  assert.equal(goals.goalToday(none, habit('Practice guitar'), null, christmas), null);
  assert.equal(goals.goalToday(none, habit('Floss'), counted, christmas), null);
});

test('a new name with another amount', () => {
  let changed = goals.withGoal(habit('10k steps'));
  assert.deepEqual(copy(goals.edited(changed, { name: 'Walk steps' })).goal, 10000);
  assert.equal(goals.edited(changed, { name: 'My steps' }).goal, 10000);
  changed = goals.edited(changed, { name: '12k steps' });
  assert.deepEqual([changed.name, changed.goal], ['Steps', 12000]);
  changed = goals.edited(changed, { name: 'Floss' });
  assert.ok(!('goal' in changed) && !('kind' in changed));
  assert.equal(goals.goalOf(none, changed), null);
  changed = goals.edited(habit('Read', { minutes: 35 }), { emoji: '📚' });
  assert.equal(changed.minutes, 35);
  assert.equal(goals.edited(habit('Read 30', { minutes: 30 }), { name: 'Read a book' }).minutes, 30);
  assert.deepEqual(
    [goals.withValue(habit('10k steps'), 7000)].map((y) => [y.name, y.goal, y.kind]),
    [['Steps', 7000, 'steps']],
  );
  assert.equal(goals.withValue(habit('Drink water'), 2000).name, 'Drink water');
});

test('data of older versions, and two of the same habit joined', () => {
  const build14 = {
    ...store.makeDefaultState(),
    presetsVersion: 6,
    habits: [
      habit('10,000 steps', { id: 'a' }),
      habit('10k steps', { id: 'b' }),
      habit('Sleep 8 hours', { id: 'c' }),
      habit('Read for 25 min', { id: 'd' }),
      habit('Floss', { id: 'e' }),
    ],
    archivedHabits: [habit('3L of water', { id: 'w' })],
    completions: { [dates.shiftDay(today, -1)]: ['a', 'c', 'w'] },
  };
  build14.program = { ...build14.program, coreIds: ['b'] };
  const migrated = store.migrate(copy(build14));
  assert.deepEqual(
    migrated.habits.map((y) => [y.id, y.name, y.kind || null, y.goal || y.minutes || null]),
    [
      ['a', 'Steps', 'steps', 10000],
      ['b', '10k steps', 'steps', 10000],
      ['c', 'Sleep', 'sleep', 480],
      ['d', 'Read', null, 25],
      ['e', 'Floss', null, null],
    ],
  );
  assert.equal(migrated.archivedHabits[0].name, 'Water');
  assert.deepEqual(migrated.completions, build14.completions);
  assert.deepEqual(migrated.program.coreIds, ['b']);
  assert.equal(presets.whenOf(migrated.habits[2]), 'morning');
  assert.deepEqual(copy(store.migrate(copy(migrated))).habits, copy(migrated.habits), 'only once');
  open(migrated);
  let twins = sameHabit.twins(state());
  assert.ok(twins);
  open().mergeHabits(twins.keep.id, twins.drop.id, twins.like);
  assert.deepEqual([state().habits[0].id, state().habits[0].name, state().habits[0].goal], ['b', 'Steps', 10000]);
});

test('changing the goal decides the tick of today', () => {
  open({ ...state(), sleep: { [today]: { bed: '23:30', wake: '07:00' } }, completions: { ...state().completions, [today]: ['c'] } });
  state().habits.find((y) => y.id === 'c').goal = 420;
  open().setHabitGoal('c', 480);
  assert.ok(!state().completions[today].includes('c'), '7h 30m is not 8 h');
  open().setHabitGoal('c', 450);
  assert.ok(state().completions[today].includes('c'));
  assert.equal(goals.sleepGoal(state()), 450);
  open().setHabitGoal('b', 6000);
  assert.equal(state().habits[0].goal, 6000);
  assert.ok(!state().completions[today].includes('b'));
  open().setHabitGoal('d', 40);
  assert.equal(state().habits.find((y) => y.id === 'd').minutes, 40);
  open().setHabitGoal('e', 10);
  assert.ok(!('minutes' in state().habits.find((y) => y.id === 'e')), 'nothing to ask of Floss');
  open().addHabit('Drink 2L of water', '💧', 'body');
  const water = state().habits.find((y) => y.kind === 'water');
  assert.deepEqual([water.id, water.name, water.goal], ['w', 'Water', 2000]);
  open().setHabitGoal('w', 1500, 1750);
  assert.ok(state().completions[today].includes('w'));
  open().setHabitGoal('w', 2500, 1750);
  assert.ok(!state().completions[today].includes('w'));
  open().addHabit('Practice guitar', '🎸', 'mind', 7, 25);
  assert.equal(state().habits.at(-1).minutes, 25);
  open().addHabit('10k steps', '🚶', 'body');
  assert.equal(state().habits.filter((y) => goals.kindOf(y) === 'steps').length, 1);
});

test('what the name of a new habit says about it', () => {
  for (const [n, r] of [
    ['reading 20 min', 'Read'],
    ['12k steps', 'Steps'],
    ['Sleep 8 hours', 'Sleep'],
    ['workout', 'Gym'],
    ['Drink water', 'Water'],
    ['Feed the cat', undefined],
  ])
    assert.equal(sameHabit.readyMade(n)?.[0], r, n);
});

test('minutes from Apple Health tick the thing itself, not what is around it', needs('src/features/healthData.js'), () => {
  const healthData = feature('healthData');
  const minutesOf = (n) => healthData.minuteGoal(habit(n))?.count ?? null;
  for (const [n, counted] of [
    ['Gym', 'strength'],
    ['Leg day at the gym', 'strength'],
    ['Morning run', 'cardio'],
    ['Yoga', 'stretch'],
    ['Get outside', 'daylight'],
    ['Breathe', 'mindful'],
    ['Wash gym clothes', null],
    ['Pack gym bag', null],
    ['Buy running shoes', null],
    ['Run errands', null],
    ['No gym excuses', null],
    ['Phone outside the bedroom', null],
    ['Plan my run', null],
  ])
    assert.equal(minutesOf(n), counted, n);
  {
    const only = presets.ALL_HABITS.filter((x) => minutesOf(x[0])).map((x) => x[0]);
    assert.deepEqual(only.sort(), ['Breathe', 'Cardio', 'Get outside', 'Gym', 'Meditate', 'Morning sunlight', 'Stretch']);
  }
  for (const n of ['No fast food', 'Low screen time', 'Not on the phone at dinner', 'Don’t snack', 'Sem açúcar'])
    assert.equal(goals.goalOf(none, habit(n)), null, n);
  assert.ok(!goals.isAvoiding(habit('Notes')));
  assert.ok(!goals.isAvoiding(habit('Nose spray')));
});

test('the price of the gym: from the fixed costs, or as typed', () => {
  {
    const money = feature('money');
    const stateWith = (subs, p = {}) => ({ money: { subs }, prefs: p, training: { sessions: {} } });
    assert.deepEqual(
      money.gymFee(stateWith([{ id: 'x', name: 'Gym', amount: 12, weeks: 2, from: '2026-12-25', since: '2026-11-01' }], { gymMonthly: 30 }))
        .fixed,
      'Gym',
    );
    const fee = money.gymFee(stateWith([{ id: 'x', name: 'Gym', amount: 12, weeks: 2, from: '2026-12-25', since: '2026-11-01' }])).fee;
    assert.ok(fee > 25.9 && fee < 26.2, String(fee));
    assert.deepEqual(money.gymFee(stateWith([{ id: 'y', name: 'Music', amount: 8, dayOfMonth: 5 }], { gymMonthly: 30 })), {
      fee: 30,
      fixed: null,
    });
    assert.equal(money.gymFee(stateWith([])), null);
    assert.equal(money.costPerWorkout(stateWith([]), '2026-12-25'), null);
  }
});
