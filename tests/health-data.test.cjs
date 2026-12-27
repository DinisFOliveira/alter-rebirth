/** Protects what Apple Health does in the app: which habits its numbers tick, the mood it saves, and body fat readings that become scans. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const healthData = feature('healthData');

const today = '2026-12-23';
const habit = (id, name, x = {}) => ({ id, name, emoji: 'x', xp: 10, ...x });
const person = {
  habits: [
    habit('g', 'Gym'),
    habit('c', 'Cardio'),
    habit('m', 'Meditate'),
    habit('b', 'Breathe'),
    habit('o', 'Get outside'),
    habit('s', '10,000 steps'),
    habit('w', '3L of water'),
    habit('r', 'Read'),
    habit('c2', 'Cardio', { minutes: 45 }),
  ],
  completions: {},
  parts: {},
  journal: { [today]: { mood: 5 }, '2026-12-22': { mood: 1 }, '2026-12-21': { mood: 0 } },
  vacations: [],
  badDays: {},
};
const counts = (o) => ({ day: today, steps: 0, water: 0, strength: 0, cardio: 0, mindful: 0, daylight: 0, ...o });
test('the habits its numbers tick', () => {
  assert.deepEqual(healthData.countedDone(person, today, counts({})), []);
  assert.deepEqual(healthData.countedDone(person, today, counts({ strength: 55 })), ['g']);
  assert.deepEqual(healthData.countedDone(person, today, counts({ strength: 19 })), []);
  assert.deepEqual(healthData.countedDone(person, today, counts({ cardio: 30 })), ['c']);
  assert.deepEqual(healthData.countedDone(person, today, counts({ cardio: 45 })), ['c', 'c2']);
  assert.deepEqual(healthData.countedDone(person, today, counts({ mindful: 3 })), ['b']);
  assert.deepEqual(healthData.countedDone(person, today, counts({ mindful: 10, daylight: 12, steps: 12000, water: 3000 })), [
    'm',
    'b',
    'o',
    's',
    'w',
  ]);
  assert.equal(healthData.countedToday(person.habits[0], counts({ strength: 42 }), today), '42 min of training');
  assert.equal(healthData.countedToday(person.habits[7], counts({ strength: 42 }), today), null);
  assert.equal(healthData.countedToday(person.habits[2], counts({}), today), null);
  assert.equal(healthData.countedToday(person.habits[0], { day: today, steps: 1, water: 1 }, today), null); // counts saved by an older version
});

test('the mood of the day, from -1 to 1', () => {
  assert.equal(healthData.moodToSave(person, today), 1);
  assert.equal(healthData.moodToSave(person, '2026-12-22'), -1);
  assert.equal(healthData.moodToSave(person, '2026-12-21'), null);
  assert.equal(healthData.moodToSave(person, '2026-12-01'), null);
});

test('readings of body fat become a scan every two weeks', () => {
  const { scansToAdd } = healthData;
  const timeAt = (d, h = 9) => new Date(d + 'T0' + h + ':00:00').getTime();
  const weights = Object.fromEntries(Array.from({ length: 31 }, (_, i) => ['2026-12-' + String(i + 1).padStart(2, '0'), 70 + i / 10]));
  const scanDays = (days, x = {}) =>
    scansToAdd(
      days.map((d) => ({ at: timeAt('2026-12-' + d), pct: 18.24 })),
      { weights: weights, inbody: [], from: '2026-12-01', ...x },
    )
      .map((m) => m.day.slice(8))
      .join();
  assert.equal(scanDays(['02']), '02');
  assert.equal(scanDays(Object.keys(weights).map((d) => d.slice(8))), '01,15,29');
  assert.equal(scanDays(['10'], { inbody: [{ day: '2026-12-20' }] }), '');
  assert.equal(scanDays(['10'], { inbody: [{ day: '2026-12-24' }] }), '10');
  assert.equal(scanDays(['02'], { seen: ['2026-12-02'] }), '');
  assert.equal(scanDays(['02'], { weights: {} }), '');
  assert.equal(scanDays(['02'], { from: '2026-12-03' }), '');
  assert.deepEqual(
    scansToAdd(
      [
        { at: timeAt('2026-12-02'), pct: 18.24 },
        { at: timeAt('2026-12-20'), pct: 0.18 },
      ],
      { weights: weights, inbody: [], from: '2026-12-01' },
    ),
    [{ day: '2026-12-02', fatPct: 18.2, weight: 70.1 }],
  );
});
