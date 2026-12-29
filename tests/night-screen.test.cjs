/** Protects when the night screen shows: never at lunch, and not once you slept. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const sleep = createApp().feature('sleep');
const DAY = '2026-12-29';
const person = (bed, wake, night) => ({ reminders: { schedule: { bed, wake } }, sleep: night ? { [DAY]: { bed: night[0], wake: night[1] } } : {} });
/** The first and last minute it shows, counted from bedtime. */
const hours = (bed, wake) => {
  const [h, min] = bed.split(':').map(Number);
  const on = Array.from({ length: 1440 }, (_, i) => (h * 60 + min + i) % 1440)
    .map((m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
    .filter((t) => sleep.inNight(person(bed, wake), t));
  return on.length ? [on[0], on.at(-1)] : null;
};

test('an ordinary night ends an hour before you get up', () => {
  assert.deepEqual(hours('23:00', '07:00'), ['23:00', '05:59']);
  assert.deepEqual(hours('00:30', '08:30'), ['00:30', '07:29']);
});

test('late nights: over at ten in the morning, whatever your usual hour to get up', () => {
  assert.deepEqual(hours('05:00', '13:45'), ['05:00', '09:59']);
  assert.deepEqual(hours('02:00', '12:00'), ['02:00', '09:59']);
  assert.equal(sleep.isAsleep(person('05:00', '13:45'), '12:29'), false, 'your alter is up too');
});

test('to bed in the morning after a night of work: four hours', () => {
  assert.deepEqual(hours('08:30', '16:30'), ['08:30', '12:29']);
  assert.equal(sleep.inNight(person('08:30', '16:30'), '15:00'), false);
});

test('once you slept you are up, until the next bedtime', () => {
  const early = person('23:00', '07:00', ['22:50', '05:20']);
  assert.equal(sleep.isUp(early, DAY, '05:40'), true);
  assert.equal(sleep.isUp(early, DAY, '23:30'), false, 'the next night');
  assert.equal(sleep.isUp(early, '2026-12-30', '00:30'), false, 'after midnight');
  assert.equal(sleep.isUp(person('23:00', '07:00', ['23:00', '02:00']), DAY, '02:30'), false, 'awake in the middle of the night');
  assert.equal(sleep.isUp(person('23:00', '07:00'), DAY, '05:40'), false);
  assert.equal(sleep.isUp({ sleep: early.sleep }, DAY, '05:40'), false, 'no times given');
});
