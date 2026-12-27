/** Protects the guess of last night: from when you usually sleep, late nights, and the hour you open the app. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { guessSleep } = feature('sleep');

let now = null;
const morning = createApp({ mocks: { './now': { useNow: () => now } } });

test('last night, asked at different hours', () => {
  const timeAt = (t) => new Date(2026, 11, 23, ...t.split(':').map(Number));
  const guess = (t, x = {}, wake = '07:30') => {
    const r = guessSleep({ reminders: wake ? { schedule: { bed: '23:30', wake } } : {}, ...x }, '2026-12-23', timeAt(t));
    return r.bed + ' ' + r.wake;
  };
  assert.equal(guess('08:10'), '23:30 08:00');
  assert.equal(guess('09:20'), '23:30 09:15');
  assert.equal(guess('15:00'), '23:30 07:30');
  assert.equal(guess('06:00'), '23:30 06:00');
  assert.equal(guess('15:00', { lateNights: { '2026-12-23': '04:00' } }), '04:00 12:00');
  assert.equal(guess('10:00', { lateNights: { '2026-12-23': '04:00' } }), '04:00 10:00');
  assert.equal(guess('15:00', {}, null).split(' ')[1], '15:00', 'no habit known yet');
  assert.equal(
    guess(
      '15:00',
      { sleep: Object.fromEntries([1, 2, 3, 4, 5].map((i) => ['2026-12-' + (22 - i), { bed: '00:15', wake: '08:00' }])) },
      null,
    ).split(' ')[1],
    '08:00',
  );
});

test('"Later" is for that morning: the next one asks again, on an app that was never closed', () => {
  // React keeps what a card remembers (hidden, half-changed times) for as long as its key is the same.
  const card = (day, time) => {
    now = new Date(`${day}T${time}`);
    return morning.feature('SleepCard').default({}).props.key;
  };
  const monday = card('2026-12-28', '08:00');
  assert.ok(monday);
  assert.equal(card('2026-12-28', '11:00'), monday);
  assert.notEqual(card('2026-12-29', '08:00'), monday);
});
