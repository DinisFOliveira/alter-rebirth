/** Protects water: goals read from the name of the habit, glasses and their undo, what comes from Apple Health, and glasses heard about a day late. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature } = app;
const water = feature('water');
const healthData = feature('healthData');
const today = '2026-12-24';
setNow(today, '14:30');
const timeAt = (date, hours, minutes = 0) => new Date(2026, 11, date, hours, minutes).getTime();

const habit = (id, name, x = {}) => ({ id, name, emoji: 'x', xp: 10, stat: 'body', ...x });
const person = (x = {}) => ({
  habits: [habit('w', '3L of water'), habit('s', '10,000 steps'), habit('g', 'Gym'), habit('c', 'Cardio'), habit('y', 'Stretch')],
  completions: {},
  journal: {},
  parts: {},
  sleep: {},
  water: {},
  body: { weights: {}, food: {}, inbody: [] },
  plan: { firstStart: '2026-11-01' },
  nutrition: { diary: {}, goal: null },
  training: { sessions: {} },
  reminders: {},
  ...x,
});
test('which habits are about water, and how much', () => {
  for (const [n, g] of [
    ['3L of water', 3000],
    ['8 glasses of water', 2000],
    ['Drink 1.5 l water', 1500],
    ['Beber 2 litros de água', 2000],
    ['750ml water', 750],
    ['Water the plants', null],
    ['Drink water', null],
    ['No sugary drinks', null],
    ['6 copos de água', 1500],
  ])
    assert.equal(water.waterGoal(n), g, n);
  for (const [n, y] of [
    ['3L of water', 1],
    ['Drink water', 1],
    ['Água', 1],
    ['Beber água', 1],
    ['💧 Hydrate', 1],
    ['Stay hydrated', 1],
    ['Water the plants', 0],
    ['Watercolour', 0],
    ['Cold water swim', 0],
    ['No sugary drinks', 0],
  ])
    assert.equal(water.isWaterHabit(habit('x', n)), !!y, n);
  assert.equal(water.waterTarget(person()), 3000);
  assert.equal(water.waterTarget(person({ habits: [] })), 2000);
  assert.equal(
    water.waterTarget(person({ habits: [habit('x', 'Drink water')], body: { weights: { '2026-12-01': 80, '2026-12-20': 72.4 } } })),
    2250,
  );
});

test('a glass, its undo, and the tick', () => {
  let after = water.addWater(person(), today, 250);
  assert.deepEqual(after.water, { [today]: 250 });
  assert.deepEqual(after.completions, {});
  after = water.addWater(person({ water: { [today]: 2750 } }), today, 250);
  assert.deepEqual(after.completions[today], ['w'], 'the goal ticks the habit');
  assert.deepEqual(water.addWater(after, today, -250).completions[today], [], 'undo takes the tick back');
  assert.equal(water.addWater(person({ water: { [today]: 250 } }), today, -250).water[today], undefined);
  const byHand = { ...after, completions: { [today]: [] } };
  assert.deepEqual(water.addWater(byHand, today, 250).completions[today], [], 'unticked by hand stays so');
  assert.deepEqual(
    water.addWater(person({ water: { [today]: 1000 } }), today, 500, 1500).completions[today],
    ['w'],
    'with what came from Health',
  );
  assert.deepEqual(water.addWater(person({ water: { '2026-12-23': 2900 } }), '2026-12-23', 250).completions, {}, 'never another day');
  const before = person();
  assert.equal(water.addWater(before, today, -250), before);
  assert.equal(water.addWater(before, today, NaN), before);
  assert.equal(water.addWater(before, today, 1e9).water[today], 12000);
});

test('with what Apple Health counted', () => {
  const counts = { day: today, water: 1600, elsewhere: 600, steps: 5 };
  assert.equal(water.waterOn(person({ water: { [today]: 1000 } }), today, counts), 1600);
  assert.equal(water.waterOn(person(), today, { day: today, water: 700 }), 700, 'counts from an older version');
  assert.equal(water.waterOn(person({ water: { [today]: 300 } }), today, null), 300);
  assert.equal(water.waterOn(person(), today, { ...counts, day: '2026-12-23' }), 0);
  assert.equal(water.withWater(counts, person({ water: { [today]: 1250 } }), today).water, 1850);
  assert.equal(water.withWater(null, person(), today), null);
  const withoutHealth = water.withWater(null, person({ water: { [today]: 1250 } }), today);
  assert.equal(healthData.countedToday(habit('w', '3L of water'), withoutHealth, today), '1.25 L of water');
  assert.equal(healthData.countedToday(habit('s', '10,000 steps'), withoutHealth, today), null);
});

test('when the card shows, and amounts in words', () => {
  assert.equal(water.showsWater(person(), today), true);
  const noHabits = person({ habits: [] });
  assert.equal(water.showsWater(noHabits, today, undefined), false);
  assert.equal(water.showsWater(noHabits, today, timeAt(20, 9)), true);
  assert.equal(water.showsWater(noHabits, today, timeAt(2, 9)), false);
  assert.equal(water.showsWater({ ...noHabits, water: { '2026-12-19': 250 } }, today), true);
  assert.equal(water.showsWater({ ...noHabits, water: { '2026-12-10': 250 } }, today), false);
  assert.deepEqual([0, 750, 999, 1000, 1250, 2996, 3000].map(water.litres), ['0 ml', '750 ml', '999 ml', '1 L', '1.25 L', '2.99 L', '3 L']);
});

test('water of a day that is over, heard about late', () => {
  setNow('2026-12-25', '15:00');
  const yesterday = today;
  const demo = demoPerson(app);
  const waterHabit = demo.habits.find(water.isWaterHabit) || { id: 'w', name: 'Water', emoji: '💧' };
  const goal = water.habitWater(demo, waterHabit);
  const person = {
    ...demo,
    habits: [...demo.habits.filter((x) => !water.isWaterHabit(x)), waterHabit],
    water: { ...demo.water, [yesterday]: goal - 250 },
    completions: { ...demo.completions, [yesterday]: (demo.completions[yesterday] || []).filter((i) => i !== waterHabit.id) },
  };
  const ticked = (s) => s.completions[yesterday].includes(waterHabit.id);
  assert.equal(ticked(water.addWater(person, yesterday, 250)), false, 'typed in on a past day: as before');
  const heardLate = water.addWater(person, yesterday, 250, 0, true);
  assert.equal(ticked(heardLate), true, 'heard late: ticked');
  assert.equal(ticked(water.addWater(heardLate, yesterday, -250, 0, true)), false, 'and its Undo takes it back');
  assert.equal(water.addWater(person, yesterday, 100, 0, true).water[yesterday], goal - 150);
});

test('the made-up person: water goes with the ticks', () => {
  const { demoState } = feature('demo');
  for (const hour of [7, 11, 16, 23]) {
    const person = demoState((x) => x, 'x', new Date(timeAt(24, hour, 20)), 5);
    const waterId = person.habits.find((h) => h.name === 'Water').id;
    let shortDays = 0;
    for (const [k, ml] of Object.entries(person.water)) {
      assert.equal(ml % 250, 0);
      if (person.completions[k]?.includes(waterId)) assert.ok(ml >= 3000, k + ' ' + ml);
      else {
        assert.ok(ml > 0 && ml < 3000, k + ' ' + ml);
        shortDays++;
      }
    }
    assert.ok(shortDays > 10);
    for (const [k, l] of Object.entries(person.completions)) if (l.includes(waterId)) assert.ok(person.water[k] >= 3000, k);
  }
});
