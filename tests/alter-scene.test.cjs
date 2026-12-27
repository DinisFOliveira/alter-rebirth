/** Protects the hall behind the pictured alters, when an alter sleeps, and the order of the charts in Progress. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { sceneFor } = feature('Scenery');
const { isAsleep } = feature('sleep');
const { lookOf } = feature('alterLife');
const { moodNow } = feature('insights');

test('the hall and the wall get fuller with the streak, and white always reads on it', () => {
  const luminance = (h) => {
    const v = [1, 3, 5]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  for (const [state, place] of [
    ['themed', 'hall'],
    ['default', 'wall'],
  ]) {
    const from = [];
    let last = -1;
    for (let n = 0; n <= 60; n++) {
      const source = sceneFor(n, state);
      assert.equal(source.place, place);
      if (source.from > last) {
        from.push(source.from);
        last = source.from;
      }
      if (source.next != null) assert.equal(sceneFor(n + source.next, state).name, source.nextName);
      for (const k of source.sky) assert.ok(1.05 / (luminance(k) + 0.05) >= 7, 'white reads on ' + k);
    }
    assert.deepEqual(from, [0, 1, 3, 7, 14, 30]);
  }
  for (const state of ['angel', 'minimal']) assert.ok(sceneFor(9, state).place === 'sky' && sceneFor(9, state).name === 'sunrise');
});

test('an alter sleeps at your hours', () => {
  const sleeping = (schedule) => ({ reminders: { schedule } });
  const usual = { bed: '23:30', wake: '07:30' };
  for (const [t, x] of [
    ['23:29', 0],
    ['23:30', 1],
    ['03:00', 1],
    ['06:29', 1],
    ['06:45', 0],
    ['14:00', 0],
  ])
    assert.equal(isAsleep(sleeping(usual), t), !!x, 'scheduled ' + t);
  assert.equal(isAsleep(sleeping({ bed: '01:00', wake: '09:00' }), '00:30'), false);
  assert.equal(isAsleep({ reminders: {} }, '03:00'), true, 'without times: the usual night');
  assert.equal(isAsleep({}, '14:00'), false);
  assert.equal(isAsleep({}, '19:00'), false);
  for (let lv = 1; lv <= 10; lv++) assert.equal(lookOf(lv, 'asleep'), 'asleep');
  assert.equal(lookOf(5, 'calm'), 'calm');
  assert.equal(moodNow(sleeping(usual), new Date(2026, 11, 24, 2, 0), {}).key, 'asleep');
});

test('Progress shows food, weight, sleep and mood in that order', () => {
  const source = readSource('src/features/screens/StatsScreen.js');
  const places = ['<FoodWeekCard', '>Weight<', '<SleepChart', '<MoodChart'].map((k) =>
    source.indexOf(k, source.indexOf('return (', source.indexOf('StatsScreen()'))),
  );
  assert.deepEqual(
    places,
    [...places].sort((x, y) => x - y),
  );
  assert.ok(places.every((x) => x > 0));
});
