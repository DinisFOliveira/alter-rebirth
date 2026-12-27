/** Protects the challenges: time off holds a run, and only time off does. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const { shiftDay } = dates;
const { challenges, challengeToCheer } = feature('insights');
const { sessionsPerWeek, weekStart } = feature('training');
const today = '2026-12-24';
const demo = feature('demo').demoState(store.migrate, 'x', setNow(today, '18:00'), 7);

const weighedOn = (days, vac) => ({
  ...demo,
  vacations: vac ? [{ id: 'v', ...vac }] : [],
  prefs: { ...demo.prefs, challengesCheered: [] },
  body: { ...demo.body, food: {}, weights: Object.fromEntries(days.map((d) => [d, 75])) },
});
const daysBack = (n, from = 0) => Array.from({ length: n }, (_, i) => shiftDay(today, -from - i));
const weighRun = (s) => challenges(s, today).find((c) => c.key === 'weigh14').current;
test('weighing yourself 14 days running', () => {
  const days = [...daysBack(4), ...daysBack(10, 11)];
  const holiday = { from: shiftDay(today, -10), to: shiftDay(today, -4) };
  assert.equal(weighRun(weighedOn(days)), 4, 'a gap ends it');
  assert.equal(weighRun(weighedOn(days, holiday)), 14, 'time off holds it');
  assert.equal(challengeToCheer(weighedOn(days, holiday), today)?.key, 'weigh14');
  assert.notEqual(challengeToCheer(weighedOn(days), today)?.key, 'weigh14');
  assert.equal(weighRun(weighedOn(days, { from: shiftDay(today, -9), to: shiftDay(today, -4) })), 4, 'one real gap still ends it');
});

test('training 4 weeks running', () => {
  const perWeek = Math.max(1, sessionsPerWeek(demo.training));
  const monday = weekStart(today);
  const trainedDays = (w, n) => Array.from({ length: n }, (_, i) => shiftDay(monday, -7 * w + i));
  const workout = Object.values(demo.training.sessions).find((x) => x.finished);
  const trained = (vac) => ({
    ...weighedOn([], vac),
    training: {
      ...demo.training,
      sessions: Object.fromEntries(
        [...trainedDays(1, perWeek), ...trainedDays(3, perWeek), ...trainedDays(4, perWeek)].map((d) => [d, workout]),
      ),
    },
  });
  const trainRun = (s) => challenges(s, today).find((c) => c.key === 'train4w').current;
  const twoWeeksAgo = shiftDay(monday, -14);
  assert.equal(trainRun(trained()), 1);
  assert.equal(trainRun(trained({ from: twoWeeksAgo, to: shiftDay(twoWeeksAgo, 4) })), 3);
  assert.equal(trainRun(trained({ from: twoWeeksAgo, to: twoWeeksAgo })), 1, 'one day off is no excuse for a week');
});
