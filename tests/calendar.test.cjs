/** Protects the calendar: every day of half a year has a short line that makes sense. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const dayLine = feature('dayLine');
const { dayStatus } = feature('PerfectDays');

setNow('2026-12-25', '10:00');
const today = '2026-12-25';
test('every day has a line', () => {
  for (const seed of [7, 42, 99]) {
    const person = seed === 7 ? demoPerson(app) : feature('demo').demoState(store.migrate, 'x', new Date(), seed);
    for (let i = 0; i < 200; i++) {
      const d = dates.shiftDay(today, -i);
      const s = dayStatus(person, d, today);
      const l = dayLine.dayLine(person, d, s);
      assert.ok(l && !/undefined|NaN|null/.test(l), l);
      assert.ok(l.length < 46, l);
    }
  }
});

test('a day whose habits were deleted, and the title', () => {
  const person = demoPerson(app);
  const yesterday = dates.shiftDay(today, -1);
  const noHabits = { ...person, habits: [] };
  assert.ok(!/undefined/.test(dayLine.dayLine(noHabits, yesterday, 'partial')));
  assert.equal(dayLine.dayTitle('2026-12-03'), 'Thu 3 December');
});
