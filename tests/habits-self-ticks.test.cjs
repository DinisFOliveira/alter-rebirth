/** Protects habits that tick themselves (food, macros, review, focus, sleep) and untick when what ticked them is taken back; what you do by hand stays. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson, fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, open, state, store } = app;
const selfTicks = feature('selfTicks');
const nutrition = feature('nutrition');
const { shiftDay } = dates;

setNow('2026-12-23');
const today = '2026-12-23';
open(store.makeDefaultState());

const idOf = (n) => state().habits.find((h) => h.name === n).id;
const has = (n) => (state().completions[today] || []).includes(idOf(n));
test('which habits do it, and what it takes', () => {
  assert.equal(selfTicks.howItTicks('Creatine'), null);
  assert.ok(selfTicks.howItTicks('Hit my macros'));
  assert.ok(selfTicks.howItTicks('weigh in'));
  const hit = (k, p) => selfTicks.macrosHit({ kcal: k, protein: p }, 150, 2000);
  assert.ok(hit(2000, 150) && hit(1800, 150) && hit(2200, 160));
  assert.ok(!hit(1799, 150) && !hit(2201, 150) && !hit(2000, 149));
  assert.ok(
    !selfTicks.macrosHit(undefined, 150, 2000) &&
      !selfTicks.macrosHit({ kcal: 0, protein: 200 }, 150, 0) &&
      !selfTicks.macrosHit({ kcal: 2000, protein: 200 }, Infinity, 2000),
  );
  assert.deepStrictEqual(Object.values(selfTicks.reviewTicks(undefined)), [false, false, false, false]);
  assert.deepStrictEqual(Object.values(selfTicks.reviewTicks({ reviewed: false, wins: ['a', 'b', 'c'], improve: 'x' })), [
    false,
    false,
    false,
    false,
  ]);
  assert.deepStrictEqual(Object.values(selfTicks.reviewTicks({ reviewed: true, wins: ['a'], improve: '  ' })), [false, true, false, false]);
  assert.deepStrictEqual(Object.values(selfTicks.reviewTicks({ reviewed: true, wins: ['a', 'b', 'c'], upset: 'x' })), [
    true,
    true,
    true,
    false,
  ]);
});

test('the evening review ticks Journal, Daily win and 3 good things', () => {
  open().addHabits(['Macros', 'Journal', 'Daily win', '3 good things', 'Creatine'].map((name) => ({ name, emoji: '⭐', stat: 'mind' })));

  for (const n of ['Macros', 'Journal', 'Daily win', '3 good things', 'Creatine']) assert.ok(!has(n), n);
  open().saveJournal(today, { reviewed: true, mood: 4, wins: ['a'], improve: 'Go to bed earlier' });
  assert.ok(has('Journal') && has('Daily win') && !has('3 good things') && !has('Creatine'));
  open().saveJournal(today, { reviewed: true, mood: 4, wins: ['a', 'b', 'c'], improve: '' });
  assert.ok(!has('Journal') && has('Daily win') && has('3 good things'));
  // ticked by hand, a review with nothing in it leaves it alone
  open().toggleHabit(idOf('Journal'));
  open().saveJournal(today, { reviewed: true, mood: 4, wins: [], improve: '' });
  assert.ok(has('Journal') && !has('Daily win'));
  // the review of a day that is over ticks nothing
  {
    const before = dates.shiftDay(today, -2);
    open().saveJournal(before, { reviewed: true, mood: 3, wins: ['a', 'b', 'c'], improve: 'x' });
    assert.ok(!(state().completions[before] || []).length);
  }
});

test('Macros is ticked while the day is near the goal', () => {
  open({
    ...state(),
    nutrition: {
      ...state().nutrition,
      goal: { mode: 'custom', aim: 'maintain', sex: 'male', weightKg: 80, heightCm: 180, age: 30, activity: 'moderate' },
    },
  });
  // food: there, then too much, then undone
  const prot = nutrition.foodTargets(state(), today).protein;
  const goal = nutrition.kcalGoal(state(), today);
  const eat = (k, p) => open().logFood(today, { kcal: k, protein: p });
  eat(goal * 0.5, prot);
  assert.ok(!has('Macros'));
  eat(goal, prot);
  assert.ok(has('Macros'));
  eat(goal * 1.3, prot + 20);
  assert.ok(!has('Macros'));
  eat(goal * 0.95, prot + 5);
  assert.ok(has('Macros'));
  eat(null, null);
  assert.ok(!has('Macros'));
});

test('taking the food back unticks what it ticked, today only', () => {
  setNow('2026-12-23');
  const today = '2026-12-23';
  const closed = '2026-12-21'; // two days ago: until 5 in the morning yesterday is still open
  const person = fullState(app);
  person.habits = [
    ['f', 'Log food'],
    ['p', 'Protein'],
    ['r', 'Read'],
  ].map(([id, name]) => ({ id, name, emoji: 'x', stat: 'body', xp: 10 }));
  person.nutrition.diary = {};
  person.body.food = {};
  person.completions = { [today]: ['r'], [closed]: ['r'] };
  const protein = nutrition.foodTargets(person, today).protein;
  const entry = (id, p) => ({ id, name: 'X', serving: '1', servings: 1, kcal: 300, protein: p, carbs: 0, fat: 0, meal: 'lunch' });
  const eating = (x, day, list) => ({ ...x, ...store.withDiary(x, day, list) });
  const ticked = (x, day = today) => [...x.completions[day]].sort().join('');
  let now = eating(person, today, [entry('1', 20)]);
  assert.equal(ticked(now), 'fr');
  now = eating(now, today, [entry('1', 20), entry('2', protein)]);
  assert.equal(ticked(now), 'fpr');
  now = eating(now, today, [entry('1', 20)]);
  assert.equal(ticked(now), 'fr', 'protein taken back');
  now = eating(now, today, []);
  assert.equal(ticked(now), 'r', 'food taken back');
  // ticked by hand, a log below the goal leaves it alone
  now = { ...person, completions: { [today]: ['p', 'r'] } };
  now = eating(now, today, [entry('1', 20)]);
  assert.equal(ticked(now), 'fpr');
  now = eating(now, today, [entry('1', 30)]);
  assert.equal(ticked(now), 'fpr');
  // yesterday is judged: nothing moves
  now = {
    ...person,
    completions: { [closed]: ['f', 'p', 'r'] },
    body: { ...person.body, food: { [closed]: { kcal: 2000, protein: protein } } },
  };
  now = eating(now, closed, []);
  assert.equal(ticked(now, closed), 'fpr');
  const weighing = { ...person, habits: [{ id: 'w', name: 'Weigh in' }], completions: { [today]: ['w'] } };
  assert.deepEqual(store.goesBy(weighing, 'Weigh in', today, true, false)[today], []);
  assert.deepEqual(store.goesBy(weighing, 'Weigh in', today, false, false)[today], ['w']);
  assert.deepEqual(store.goesBy({ ...weighing, completions: {} }, 'Weigh in', today, false, true)[today], ['w']);
});

test('a habit that ticks itself, added after you logged the thing, is ticked', () => {
  const presets = feature('habitPresets');
  const names = [
    presets.PLAN_HABITS.weighIn,
    presets.PLAN_HABITS.logFood,
    presets.PLAN_HABITS.protein,
    presets.PLAN_HABITS.gym,
    presets.SLEEP_HABIT,
    'Read',
  ];
  const habits = names.map((name, i) => ({ id: 'h' + i, name }));
  setNow('2026-12-23');
  const today = '2026-12-23';
  const nothingLogged = fullState(app);
  Object.assign(nothingLogged, {
    habits,
    completions: { [today]: ['x'] },
    sleep: {},
    body: { ...nothingLogged.body, food: {}, weights: {} },
  });
  nothingLogged.training.sessions = {};
  const caughtUp = (st, add = habits) => (store.caughtUp(st, add)[today] || []).join();
  assert.equal(caughtUp(nothingLogged), 'x');
  const goal = nutrition.foodTargets(nothingLogged, today).protein;
  const person = {
    ...nothingLogged,
    sleep: { [today]: { bed: '23:00', wake: '07:00' } },
    body: { ...nothingLogged.body, weights: { [today]: 75 }, food: { [today]: { kcal: 1500, protein: goal } } },
    training: { ...nothingLogged.training, sessions: { [today]: { finished: true, exercises: [] } } },
  };
  assert.equal(caughtUp(person), 'x,h0,h1,h2,h3,h4');
  assert.equal(caughtUp(person, [habits[1]]), 'x,h1');
  assert.equal(caughtUp(person, [habits[5]]), 'x');
  assert.equal(caughtUp({ ...person, body: { ...person.body, food: { [today]: { kcal: 300, protein: 5 } } } }), 'x,h0,h1,h3,h4');
});

const thursday = '2026-12-24';
const withHabits = (names, day = thursday) => {
  const person = demoPerson(app, day, 1);
  person.habits = [
    ...person.habits,
    ...names.map((name) => ({
      id: `x-${name}`,
      name,
      emoji: '•',
      stat: 'mind',
      xp: 10,
      ...(name === 'Weekly review' ? { per: 'week' } : {}),
    })),
  ];
  for (const o of [
    person.completions,
    person.nutrition.diary,
    person.body.food,
    person.focus,
    person.focusTime || {},
    person.journal,
    person.tickedAt || {},
  ])
    delete o[day];
  person.timer = null;
  open(person);
  return person;
};
const hasOn = (name, day = thursday) => (state().completions[day] || []).includes(`x-${name}`);
const food = (kcal, at) => ({ name: 'Test food', serving: '1', servings: 1, kcal, protein: 5, carbs: 0, fat: 0, at });

const eat = (kcal, at) => {
  setNow(thursday, at);
  return open().addDiary(thursday, 'snack', food(kcal, at), 1, at);
};
test('breakfast', () => {
  withHabits(['Breakfast']);
  eat(40, '08:10');
  assert.ok(!hasOn('Breakfast'), 'a coffee (40 kcal) at 08:10 is no breakfast');
  eat(390, '08:30');
  assert.ok(hasOn('Breakfast'), 'oats at 08:30: ticked');
  open().toggleHabit('x-Breakfast', thursday);
  eat(200, '10:00');
  assert.ok(!hasOn('Breakfast'), 'unticked by hand: more food doesn’t tick it again');
  withHabits(['Breakfast']);
  eat(700, '13:10');
  assert.ok(!hasOn('Breakfast'), 'lunch only: not ticked');
  withHabits(['Breakfast']);
  eat(390, '08:30');
  const eaten = state().nutrition.diary[thursday].at(-1).id;
  open().deleteDiary(thursday, eaten);
  assert.ok(!hasOn('Breakfast'), 'the food taken back (Undo): unticked');
  const yesterday = shiftDay(thursday, -1);
  {
    const person = withHabits(['Breakfast']);
    delete person.nutrition.diary[yesterday];
    delete person.body.food[yesterday];
    open(person);
    setNow(thursday, '11:00');
    open().addDiary(yesterday, 'breakfast', food(400, '08:00'), 1, '08:00');
    assert.ok(!hasOn('Breakfast', yesterday), 'yesterday’s breakfast written today: yesterday is closed, not ticked');
  }
});

test('minutes of focus', () => {
  const focusFor = (min, h = 15) => {
    setNow(thursday, `${h}:00`);
    open().startTimer('focus', min);
    setNow(thursday, `${h + Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`);
    open().finishTimer();
  };
  withHabits(['Study']);
  focusFor(25);
  assert.ok(!hasOn('Study'), '25 minutes: Study (1 hour) waits');
  focusFor(45, 17);
  assert.ok(hasOn('Study'), '25 + 45: Study ticks');
  open().toggleHabit('x-Study', thursday);
  focusFor(25, 19);
  assert.ok(!hasOn('Study'), 'unticked by hand: another block leaves it');
  withHabits(['Study', 'Deep work']);
  focusFor(90);
  assert.ok(hasOn('Study') && !hasOn('Deep work'), 'both on the list, 90 minutes: only Study, an hour isn’t counted twice');
  focusFor(60, 18);
  assert.ok(hasOn('Deep work'), '150 minutes: both');
});

test('plan tomorrow', () => {
  withHabits(['Plan tomorrow']);
  setNow(thursday, '22:10');
  const review = { reviewed: true, mood: 4, energy: 3, wins: [], improve: '', upset: '' };
  open().saveJournal(thursday, { ...review, focusHabit: null });
  assert.ok(!hasOn('Plan tomorrow'), 'review without a habit for tomorrow: no');
  open().saveJournal(thursday, { ...review, focusHabit: state().habits[0].id });
  assert.ok(hasOn('Plan tomorrow'), 'with one: ticked');
  open().saveJournal(thursday, { ...review, focusHabit: null });
  assert.ok(!hasOn('Plan tomorrow'), 'taken back: unticked');
});

test('the weekly review', () => {
  const sunday = '2026-12-20';
  const monday = '2026-12-21';
  withHabits(['Weekly review'], monday);
  setNow(monday, '09:00');
  open().reviewWeek(sunday);
  assert.ok(
    hasOn('Weekly review', sunday) && !hasOn('Weekly review', monday),
    'the story seen on Monday: ticks on its Sunday, this week is still to do',
  );
  {
    const person = withHabits(['Weekly review'], monday);
    person.completions['2026-12-18'] = [...(person.completions['2026-12-18'] || []), 'x-Weekly review'];
    open(person);
    setNow(monday, '09:00');
    open().reviewWeek(sunday);
    assert.ok(!hasOn('Weekly review', sunday), 'done by hand on Friday: not twice');
  }
  withHabits([]);
  setNow(thursday, '10:00');
  open().reviewWeek(sunday);
  assert.doesNotThrow(() => eat(400, '09:00'), 'without these habits nothing breaks');
});

test('which ones can still be ticked by a shortcut', () => {
  assert.ok(
    selfTicks.howItTicks('Breakfast') && !selfTicks.onlyTheApp('Breakfast') && selfTicks.onlyTheApp('Weigh in'),
    'Breakfast stays in the Shortcuts list, Weigh in doesn’t',
  );
});
