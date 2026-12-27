/** Protects a workout started on the watch: it opens the right one here, once, on the day it began. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource, hasFile } = require('./harness.cjs');

if (!hasFile('src/features/workoutStart.js')) return void test.skip('starting on the watch is not on this branch');
const app = createApp();
const { feature } = app;
const workoutStart = feature('workoutStart');
const training = feature('training');
const programs = feature('programs');

const timeAt = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const finished = (prog, i, s) => {
  const opened = training.makeSession(prog, prog.days[i].id);
  return {
    ...opened,
    ...s,
    finished: true,
    startedAt: 1,
    finishedAt: 2,
    exercises: opened.exercises.map((e) => ({ ...e, sets: e.sets.map(() => ({ kg: 50, reps: 8, done: true })) })),
  };
};
test('the next workout of the program, once, on the day it began', () => {
  for (const program of programs.PROGRAMS) {
    const mine = training.fromLibrary(program.key, 'x');
    const days = mine.days.length;
    const nothingYet = { ...training.EMPTY_TRAINING, programs: [mine], programId: 'x', sessions: {} };
    let opened = workoutStart.startedOnWatch(nothingYet, timeAt(23, 18), timeAt(23, 18, 1));
    assert.deepStrictEqual(opened, { day: '2026-12-23', dayId: mine.days[0].id, name: mine.days[0].name, logKg: true });
    assert.deepStrictEqual(workoutStart.nextUp(nothingYet, '2026-12-23'), { name: mine.days[0].name, busy: null });
    const oneDone = { ...nothingYet, sessions: { '2026-12-21': finished(mine, 0, { logKg: false }) } };
    opened = workoutStart.startedOnWatch(oneDone, timeAt(23, 18), timeAt(23, 20));
    assert.equal(opened.dayId, mine.days[1 % days].id);
    assert.equal(opened.logKg, false);
    const alreadyToday = { ...oneDone, sessions: { ...oneDone.sessions, '2026-12-23': finished(mine, 1 % days) } };
    assert.equal(workoutStart.startedOnWatch(alreadyToday, timeAt(23, 18), timeAt(23, 18, 1)), null);
    assert.deepStrictEqual(workoutStart.nextUp(alreadyToday, '2026-12-23'), { name: mine.days[2 % days].name, busy: '2026-12-23' });
    // opened hours later, never told, or from the future
    for (const [x, now] of [
      [timeAt(23, 10), timeAt(23, 18)],
      [0, timeAt(23, 18)],
      [undefined, timeAt(23, 18)],
      [timeAt(23, 19), timeAt(23, 18)],
    ])
      assert.equal(workoutStart.startedOnWatch(oneDone, x, now), null);
    // started before midnight and opened after it: it belongs to the day it began
    opened = workoutStart.startedOnWatch(oneDone, timeAt(23, 23, 50), timeAt(24, 0, 20));
    assert.equal(opened.day, '2026-12-23');
  }
  // no program at all: an empty one
  const emptyProgram = {
    ...training.EMPTY_TRAINING,
    programs: [{ id: 'e', name: 'Empty', perWeek: 3, days: [] }],
    programId: 'e',
    sessions: {},
  };
  assert.equal(workoutStart.startedOnWatch(emptyProgram, timeAt(23, 18), timeAt(23, 18, 1)).dayId, null);
});

test('what the phone calls exists on the other side, in Swift', () => {
  const sync = readSource('src/features/ShortcutsSync.ios.js');
  const swift = readSource('modules/alter-shortcuts/ios/AlterShortcutsModule.swift');
  for (const call of sync.matchAll(/native\.(\w+)\(/g))
    if (call[1] !== 'addListener') assert.ok(swift.includes(`Function("${call[1]}")`), call[1]);
  for (const call of sync.matchAll(/addListener\('(\w+)'/g)) assert.ok(swift.includes(`Events("${call[1]}")`), call[1]);
  const health = readSource('src/features/health.js');
  const healthSwift = readSource('modules/alter-health/ios/AlterHealthModule.swift');
  for (const call of health.matchAll(/\bh\.(\w+)\(/g)) assert.ok(healthSwift.includes(`Function("${call[1]}")`), call[1]);
  assert.ok(healthSwift.includes('Events("onWorkout")'));
});
