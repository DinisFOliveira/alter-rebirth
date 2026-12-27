/** Protects strength: the muscle map, what counts as a lift, milestones (once, never for old data), the report of a workout, and speed. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, bestTime } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;
const bodyMap = feature('bodyMap');
const strength = feature('strength');
const training = feature('training');
const { MUSCLES } = feature('exercises');

// the drawing

const sets = (...x) => x.map(([kg, reps, more]) => ({ kg, reps, done: true, ...more }));
const workout = (ex, more) => ({
  program: 'p',
  day: 'd1',
  name: 'A',
  finished: true,
  startedAt: 1000,
  finishedAt: 1000 + 3600000,
  exercises: Object.entries(ex).map(([name, sets]) => ({ name, sets })),
  ...more,
});
const PROGRAM = {
  id: 'p',
  name: 'P',
  perWeek: 3,
  days: [
    {
      id: 'd1',
      name: 'A',
      exercises: [
        { name: 'Bench press', sets: 3 },
        { name: 'Squat', sets: 3 },
        { name: 'Lateral raise', sets: 3 },
        { name: 'Pull-up', sets: 3 },
        { name: 'Plank', sets: 2 },
      ],
    },
    { id: 'd2', name: 'B', exercises: [{ name: 'Squat', sets: 2 }] },
  ],
};
const history = (sessions, x) => ({ programs: [PROGRAM], programId: 'p', sessions, ...x });
let log;
let reached;
test('the drawing of the body, and which muscle a tap is on', () => {
  const paths = [
    bodyMap.BODY_PATH,
    bodyMap.JOINT_PATH.front,
    bodyMap.JOINT_PATH.back,
    ...bodyMap.BODY_PLATES.front.map((p) => p.d),
    ...bodyMap.BODY_PLATES.back.map((p) => p.d),
  ];
  for (const d of paths) {
    assert.ok(d.length > 20);
    assert.ok(!/NaN|undefined|Infinity/.test(d), d.slice(0, 80));
  }
  assert.deepEqual(
    [...new Set([...bodyMap.BODY_PLATES.front, ...bodyMap.BODY_PLATES.back].map((p) => p.muscle))].sort(),
    Object.keys(MUSCLES).sort(),
  );
  const middle = bodyMap.BODY_W / 2;
  for (const side of ['front', 'back'])
    for (const p of bodyMap.BODY_PLATES[side]) {
      const x = p.points.reduce((n, q) => n + q[0], 0) / p.points.length;
      const y = p.points.reduce((n, q) => n + q[1], 0) / p.points.length;
      for (const s of [1, -1]) assert.equal(bodyMap.muscleAt(side, middle + s * x, y), p.muscle, side + ' ' + p.muscle);
      for (const [px, py] of p.points) {
        assert.ok(px >= 0 && px <= middle && py >= 0 && py <= bodyMap.BODY_H);
      }
    }
  assert.equal(bodyMap.muscleAt('front', middle, 20), null);
  assert.equal(bodyMap.muscleAt('front', 2, 330), null);
  assert.equal(bodyMap.muscleAt('front', NaN, NaN), null);
});

test('how much work a muscle had', () => {
  assert.deepEqual(
    ['none', 'some', 'enough', 'enough', 'over'].join(),
    [0, 3, 10, 20, 21].map((n) => strength.muscleLoad('chest', n).state).join(),
  );
  assert.equal(strength.muscleLoad('calves', 6).state, 'enough');
  assert.equal(strength.muscleLoad('chest', 5).part, 0.5);
  assert.equal(strength.muscleLoad('chest', 99).part, 1);
  assert.equal(strength.muscleLoad('chest', undefined).state, 'none');
  // lifts
});

test('milestones of a lift, once', () => {
  log = history({
    '2026-01-01': workout({ 'Bench press': sets([60, 8], [60, 5]) }),
    '2026-01-08': workout({ 'Bench press': sets([62.5, 8]) }),
    '2026-01-15': workout({ 'Bench press': sets([65, 7], [100, 1, { done: false }], [100, 5, { type: 'warmup' }]) }),
  });
  let lift = strength.liftOf(log, 'Bench press');
  assert.equal(lift.points.length, 3);
  assert.equal(lift.unit, 'kg');
  assert.ok(Math.abs(lift.points[0].v - 76) < 0.01);
  assert.ok(Math.abs(lift.points[2].v - 80.17) < 0.01);
  assert.deepEqual(strength.milestonesOn(log, {}, '2026-01-01'), []);
  assert.deepEqual(strength.milestonesOn(log, {}, '2026-01-08'), []);
  reached = strength.milestonesOn(log, {}, '2026-01-15');
  assert.deepEqual(
    reached.map((x) => [x.key, x.value]),
    [['Bench press', 80]],
  );
  assert.equal(strength.milestoneText(reached[0]), 'Bench press: 80 kg');
  assert.equal(strength.milestoneFrom(reached[0]), 'Your estimated max, from 65 kg × 7');
  assert.equal(strength.freshMilestones(log, {}, '2026-01-15').length, 1);
  let cheered = strength.withCheered(undefined, reached);
  assert.deepEqual(cheered, { 'Bench press': 80 });
  assert.equal(strength.freshMilestones({ ...log, cheered: cheered }, {}, '2026-01-15').length, 0);
  assert.deepEqual(strength.withCheered({ 'Bench press': 100 }, reached), { 'Bench press': 100 });
  // exactly 80: 60 x 10
  log = history({ '2026-01-01': workout({ 'Bench press': sets([60, 8]) }), '2026-01-08': workout({ 'Bench press': sets([60, 10]) }) });
  assert.equal(strength.milestonesOn(log, {}, '2026-01-08')[0].value, 80);
});

test('two steps at once, your own weight, and holds', () => {
  log = history({
    '2026-01-01': workout({ Squat: sets([50, 5]) }),
    '2026-01-02': workout({ Squat: sets([100, 5]), 'Bench press': sets([80, 5]) }),
    '2026-01-03': workout({ Squat: sets([80, 5]) }),
  });
  assert.deepEqual(
    strength.milestonesOn(log, {}, '2026-01-02').map((x) => x.value),
    [100],
  );
  assert.deepEqual(strength.milestonesOn(log, {}, '2026-01-03'), []);
  // own weight: once, also when you got heavier since
  log = history({
    '2026-01-01': workout({ 'Bench press': sets([60, 5]) }),
    '2026-01-10': workout({ 'Bench press': sets([65, 5]) }),
    '2026-03-10': workout({ 'Bench press': sets([67.5, 5]) }),
  });
  let weights = { '2026-01-01': 75 };
  reached = strength.milestonesOn(log, weights, '2026-01-10');
  assert.deepEqual(
    reached.map((x) => [x.key, x.value]),
    [['Bench press×', 1]],
  );
  assert.equal(strength.milestoneText(reached[0]), 'Bench press: your own weight');
  weights = { '2026-01-01': 75, '2026-03-09': 77 };
  assert.deepEqual(strength.milestonesOn(log, weights, '2026-03-10'), []);
  assert.equal(strength.weightOn(weights, '2026-02-01'), 75);
  assert.equal(strength.weightOn(weights, '2025-01-01'), 75);
  assert.equal(strength.weightOn({}, '2026-01-01'), null);
  assert.equal(strength.weightOn(undefined, 'x'), null);
  log = history({ '2026-01-01': workout({ 'Bench press': sets([60, 5]) }), '2026-01-10': workout({ 'Bench press': sets([75, 5]) }) });
  reached = strength.freshMilestones(log, { '2026-01-01': 75 }, '2026-01-10');
  assert.deepEqual(
    reached.map((x) => x.key),
    ['Bench press×', 'Bench press'],
  );
  // small lifts, holds, only ticked, reps
  log = history({
    '2026-01-01': workout({ 'Lateral raise': sets([10, 12]), Plank: sets([0, 30]), 'Pull-up': sets([0, 8]), Squat: sets([null, 8]) }),
    '2026-01-02': workout({ 'Lateral raise': sets([20, 12]), Plank: sets([0, 90]), 'Pull-up': sets([null, 10]), Squat: sets([null, 12]) }),
  });
  assert.deepEqual(
    strength.milestonesOn(log, {}, '2026-01-02').map((x) => [x.key, x.value, x.unit]),
    [['Pull-up', 10, 'reps']],
  );
  assert.equal(strength.liftOf(log, 'Plank'), null);
  assert.equal(strength.liftOf(log, 'Squat'), null);
  assert.equal(strength.liftOf(log, 'Nope'), null);
  assert.equal(strength.milestoneText(strength.milestonesOn(log, {}, '2026-01-02')[0]), 'Pull-up: 10 reps');
  assert.equal(strength.liftOf(history({ '2026-01-01': workout({ 'Pull-up': sets([0, 8], [10, 5]) }) }), 'Pull-up'), null);
});

test('the lifts on the card', () => {
  let lifts = strength.mainLifts(log, {}, '2026-01-02');
  assert.deepEqual(
    lifts.map((x) => x.name),
    ['Pull-up', 'Lateral raise'],
  );
  assert.equal(lifts[0].next.value, 15);
  assert.equal(lifts[0].change, 2);
  assert.equal(lifts[1].next.value, 30);
  log = history({
    '2026-01-01': workout({ 'Bench press': sets([60, 6]), Deadlift: sets([100, 5]) }),
    '2026-01-05': workout({ Squat: sets([80, 5]) }),
  });
  lifts = strength.mainLifts(log, { '2026-01-01': 75 }, '2026-01-05');
  assert.deepEqual(
    lifts.map((x) => x.name),
    ['Bench press', 'Squat', 'Deadlift'],
  );
  assert.deepEqual(lifts[0].next, { value: 75, times: 1 });
  assert.deepEqual(lifts[1].next, { value: 100 });
  assert.deepEqual(strength.mainLifts({ sessions: {} }, {}, '2026-01-01'), []);
  assert.deepEqual(strength.mainLifts({}, undefined, '2026-01-01'), []);
  assert.deepEqual(strength.milestonesOn({ sessions: {} }, {}, '2026-01-01'), []);
  assert.equal(strength.workoutReport({ sessions: {} }, {}, '2026-01-01'), null);
});

test('everything ever lifted, and what weighs as much', () => {
  assert.equal(
    strength.totalLifted(
      history({
        '2026-01-01': workout({
          'Bench press': sets([60, 10], [60, 10, { type: 'warmup' }], [60, 10, { done: false }]),
          Plank: sets([10, 60]),
        }),
      }),
    ),
    600,
  );
  assert.equal(strength.totalLifted({}), 0);
  for (let i = 1; i < strength.HEAVY.length; i++) assert.ok(strength.HEAVY[i].tonnes > strength.HEAVY[i - 1].tonnes);
  assert.equal(strength.ladder(0).last, null);
  assert.equal(strength.ladder(0).next.name, 'a grand piano');
  assert.equal(strength.ladder(12999).last.name, 'a T. rex');
  assert.equal(strength.ladder(13000).last.name, 'a school bus');
  assert.equal(strength.ladder(9e7).next, null);
  assert.equal(strength.ladder(9e7).progress, 1);
  for (const [kg, x] of [
    [640.9, '640 kg'],
    [999.9, '999 kg'],
    [1000, '1 tonne'],
    [12999, '12.9 tonnes'],
    [12400, '12.4 tonnes'],
    [13000, '13 tonnes'],
    [99990, '99.9 tonnes'],
    [1240500, '1,240 tonnes'],
  ])
    assert.equal(strength.weightText(kg), x);
});

test('when each muscle was trained', () => {
  log = history({
    '2026-01-01': workout({ 'Bench press': sets([60, 5], [60, 5]), Squat: sets([80, 5]) }),
    '2026-01-05': workout({ Squat: sets([80, 5]) }),
  });
  assert.deepEqual(strength.lastTrained(log, '2026-01-04'), { chest: '2026-01-01', quads: '2026-01-01' });
  assert.equal(strength.lastTrained(log, '2026-01-09').quads, '2026-01-05');
  assert.deepEqual(
    strength.daysFor(log, 'quads').map((d) => [d.name, d.sets]),
    [
      ['A', 3],
      ['B', 2],
    ],
  );
  assert.deepEqual(strength.daysFor(log, 'calves'), []);
  assert.deepEqual(strength.musclesIn(log, log.sessions['2026-01-01']), [
    ['chest', 2],
    ['quads', 1],
  ]);
});

test('finishing a workout keeps what is filled in', () => {
  // finishing: what is filled in counts, unless the app closes it
  const unfinished = {
    name: 'A',
    finished: false,
    startedAt: Date.now() - 60000,
    exercises: [
      { name: 'Bench press', sets: [...sets([60, 8]), { kg: 60, reps: 8, done: false }, { kg: null, reps: null, done: false }] },
      { name: 'Squat', sets: [{ kg: null, reps: 5, done: false }] },
    ],
  };
  let closed = training.closed(unfinished);
  assert.equal(closed.finished, true);
  assert.ok(closed.finishedAt > 0);
  assert.deepEqual(
    closed.exercises.map((e) => [e.name, e.sets.length, e.sets.every((x) => x.done)]),
    [['Bench press', 2, true]],
  );
  assert.equal(training.closed(unfinished, { tickedOnly: true }).exercises[0].sets.length, 1);
  assert.equal(unfinished.exercises[0].sets.length, 3);
});

test('the report of a workout', () => {
  log = history({
    '2026-01-01': workout({ 'Bench press': sets([60, 8], [60, 8]) }),
    '2026-01-08': workout({ 'Bench press': sets([65, 8], [65, 7], [65, 6]), Plank: sets([0, 40]) }),
  });
  let report = strength.workoutReport(log, {}, '2026-01-08');
  assert.equal(report.minutes, 60);
  assert.equal(report.sets, 4);
  assert.equal(report.reps, 21);
  assert.equal(report.kg, 65 * 21);
  assert.deepEqual(report.last, { day: '2026-01-01', sets: 2, kg: 960 });
  assert.deepEqual(
    report.records.map((x) => [x.name, x.set.kg, x.set.reps]),
    [['Bench press', 65, 8]],
  );
  assert.equal(report.milestones[0].value, 80);
  assert.equal(report.passed.name, 'a white rhino');
  assert.deepEqual(report.muscles, [
    ['chest', 3],
    ['core', 1],
  ]);
  report = strength.workoutReport(log, {}, '2026-01-01');
  assert.equal(report.last, null);
  assert.deepEqual(report.records, []);
  assert.equal(
    strength.workoutReport(
      history({ '2026-01-01': workout({ 'Bench press': sets([null, 8]) }, { startedAt: undefined }) }),
      undefined,
      '2026-01-01',
    ).minutes,
    null,
  );
  assert.equal(
    strength.workoutReport(
      history({
        '2026-01-01': workout({ Squat: sets([80, 5]) }, { program: null, name: 'Workout' }),
        '2026-01-02': workout({ Squat: sets([80, 5]) }, { program: null, name: 'Workout' }),
      }),
      {},
      '2026-01-02',
    ).last,
    null,
  );
});

test('two years of training are still fast', () => {
  const twoYears = {};
  const weighIns = {};
  const names = ['Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Barbell row', 'Lat pulldown', 'Lateral raise'];
  for (let i = 0; i < 730; i++) {
    const d = dates.dayKey(dates.addDays(new Date(2025, 0, 1), i));
    weighIns[d] = 70 + i / 100;
    if (i % 7 < 5)
      twoYears[d] = workout(
        Object.fromEntries(names.map((n) => [n, sets([50 + i / 20, 8], [50 + i / 20, 8], [50 + i / 20, 7], [50 + i / 20, 6])])),
      );
  }
  const day = Object.keys(twoYears).pop();
  assert.ok(
    strength.mainLifts(history(twoYears), weighIns, day).every((x) => x.points.length <= 40 && x.points[x.points.length - 1].day === day),
  );
  const ms = bestTime(() => {
    const x = history({ ...twoYears });
    strength.mainLifts(x, weighIns, day);
    strength.totalLifted(x);
    strength.lastTrained(x, day);
    strength.workoutReport(x, weighIns, day);
    strength.freshMilestones(x, weighIns, day);
  });
  assert.ok(ms < 120, 'too slow: ' + ms);
});
