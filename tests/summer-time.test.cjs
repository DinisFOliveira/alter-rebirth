/** Protects the two days a year that have 23 or 25 hours: what is left of the day is right on those too. */
process.env.TZ = 'Europe/Lisbon';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const { dayProgress } = createApp().feature('review');

test('at ten in the evening there are two hours left, also when the clock changes', () => {
  for (const day of ['2027-03-27', '2027-03-28', '2027-03-29', '2027-10-30', '2027-10-31', '2027-11-01']) {
    const { hoursLeft, minsLeft } = dayProgress(setNow(day, '22:00'));
    assert.deepEqual([hoursLeft, minsLeft], [2, 0], day);
    const { pct, minsLeft: last } = dayProgress(setNow(day, '23:30'));
    assert.ok(pct > 0.97 && pct < 1 && last === 30, `${day}: ${pct}`);
  }
});
