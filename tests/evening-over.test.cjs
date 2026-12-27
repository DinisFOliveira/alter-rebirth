/** Protects the evening: Today folds once the day is really over, and says what tomorrow starts with. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { feature, store } = app;

const dayOver = feature('dayOver');
const { coreFor } = feature('program');
const { minimumIds } = feature('wellbeing');
const today = '2026-12-24';
const atHour = (hour) => setNow(today, `${hour}:30`);
const demo = feature('demo').demoState(store.migrate, 'x', atHour(18), 7);

const CORE = coreFor(demo, today);
const person = (o = {}) => ({
  ...demo,
  timer: null,
  vacations: [],
  badDays: {},
  completions: { ...demo.completions, [today]: CORE },
  journal: { ...demo.journal, [today]: { mood: 4, energy: 4, win: 'x', reviewedAt: 1 } },
  ...o,
});
const reviewed = { mood: 4, reviewed: true };
const finished = person({ journal: { ...demo.journal, [today]: reviewed } });
test('over only when all is done and reviewed, late enough', () => {
  assert.ok(dayOver.dayOver(finished, atHour(18)));
  assert.ok(!dayOver.dayOver(finished, atHour(14)), 'the afternoon is still there');
  assert.ok(!dayOver.dayOver({ ...finished, completions: { ...finished.completions, [today]: CORE.slice(1) } }, atHour(20)));
  assert.ok(!dayOver.dayOver({ ...finished, journal: {} }, atHour(20)), 'not reviewed');
  assert.ok(!dayOver.dayOver({ ...finished, timer: { mode: 'focus', endsAt: 1 } }, atHour(20)));
  const roughDay = {
    ...finished,
    badDays: { [today]: { ids: minimumIds(demo, today) } },
    completions: { ...finished.completions, [today]: minimumIds(demo, today) },
  };
  assert.ok(dayOver.dayOver(roughDay, atHour(20)), 'a rough day with its minimum done');
});

test('what tomorrow starts with', () => {
  const firstTomorrow = dayOver.tomorrowFirst(finished, today);
  assert.ok(firstTomorrow && feature('habitPresets').whenOf(firstTomorrow) === 'morning');
  const picked = finished.habits.find((h) => h.id !== firstTomorrow.id);
  assert.equal(dayOver.tomorrowFirst({ ...finished, journal: { [today]: { ...reviewed, focusHabit: picked.id } } }, today).id, picked.id);
  assert.equal(
    dayOver.tomorrowFirst({ ...finished, journal: { [today]: { ...reviewed, focusHabit: 'gone' } } }, today).id,
    firstTomorrow.id,
  );
  assert.equal(dayOver.tomorrowFirst({ ...finished, vacations: [{ from: '2026-12-25', to: '2026-12-30', why: 'holiday' }] }, today), null);
  assert.equal(dayOver.tomorrowFirst({ ...finished, habits: [], program: { ...finished.program, coreIds: [] } }, today), null);
});
