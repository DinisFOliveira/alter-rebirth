/** Protects what the training page says next: the workout of the program, the weight to use, coming back after weeks off, stalls, and workouts past midnight. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;
const training = feature('training');
const { shiftDay } = dates;
const BENCH = 'Bench press';
const SQUAT = 'Back squat';

test('the next workout of the program, with your own in between', () => {
  const { PROGRAMS } = feature('programs');
  const program = training.fromLibrary(Array.isArray(PROGRAMS) ? PROGRAMS[0].key : Object.keys(PROGRAMS)[0], 'x');
  const dayId = (i) => program.days[i].id;
  const done = (se) => ({
    ...se,
    finished: true,
    exercises: (se.exercises.length ? se.exercises : [training.newExercise('Bicep curl', 1)]).map((e) => ({
      ...e,
      sets: [{ kg: 20, reps: 10, done: true }],
    })),
  });
  const own = done(training.makeSession(null, null));
  const one = done(training.makeSession(program, dayId(0)));
  const two = done(training.makeSession(program, dayId(1)));
  const nextDay = (sessions) => training.nextDay({ sessions }, program, '2026-12-23');
  const next = {
    after1: nextDay({ '2026-12-20': one }),
    free: nextDay({ '2026-12-20': one, '2026-12-21': own }),
    free2: nextDay({ '2026-12-18': one, '2026-12-20': two, '2026-12-21': own, '2026-12-22': own }),
    only: nextDay({ '2026-12-21': own }),
    other: nextDay({ '2026-12-20': one, '2026-12-21': { ...one, program: 'old', day: 'zz', name: 'Something else' } }),
  };
  assert.equal(next.after1, dayId(1));
  assert.equal(next.free, dayId(1));
  assert.equal(next.free2, dayId(2 % program.days.length));
  assert.equal(next.only, dayId(0));
  assert.equal(next.other, dayId(0));
});

const bench = training.exerciseInfo('Bench press');
const sets = (...x) => ({ sets: x.map(([kg, reps]) => ({ kg, reps, done: true })) });
test('the weight goes up when every set gets there', () => {
  const suggest = (...x) => training.suggestion('Bench press', sets(...x), bench);
  assert.equal(bench.reps.join(), '6,10');
  assert.equal(suggest([80, 10], [80, 9], [80, 8]).text, 'Get every set to 10 reps at 80 kg, then the weight goes up.');
  assert.equal(suggest([80, 10], [80, 10]).kg, 82.5);
  assert.equal(suggest([80, 8], [80, 8]).text, 'Beat 80 kg × 8: one more rep on at least one set.');
});

test('20 weeks of doing what it says', () => {
  let strongest = 90;
  let lastWorkout = sets([60, 8], [60, 8], [60, 7]);
  let raises = 0;
  let weight = 60;
  for (let w = 0; w < 40; w++) {
    strongest += 0.35;
    const tip = training.suggestion('Bench press', lastWorkout, bench);
    const kg = tip.kg;
    assert.ok(kg - weight <= 2.5 && kg >= weight, 'steps ' + weight + '→' + kg);
    if (kg > weight) raises++;
    weight = kg;
    const repsLeft = (k) => Math.max(3, Math.min(12, Math.round((strongest / kg - 1) * 30 - k)));
    lastWorkout = sets([kg, Math.min(repsLeft(0), 10)], [kg, Math.min(repsLeft(1), 10)], [kg, Math.min(repsLeft(2), 10)]);
  }
  assert.ok(raises > 5 && weight / strongest > 0.7 && weight / strongest < 0.85, 'ends at ' + weight + ' of ' + strongest);
});

const today = '2027-02-01';
const workout = (name, ...sets) => ({ finished: true, exercises: [{ name, sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) }] });
const daysAgo = (o) => ({
  sessions: Object.fromEntries(Object.entries(o).map(([b, s]) => [shiftDay(today, -b), s])),
  custom: {},
  programs: [],
});
const suggest = (t, name = BENCH, x = {}) => {
  const last = training.lastTime(t, name, today);
  return training.suggestion(name, last, training.exerciseInfo(name), { off: training.weeksOff(t, last, today), ...x });
};
test('after weeks off it starts lighter', () => {
  let history = daysAgo({ 3: workout(BENCH, [80, 8]) });
  assert.equal(training.weeksOff(history, training.lastTime(history, BENCH, today), today), 0);
  assert.match(suggest(history).text, /^Beat 80 kg × 8/);
  assert.match(suggest(history, BENCH, { cutting: true }).text, /^Match 80 kg × 8\. Holding/);
  history = daysAgo({ 21: workout(BENCH, [80, 10], [80, 10]) });
  const suggested = suggest(history);
  assert.deepEqual([suggested.kg, suggested.up], [70, undefined]);
  assert.match(suggested.text, /^3 weeks off: start at 70 kg/);
  assert.equal(suggest(daysAgo({ 40: workout(BENCH, [80, 8]) })).kg, 62.5);
  history = daysAgo({
    30: workout(BENCH, [80, 8]),
    28: workout(SQUAT, [100, 8]),
    26: workout(SQUAT, [100, 8]),
    2: workout(SQUAT, [80, 8]),
  });
  assert.equal(training.weeksOff(history, training.lastTime(history, BENCH, today), today), 3, 'the break was in between');
  history = daysAgo(Object.fromEntries([[30, workout(BENCH, [80, 8])], ...[27, 20, 13, 6].map((b) => [b, workout(SQUAT, [100, 8])])]));
  assert.equal(training.weeksOff(history, training.lastTime(history, BENCH, today), today), 0, 'swapped out while training on');
  assert.match(suggest(daysAgo({ 21: workout('Pull-up', [0, 9]) }), 'Pull-up').text, /3 weeks off: stop 3 reps early/);
  assert.equal(
    training.weeksOff(daysAgo({}), training.lastTime({ ...daysAgo({}), baseline: { [BENCH]: { kg: 60, reps: 8 } } }, BENCH, today), today),
    0,
  );
});

test('a stall is four flat workouts, not building back up', () => {
  const stalled = (...x) =>
    training.isStalled(daysAgo(Object.fromEntries(x.map((v, i) => [(x.length - i) * 3, workout(BENCH, v)]))), BENCH, today);
  assert.equal(stalled([80, 8], [80, 8], [80, 8], [80, 8]), true);
  assert.equal(stalled([80, 8], [72.5, 8], [72.5, 9], [72.5, 10]), false);
  assert.equal(stalled([80, 8], [80, 7], [80, 8], [80, 7]), true);
  assert.equal(stalled([80, 8], [80, 9], [80, 8], [80, 8]), false);
});

const workouts = (o) => ({
  sessions: Object.fromEntries(
    Object.entries(o).map(([d, sets]) => [
      d,
      { finished: true, exercises: [{ name: 'Bench press', sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) }] },
    ]),
  ),
});
test('workouts ticked without a weight', () => {
  let history = workouts({ '2026-12-01': [[60, 8]], '2026-12-05': [[62.5, 8]], '2026-12-08': [[null, 9]], '2026-12-10': [[null, 9]] });
  assert.equal(training.lastTime(history, 'Bench press', '2026-12-12').day, '2026-12-10');
  assert.equal(training.lastTime(history, 'Bench press', '2026-12-12', { withKg: true }).day, '2026-12-05');
  assert.equal(training.lastTime(history, 'Bench press', '2026-12-10').day, '2026-12-08');
  assert.equal(
    training.suggestion('Bench press', training.lastTime(history, 'Bench press', '2026-12-12', { withKg: true })).kg,
    62.5,
    'the weight is remembered',
  );
  assert.equal(
    training.lastTime(workouts({ '2026-12-08': [[null, 9]] }), 'Bench press', '2026-12-12', { withKg: true }).day,
    '2026-12-08',
    'never weighed: the ticked one',
  );
  assert.equal(training.lastTime(workouts({}), 'Bench press', '2026-12-12', { withKg: true }), null);
  assert.equal(
    training.lastTime({ ...workouts({}), baseline: { 'Bench press': { kg: 50, reps: 8 } } }, 'Bench press', '2026-12-12', { withKg: true })
      .baseline,
    true,
  );
  // three ticked workouts after getting stronger: not a stall
  history = workouts({
    '2026-12-01': [[60, 8]],
    '2026-12-03': [[62.5, 8]],
    '2026-12-05': [[null, 9]],
    '2026-12-08': [[null, 9]],
    '2026-12-10': [[null, 9]],
  });
  assert.equal(training.isStalled(history, 'Bench press', '2026-12-12'), false);
  history = workouts({ '2026-12-01': [[60, 8]], '2026-12-03': [[60, 8]], '2026-12-05': [[60, 8]], '2026-12-08': [[60, 8]] });
  assert.equal(training.isStalled(history, 'Bench press', '2026-12-12'), true, 'a real one');
  history = workouts({ '2026-12-01': [[0, 12]], '2026-12-03': [[0, 12]], '2026-12-05': [[0, 11]], '2026-12-08': [[0, 11]] });
  assert.equal(training.isStalled(history, 'Bench press', '2026-12-12'), true, 'bodyweight goes by reps');
});

const timeAt = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const oneSet = { kg: 60, reps: 8, done: true };
const workoutAt = (d, h, x = {}) => ({
  finished: false,
  startedAt: timeAt(d, h),
  exercises: [{ name: 'Bench press', sets: [oneSet] }],
  ...x,
});
const sessions = (o) => ({ sessions: o });
test('a workout past midnight, and one you forgot to finish', () => {
  let history = sessions({ '2026-12-22': workoutAt(22, 23, { startedAt: timeAt(22, 23, 30) }) });
  assert.equal(training.workoutDay(history, timeAt(22, 23, 59)), '2026-12-22');
  assert.equal(training.workoutDay(history, timeAt(23, 0, 1)), '2026-12-22');
  assert.equal(training.workoutDay(history, timeAt(23, 5)), '2026-12-22');
  assert.equal(training.workoutDay(history, timeAt(23, 9)), '2026-12-23');
  assert.equal(training.forgottenWorkout(history, timeAt(23, 1)), null, 'still going');
  assert.equal(training.forgottenWorkout(history, timeAt(23, 9)), '2026-12-22', 'forgotten by the morning');
  // finished at half past midnight: still shown for a while; finished before it: a new day
  history = sessions({ '2026-12-22': workoutAt(22, 23, { finished: true, finishedAt: timeAt(23, 0, 30) }) });
  assert.equal(training.workoutDay(history, timeAt(23, 0, 40)), '2026-12-22');
  assert.equal(training.forgottenWorkout(history, timeAt(23, 9)), null);
  history = sessions({ '2026-12-22': workoutAt(22, 22, { finished: true, finishedAt: timeAt(22, 23, 30) }) });
  assert.equal(training.workoutDay(history, timeAt(23, 0, 40)), '2026-12-23');
  // today's own workout wins; an afternoon one is not "going" the next morning
  history = sessions({ '2026-12-22': workoutAt(22, 23), '2026-12-23': workoutAt(23, 1) });
  assert.equal(training.workoutDay(history, timeAt(23, 2)), '2026-12-23');
  assert.equal(training.forgottenWorkout(history, timeAt(23, 2)), '2026-12-22');
  // none ticked, older than a week, or saved before `finished` existed: left alone
  assert.equal(
    training.forgottenWorkout(
      sessions({ '2026-12-22': workoutAt(22, 18, { exercises: [{ name: 'x', sets: [{ kg: null, reps: null, done: false }] }] }) }),
      timeAt(23, 9),
    ),
    null,
  );
  assert.equal(training.forgottenWorkout(sessions({ '2026-12-10': workoutAt(10, 18) }), timeAt(23, 9)), null);
  const withoutFinished = workoutAt(22, 18);
  delete withoutFinished.finished;
  assert.equal(training.forgottenWorkout(sessions({ '2026-12-22': withoutFinished }), timeAt(23, 9)), null);
  assert.equal(training.workoutDay(undefined, timeAt(23, 9)), '2026-12-23');
  assert.equal(training.forgottenWorkout(undefined, timeAt(23, 9)), null);
});

test('when a workout ended', () => {
  assert.equal(training.endOf({ lastAt: timeAt(22, 19) }, timeAt(22, 19, 10)), timeAt(22, 19, 10));
  assert.equal(training.endOf({ lastAt: timeAt(22, 19) }, timeAt(22, 23)), timeAt(22, 19));
  assert.equal(training.endOf({}, timeAt(22, 23)), timeAt(22, 23));
});
