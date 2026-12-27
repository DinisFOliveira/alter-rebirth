/** Protects a workout timed on the watch and logged here: matched to the right one, its minutes and calories kept, and finished with it. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { feature } = app;

const watchWorkout = feature('watchWorkout');
const training = feature('training');
const nutrition = feature('nutrition');
const strength = feature('strength');

setNow('2026-12-23', '19:00');
const timeAt = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
const today = '2026-12-23';
const measured = (s, e, x = {}) => ({ start: s, end: e, minutes: (e - s) / 6e4, ...x });
const logged = (s, x = {}) => ({
  program: null,
  day: null,
  name: 'Upper A',
  finished: false,
  startedAt: s,
  exercises: [{ name: 'Bench press', planned: 1, sets: [{ kg: 60, reps: 8, done: true }] }],
  ...x,
});
const before = { sessions: { [today]: logged(timeAt(18), { lastAt: timeAt(18, 57) }) } };
test('which of the workouts of the watch it was', () => {
  let found = watchWorkout.watchOf(
    logged(timeAt(18, 4), { lastAt: timeAt(18, 58) }),
    [measured(timeAt(18), timeAt(19), { minutes: 56, kcal: 381.6, bpm: 121.4 })],
    timeAt(19, 1),
  );
  assert.deepStrictEqual(found, { from: timeAt(18), to: timeAt(19), minutes: 56, kcal: 382, bpm: 121 });
  // nothing measured but the time
  assert.deepStrictEqual(watchWorkout.watchOf(logged(timeAt(18)), [measured(timeAt(18), timeAt(19), { kcal: 0, bpm: 0 })], timeAt(19)), {
    from: timeAt(18),
    to: timeAt(19),
    minutes: 60,
  });
  // none, or a short one by mistake, or another day's
  assert.equal(watchWorkout.watchOf(logged(timeAt(18)), [], timeAt(19)), null);
  assert.equal(watchWorkout.watchOf(logged(timeAt(18)), [measured(timeAt(18), timeAt(18, 3))], timeAt(19)), null);
  assert.equal(watchWorkout.watchOf(logged(timeAt(18)), [measured(timeAt(8), timeAt(9))], timeAt(19)), null);
  assert.equal(watchWorkout.watchOf(null, [measured(timeAt(8), timeAt(9))]), null);
  // stopped and started again: added up, the heart by the minutes
  found = watchWorkout.watchOf(
    logged(timeAt(18)),
    [measured(timeAt(18), timeAt(18, 20), { kcal: 100, bpm: 100 }), measured(timeAt(18, 20), timeAt(19), { kcal: 200, bpm: 130 })],
    timeAt(19),
  );
  assert.deepStrictEqual(found, { from: timeAt(18), to: timeAt(19), minutes: 60, kcal: 300, bpm: 120 });
  // two apps with the same workout count once
  assert.equal(
    watchWorkout.watchOf(
      logged(timeAt(18)),
      [measured(timeAt(18), timeAt(19), { kcal: 300 }), measured(timeAt(18, 1), timeAt(19, 1), { kcal: 310 })],
      timeAt(19, 2),
    ).kcal,
    300,
  );
  // typed in at home, after the gym: the watch's is the one before
  const typedLater = logged(timeAt(20, 30), { finished: true, finishedAt: timeAt(20, 40) });
  found = watchWorkout.watchOf(typedLater, [measured(timeAt(10), timeAt(11)), measured(timeAt(18), timeAt(19), { kcal: 350 })], timeAt(21));
  assert.equal(found.from, timeAt(18));
  assert.equal(watchWorkout.watchEnd({ ...typedLater, watch: found }), null);
  assert.equal(watchWorkout.watchOf(logged(timeAt(23)), [measured(timeAt(18), timeAt(19))], timeAt(23, 30)), null);
  // finished here before a second, unrelated one
  assert.equal(
    watchWorkout.watchOf(logged(timeAt(10), { finished: true, finishedAt: timeAt(11) }), [measured(timeAt(18), timeAt(19))], timeAt(20)),
    null,
  );
  // forgotten open in the morning
  assert.equal(watchWorkout.watchOf(logged(timeAt(9), { lastAt: timeAt(10) }), [measured(timeAt(18), timeAt(19))], timeAt(20)), null);
});

test('only what is new changes the training, and it ends with the watch', () => {
  const fromWatch = [measured(timeAt(18), timeAt(19), { minutes: 55, kcal: 400, bpm: 120 })];
  const joined = watchWorkout.withWatch(before, fromWatch, [today, '2026-12-22'], timeAt(19, 2));
  assert.notEqual(joined, before);
  assert.equal(joined.sessions[today].watch.kcal, 400);
  assert.equal(watchWorkout.withWatch(joined, fromWatch, [today], timeAt(19, 3)), joined);
  assert.equal(watchWorkout.withWatch(before, [], [today]), before);
  assert.equal(watchWorkout.withWatch(before, fromWatch, ['2026-12-20']), before);
  assert.equal(watchWorkout.withWatch(undefined, fromWatch, [today]), undefined);
  const reloaded = JSON.parse(JSON.stringify(joined));
  assert.equal(watchWorkout.withWatch(reloaded, fromWatch, [today], timeAt(19, 3)), reloaded);
  // finishing it ends it with the watch, and it says its minutes and calories
  const closed = training.closed(joined.sessions[today]);
  assert.equal(closed.finishedAt, timeAt(19));
  assert.equal(closed.finished, true);
  assert.equal(training.sessionMinutes(closed), 55);
  assert.equal(watchWorkout.watchOf(closed, fromWatch, timeAt(22)).kcal, 400);
  const after = { sessions: { [today]: closed } };
  assert.equal(training.sessionSummary(after, today).minutes, 55);
  const report = strength.workoutReport(after, {}, today);
  assert.equal(report.minutes, 55);
  assert.equal(report.watch, '400 kcal · 120 bpm');
  assert.equal(nutrition.workoutKcal({ training: after, body: { weights: {} }, plan: {} }, today), 400);
  const withoutKcal = {
    training: { sessions: { [today]: { ...closed, watch: { ...closed.watch, kcal: undefined } } } },
    body: { weights: { [today]: 80 } },
    plan: feature('plan').DEFAULT_PLAN,
  };
  const guess = nutrition.workoutKcal(withoutKcal, today);
  assert.ok(guess > 10 && guess < 30);
  // opened again to correct a set, it keeps its time
  const reopened = training.closed(training.reopened(closed, timeAt(22)));
  assert.equal(reopened.finishedAt, timeAt(19));
  // without a watch nothing changed
  const noWatch = training.closed(logged(timeAt(18), { lastAt: timeAt(18, 50) }));
  assert.ok(noWatch.finishedAt >= timeAt(18, 50));
  assert.equal(training.sessionMinutes({ startedAt: timeAt(18), finishedAt: timeAt(18, 50) }), 50);
  assert.equal(training.sessionMinutes({}), null);
  assert.equal(strength.workoutReport({ sessions: { [today]: noWatch } }, {}, today).watch, '');
});

test('a start on the watch opens one here, once', () => {
  assert.ok(watchWorkout.opensWorkout(before, '2026-12-24', timeAt(18), timeAt(18, 1)));
  assert.ok(!watchWorkout.opensWorkout(before, today, timeAt(18), timeAt(18, 1)));
  assert.ok(!watchWorkout.opensWorkout({ sessions: {} }, today, timeAt(10), timeAt(18)));
  assert.ok(!watchWorkout.opensWorkout({ sessions: {} }, today, timeAt(19), timeAt(18)));
  assert.ok(!watchWorkout.opensWorkout({ sessions: {} }, today, NaN, timeAt(18)));
});

test('the made-up person has some with and some without', () => {
  const demo = feature('demo').demoState((x) => ({ plan: feature('plan').DEFAULT_PLAN, ...x }), 1, setNow(today, '21:00'), 7);
  const all = Object.values(demo.training.sessions);
  const withWatch = all.filter((s) => s.watch);
  assert.ok(withWatch.length > all.length * 0.6 && withWatch.length < all.length);
  assert.ok(
    withWatch.every(
      (s) => s.watch.kcal > 180 && s.watch.kcal < 520 && s.watch.bpm >= 112 && s.watch.minutes === training.sessionMinutes(s),
    ),
  );
});

test('a walk before the gym is not the gym, and typing slowly or after midnight changes nothing', () => {
  const at = (day, hours, minutes = 0) => new Date(2026, 11, day, hours, minutes).getTime();
  const lift = { name: 'Bench press', sets: [{ kg: 60, reps: 8, done: true }] };
  const typed = (from, to, extra) => ({ startedAt: from, lastAt: to, finishedAt: to, finished: true, exercises: [lift], ...extra });
  const timed = (from, to, kcal) => ({ start: from, end: to, minutes: (to - from) / 6e4, kcal, bpm: 100 });
  const evening = typed(at(24, 18, 30), at(24, 19, 30));
  assert.equal(watchWorkout.watchOf(evening, [timed(at(24, 17), at(24, 17, 10), 50)]), null, 'ten minutes of core');
  const after = typed(at(24, 19, 35), at(24, 19, 40));
  assert.equal(watchWorkout.watchOf(after, [timed(at(24, 18, 30), at(24, 19, 30), 400)]).kcal, 400, 'typed in after the gym');
  assert.equal(watchWorkout.watchOf(evening, [timed(at(24, 18, 28), at(24, 19, 32), 400)]).minutes, 64);

  const late = { sessions: { '2026-12-23': typed(at(23, 23, 10), at(24, 0, 2), { finishedAt: at(23, 23, 57) }) } };
  assert.equal(training.workoutDay(late, at(24, 0, 3)), '2026-12-23', 'its report stays past midnight');
  const early = { sessions: { '2026-12-23': typed(at(23, 18), at(23, 19)) } };
  assert.equal(training.workoutDay(early, at(24, 8)), '2026-12-24', 'and then it goes');
});
