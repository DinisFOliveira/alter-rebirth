/** Protects workouts that come from Apple Health: counted once next to what you typed, gone when deleted, and added to the calories of the day. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature, open, state } = app;
const healthExercise = feature('healthExercise');
const nutrition = feature('nutrition');
const today = '2026-12-25';
const yesterday = '2026-12-24';
const days = feature('healthData').lastDays(today, 14);
setNow(today, '21:00');

const timeAt = (d, h, m = 0) => {
  const [y, mo, exercise] = d.split('-').map(Number);
  return new Date(y, mo - 1, exercise, h, m).getTime();
};
const workout = (d, h, min, type, kcal, x = {}) => ({
  start: timeAt(d, h),
  end: timeAt(d, h) + min * 60000,
  minutes: min,
  type,
  kcal,
  bpm: 120,
  strength: 0,
  cardio: 0,
  stretch: 0,
  ...x,
});
const football = workout(today, 17, 62, 41, 540.4, { cardio: 1 });
const gym = workout(today, 10, 60, 50, 380, { strength: 1 });
const run = workout(yesterday, 9, 30, 37, 300, { cardio: 1 });
const base = { goal: { mode: 'custom' }, exercise: {} };
let counted;
const demo = demoPerson(app, today, 1);
const personWith = (goal, ex, session) => ({
  ...demo,
  nutrition: { ...demo.nutrition, goal: goal ? demo.nutrition.goal : { mode: 'plan' }, exercise: { [today]: ex } },
  training: { ...demo.training, sessions: session ? { [today]: session } : {} },
});
test('workouts of the watch are listed on their day', () => {
  counted = healthExercise.withHealthExercise(base, [run, gym, football], days, { first: true });
  assert.deepEqual(counted.exercise[today], [
    { id: 'h' + gym.start, name: 'Strength training', kcal: 380, minutes: 60, at: '10:00', from: 'health', strength: true },
    { id: 'h' + football.start, name: 'Football', kcal: 540, minutes: 62, at: '17:00', from: 'health' },
  ]);
  assert.equal(counted.exercise[yesterday][0].name, 'Running');
  assert.equal(healthExercise.withHealthExercise(counted, [run, gym, football], days), counted, 'nothing new: the same object');
  assert.deepEqual(base.exercise, {});
});

test('nothing is lost when Health is not allowed, and what you leave out stays out', () => {
  assert.equal(healthExercise.withHealthExercise(counted, [], days), counted);
  assert.equal(healthExercise.withHealthExercise(counted, null, days), counted);
  // deleted in Health: it goes here too; the calories arrive late: they change
  assert.deepEqual(
    healthExercise.withHealthExercise(counted, [run, gym], days).exercise[today].map((e) => e.name),
    ['Strength training'],
  );
  assert.equal(healthExercise.withHealthExercise(counted, [run, gym, { ...football, kcal: 600 }], days).exercise[today][1].kcal, 600);
  // left out: it stays out, and only that one
  let leftOut = {
    ...counted,
    exercise: { ...counted.exercise, [today]: healthExercise.withoutExercise(counted.exercise[today], 'h' + football.start) },
  };
  leftOut = healthExercise.withHealthExercise(leftOut, [run, gym, football], days);
  assert.deepEqual(
    leftOut.exercise[today].filter((e) => !e.gone).map((e) => e.name),
    ['Strength training'],
  );
  assert.equal(healthExercise.withHealthExercise(leftOut, [run, gym, football], days), leftOut);
});

test('what you typed is not counted twice', () => {
  const typed = {
    ...base,
    exercise: { [today]: [{ id: 't1', name: 'Football, 60 min', kcal: 530 }], [yesterday]: [{ id: 't2', name: 'Run', kcal: 200 }] },
  };
  assert.deepEqual(healthExercise.withHealthExercise(typed, [football], days, { first: true }), typed);
  assert.equal(healthExercise.withHealthExercise(typed, [football, gym], days).exercise[today].length, 2);
  assert.ok(!healthExercise.withHealthExercise(typed, [football, run], days, { first: true }).exercise[yesterday].some((e) => e.from));
  assert.ok(healthExercise.withHealthExercise(typed, [football, run], days).exercise[yesterday].some((e) => e.from));
  assert.deepEqual(healthExercise.withoutExercise(typed.exercise[today], 't1'), []);
});

test('two apps with the same run, and workouts without calories', () => {
  const strava = { ...football, start: football.start + 120000, kcal: 500, type: 3000 };
  assert.deepEqual(
    healthExercise
      .withHealthExercise(
        base,
        [football, strava, workout(today, 12, 0.5, 37, 20), workout(today, 13, 40, 57, 0), workout(today, 14, 20, 3000, 90)],
        days,
      )
      .exercise[today].map((e) => [e.name, e.kcal, !!e.guess]),
    [
      ['Yoga', 70, true],
      ['Workout', 90, false],
      ['Football', 540, false],
    ],
  );
  // a two minute test counts, a guess follows your weight, gives way to the real number, and isn't counted next to one you typed
  assert.equal(healthExercise.withHealthExercise(base, [workout(today, 12, 2, 37, 20)], days).exercise[today][0].kcal, 20);
  const noKcal = workout(today, 17, 60, 41, 0, { cardio: 1 });
  assert.equal(healthExercise.withHealthExercise(base, [noKcal], days, { kg: 80 }).exercise[today][0].kcal, 560);
  counted = healthExercise.withHealthExercise(healthExercise.withHealthExercise(base, [noKcal], days), [football], days);
  assert.equal(counted.exercise[today].length, 1);
  assert.equal(counted.exercise[today][0].kcal, 540);
  assert.ok(!counted.exercise[today][0].guess);
  assert.equal(
    healthExercise.withHealthExercise({ ...base, exercise: { [today]: [{ id: 't9', name: 'Football', kcal: 600 }] } }, [noKcal], days)
      .exercise[today].length,
    1,
  );
  counted = healthExercise.withHealthExercise(base, [run, gym, football], days, { first: true });
});

test('the calories they give back', () => {
  counted = healthExercise.withHealthExercise(base, [run, gym, football], days, { first: true });
  // the calories: your own goal gets them all, the year plan already has the gym
  const session = Object.values(demo.training.sessions)
    .filter((x) => x.watch?.kcal)
    .pop();

  const twoWorkouts = counted.exercise[today];
  let exercise = nutrition.dayExercise(personWith(true, twoWorkouts, null), today);
  assert.equal(exercise.kcal, 920);
  assert.ok(!exercise.list.some((e) => e.planned));
  exercise = nutrition.dayExercise(personWith(false, twoWorkouts, null), today);
  assert.equal(exercise.kcal, 540);
  assert.deepEqual(
    exercise.list.map((e) => !!e.planned),
    [true, false],
  );
  // the workout finished here and the watch's own are one
  exercise = nutrition.dayExercise(personWith(true, twoWorkouts, session), today);
  assert.equal(exercise.kcal, 920);
  assert.equal(exercise.list.length, 2);
  exercise = nutrition.dayExercise(personWith(true, [], session), today);
  assert.equal(exercise.kcal, session.watch.kcal);
  assert.ok(exercise.list[0].auto);
  exercise = nutrition.dayExercise(personWith(false, [], session), today);
  assert.equal(exercise.kcal, 0);
  assert.ok(exercise.list[0].planned);
  const { watch, ...withoutWatch } = session;
  assert.equal(nutrition.dayExercise(personWith(false, [], withoutWatch), today).list.length, 0);
  assert.ok(nutrition.dayExercise(personWith(true, [], withoutWatch), today).kcal > 0);
  exercise = nutrition.dayExercise(personWith(true, healthExercise.withoutExercise(twoWorkouts, 'h' + gym.start), session), today);
  assert.equal(exercise.kcal, 540, 'left out stays out');
});

test('through the store, and in the demo', () => {
  open(personWith(true, [], null));
  let actions = open();
  const goal = nutrition.kcalGoal(state(), today);
  actions.importHealth({ exercise: [football], firstExercise: true, days, today: today });
  actions = open();
  assert.equal(nutrition.kcalGoal(state(), today), goal + 540);
  actions.deleteBurn(today, 'h' + football.start);
  actions = open();
  assert.equal(nutrition.kcalGoal(state(), today), goal);
  actions.importHealth({ exercise: [football], days, today: today });
  open();
  assert.equal(nutrition.kcalGoal(state(), today), goal);
  actions = open();
  actions.addBurn(today, { name: 'Walk', kcal: 100 });
  actions = open();
  assert.equal(nutrition.kcalGoal(state(), today), goal + 100);
  // the demo shows it
  assert.ok(Object.values(demo.nutrition.exercise).flat().length > 5);
  assert.deepEqual(
    demo.nutrition.exercise[today].map((e) => e.name),
    ['Walking'],
  );
});
