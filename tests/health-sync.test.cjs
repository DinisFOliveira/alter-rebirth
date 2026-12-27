/** Protects Apple Health, with a pretend one: what is read, saved, ticked and offered, nights that stay whole, and workouts ended on the watch. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const healthData = app.feature('healthData');
const today = '2026-12-24';

const timeAt = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const pretendHealth = (x = {}) => {
  const log = [];
  const health = {
    log,
    data: {
      weights: [],
      fat: [],
      sleep: [],
      steps: { total: 0, at: 0 },
      water: [],
      workouts: [],
      mindful: [],
      daylight: { total: 0, at: 0 },
      ...x,
    },
    isAvailable: () => true,
    asks: 0,
    news: false,
    denied: [],
    requestAuthorization: async () => {
      health.asks++;
      health.news = false;
      return true;
    },
    needsAsking: async () => health.news,
    savesDenied: () => health.denied,
  };
  const over = (k, f, t) => health.data[k].filter((s) => (s.end ?? s.at) >= f && (s.start ?? s.at) < t);
  const get = (k) => async (f, t) => {
    if (health.fail === true || health.fail?.includes?.(k)) throw new Error(k + ' failed');
    return Array.isArray(health.data[k]) ? over(k, f, t) : health.data[k];
  };
  health.readWeights = get('weights');
  health.readBodyFat = get('fat');
  health.readSleep = get('sleep');
  health.readSteps = get('steps');
  health.readWater = get('water');
  health.readWorkouts = get('workouts');
  health.readMindful = get('mindful');
  health.readDaylight = get('daylight');
  for (const k of ['Food', 'Water', 'Weight', 'Workout', 'Mood'])
    health['save' + k] = async (...v) => {
      log.push(['save' + k, ...v]);
      return !health.denied.includes(k.toLowerCase());
    };
  health.deleteWorkout = async (d) => {
    log.push(['deleteWorkout', d]);
    return true;
  };
  health.deleteMood = async (d) => {
    log.push(['deleteMood', d]);
    return true;
  };
  return health;
};
const habit = (id, name, x = {}) => ({ id, name, emoji: 'x', xp: 10, stat: 'body', ...x });
const person = (x = {}) => ({
  habits: [habit('w', '3L of water'), habit('s', '10,000 steps'), habit('g', 'Gym'), habit('c', 'Cardio'), habit('y', 'Stretch')],
  completions: {},
  journal: {},
  parts: {},
  sleep: {},
  water: {},
  body: { weights: {}, food: {}, inbody: [] },
  plan: { firstStart: '2026-11-01' },
  nutrition: { diary: {}, goal: null },
  training: { sessions: {} },
  reminders: {},
  ...x,
});

const workout = (d, h1, m1, h2, m2, x = {}) => ({
  start: timeAt(d, h1, m1),
  end: timeAt(d, h2, m2),
  minutes: (timeAt(d, h2, m2) - timeAt(d, h1, m1)) / 60000,
  cardio: 1,
  strength: 0,
  stretch: 0,
  ...x,
});
const NOW = setNow(today, '14:30').getTime();
test('minutes from two apps, and nights in another time zone', () => {
  assert.equal(healthData.minutesIn([workout(24, 9, 0, 9, 15), workout(24, 9, 0, 9, 15)]), 15, 'two apps, one run');
  assert.equal(healthData.minutesIn([workout(24, 9, 0, 9, 30), workout(24, 9, 20, 9, 40)]), 40);
  assert.equal(healthData.minutesIn([workout(24, 9, 0, 9, 30, { minutes: 20 })]), 20);
  assert.equal(healthData.minutesIn([]), 0);
  const zone = (z, from, to) => healthData.sleepByDay([{ start: from, end: to, asleep: 1, zone: z }]);
  assert.deepEqual(
    zone(-300, Date.UTC(2026, 11, 20, 4, 30), Date.UTC(2026, 11, 20, 12)),
    { '2026-12-20': { bed: '23:30', wake: '07:00', from: 'health' } },
    'a night in New York read in Lisbon',
  );
  assert.deepEqual(zone(undefined, timeAt(19, 23, 30), timeAt(20, 7)), { '2026-12-20': { bed: '23:30', wake: '07:00', from: 'health' } });
});

test('connected: the first time, again, taking back, failing and stopping', async () => {
  const setClock = (ms) => setNow(ms);
  const toasts = [];
  let health;
  const box = {};
  const store = {
    default: {
      getItem: async (k) => box[k] ?? null,
      setItem: async (k, v) => {
        box[k] = v;
      },
      removeItem: async (k) => {
        delete box[k];
      },
    },
  };
  /** The app as it starts: same phone, same storage. */
  const startApp = () =>
    createApp({
      mocks: {
        expo: { requireOptionalNativeModule: () => health },
        '@react-native-async-storage/async-storage': store,
        './toast': { showToast: (t, x) => toasts.push([t, x]) },
      },
      globals: { setTimeout: (fn) => setImmediate(fn) },
    }).feature;
  let load = startApp();
  // ---- the whole way, night by night (22:30 to 06:30 in one-hour pieces)
  const pieces = [];
  for (let d = -20; d <= 24; d++)
    for (let i = 0; i < 8; i++)
      pieces.push({ start: timeAt(d - 1, 22, 30) + i * 36e5, end: timeAt(d - 1, 22, 30) + (i + 1) * 36e5, asleep: 1 });
  health = pretendHealth({
    sleep: pieces,
    water: [
      { at: timeAt(24, 4, 8), ml: 500 },
      { at: timeAt(24, 4, 9), ml: 100 },
      { at: timeAt(22, 10), ml: 900 },
    ],
    steps: { total: 10400, at: timeAt(24, 14, 20) },
    weights: [{ at: timeAt(23, 7, 30), kg: 72.44 }],
    workouts: [workout(24, 8, 0, 8, 30), workout(24, 8, 0, 8, 30), workout(22, 18, 0, 19, 0, { cardio: 0, strength: 1 })],
  });
  let person2 = person({ water: { [today]: 2000 } });
  const applied = [];
  const apply = (p) => {
    applied.push(p);
    person2 = {
      ...person2,
      nutrition: load('healthExercise').withHealthExercise(person2.nutrition, p.exercise, p.days, {
        first: p.firstExercise,
        kg: load('nutrition').bodyKg(person2),
      }),
      sleep: { ...person2.sleep, ...p.sleep },
      body: { ...person2.body, weights: { ...p.weights, ...person2.body.weights } },
      completions: { ...person2.completions, [today]: [...(person2.completions[today] || []), ...p.ticks] },
    };
  };
  let sync = load('health');
  await sync.connectHealth();
  await sync.syncHealth(person2, apply);
  const saved = () => JSON.parse(box['alter-rebirth-health']);
  assert.equal(applied.length, 1);
  assert.deepEqual(applied[0].ticks, ['s', 'c'], 'water at 2.6 L is not there yet, two copies of one run are 30 min');
  assert.equal(saved().counts.water, 2600);
  assert.equal(saved().counts.elsewhere, 600);
  assert.equal(saved().counts.cardio, 30);
  assert.equal(Object.keys(applied[0].sleep).length > 30, true, 'the first time brings more nights');
  assert.ok(
    Object.values(applied[0].sleep).every((n) => n.bed === '22:30' && n.wake === '06:30'),
    'no night cut short at the edge',
  );
  assert.deepEqual(saved().last.water, { at: timeAt(24, 4, 9), text: '600 ml' });
  assert.deepEqual(saved().last.weight.text, '72.4 kg');
  assert.equal(saved().last.sleep.text, '8h');
  assert.equal(saved().last.steps.text, '10,400');
  assert.equal(saved().last.workout.text, '30 min, no kcal');
  assert.equal(saved().last.fat, undefined);
  assert.equal(toasts.length, 1);
  assert.ok(/^❤️ From Health: 1 weigh-in and \d+ nights$/.test(toasts[0][0]), toasts[0][0]);
  assert.deepEqual(
    health.log.filter((x) => x[0] === 'saveWater'),
    [['saveWater', today, NOW, 2000]],
    'only our own goes to Health',
  );
  assert.equal(health.log.filter((x) => x[0] === 'saveWeight').length, 0, 'what came from Health is not sent back');
  // again, with nothing new
  health.log.length = 0;
  await sync.syncHealth(person2, apply);
  assert.equal(applied.length, 1);
  assert.equal(health.log.length, 0);
  // 14 days later the oldest nights must be as they were
  // unticked by hand: it stays
  person2 = { ...person2, completions: { [today]: ['c'] } };
  await sync.syncHealth(person2, apply);
  assert.equal(applied.length, 1);
  assert.deepEqual(person2.completions[today], ['c']);
  // a glass through the shortcut reaches the goal
  health.data.water.push({ at: timeAt(24, 14, 29), ml: 500 });
  await sync.syncHealth(person2, apply);
  assert.deepEqual(applied[1].ticks, ['w']);
  assert.equal(saved().last.water.text, '1.1 L');
  // ticked by hand before Health saw it, then unticked: not ticked again
  health.data.workouts.push(workout(24, 10, 0, 10, 20, { cardio: 0, stretch: 1 }));
  person2 = { ...person2, completions: { [today]: ['c', 'w', 'y'] } };
  await sync.syncHealth(person2, apply);
  person2 = { ...person2, completions: { [today]: ['c', 'w'] } };
  await sync.syncHealth(person2, apply);
  assert.equal(applied.length, 3, 'the stretching is exercise too');
  assert.deepEqual(applied[2].ticks, []);
  applied.pop();
  // undo everything: Health loses ours
  health.log.length = 0;
  person2 = { ...person2, water: {} };
  await sync.syncHealth(person2, apply);
  assert.deepEqual(health.log, [['saveWater', today, 0, 0]]);
  // one kind failing leaves the rest working, and its numbers as they were
  health.fail = ['steps', 'sleep'];
  health.data.water.push({ at: NOW - 1000, ml: 250 });
  await sync.syncHealth(person2, apply);
  assert.equal(saved().error, null);
  assert.equal(saved().counts.steps, 10400);
  assert.equal(saved().counts.elsewhere, 1350);
  // all of them: locked. It tries again, then says so; and works later
  health.fail = true;
  await sync.syncHealth(person2, apply);
  assert.ok(/failed/.test(saved().error));
  assert.equal(saved().counts.elsewhere, 1350);
  health.fail = null;
  await sync.syncHealth(person2, apply);
  assert.equal(saved().error, null);
  // the watch may still be saving its copy of the workout
  const session = (f) => ({ day: 'd', finished: true, startedAt: f - 50 * 6e4, finishedAt: f, exercises: [] });
  health.log.length = 0;
  person2 = { ...person2, training: { sessions: { [today]: session(NOW - 2 * 6e4) } } };
  await sync.syncHealth(person2, apply);
  assert.equal(health.log.length, 0);
  setClock(NOW + 15 * 6e4);
  await sync.syncHealth(person2, apply);
  assert.equal(health.log[0][0], 'saveWorkout');
  setClock(NOW);
  // an update that saves something new asks for it, once, and says what isn't allowed
  assert.equal(health.asks, 1);
  load = startApp();
  sync = load('health');
  health.news = true;
  health.denied = ['mood'];
  person2 = { ...person2, journal: { [today]: { mood: 5 } } };
  await sync.syncHealth(person2, apply);
  assert.equal(health.asks, 2);
  assert.deepEqual(saved().denied, ['mood']);
  assert.equal(saved().sent.mood[today], undefined);
  await sync.syncHealth(person2, apply);
  assert.equal(health.asks, 2);
  // told to stop, it doesn't offer again
  await sync.disconnectHealth();
  assert.deepEqual([saved().on, saved().counts], [false, null]);
  toasts.length = 0;
  await sync.offerHealth('x');
  assert.equal(toasts.length, 0);
  await sync.disconnectHealth({ forget: true });
  await sync.offerHealth('x');
  await sync.offerHealth('x');
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0][1].label, 'Connect');
  for (let i = 1; i < 9; i++) {
    setClock(NOW + i * 864e5);
    await sync.offerHealth('x');
  }
  assert.equal(toasts.length, 3);
  setClock(NOW);
  // a night that is two weeks old, with only its end left in the window
  load = startApp();
  sync = load('health');
  health = pretendHealth({ sleep: pieces });
  await sync.connectHealth();
  person2 = person();
  let times = 0;
  const apply2 = (p) => {
    times++;
    person2 = { ...person2, sleep: { ...person2.sleep, ...p.sleep } };
  };
  for (let i = 0; i < 20; i++) {
    setClock(NOW + i * 864e5);
    health.data.sleep.push(
      ...Array.from({ length: 8 }, (_, k) => ({
        start: timeAt(24 + i, 22, 30) + k * 36e5,
        end: timeAt(24 + i, 22, 30) + (k + 1) * 36e5,
        asleep: 1,
      })),
    );
    await sync.syncHealth(person2, apply2);
  }
  assert.equal(times, 20);
  assert.ok(
    Object.values(person2.sleep).every((x) => x.bed === '22:30' && x.wake === '06:30'),
    'nights stay whole',
  );
  setClock(NOW);
});

test('what is worth offering Apple Health for', () => {
  // what is worth an offer
  const handmade = healthData.handmade;
  const someone = person();
  assert.equal(handmade(someone, { ...someone, completions: { [today]: ['s'] } }, today), 'Apple Health can tick "10,000 steps" for you');
  assert.equal(handmade(someone, { ...someone, completions: { [today]: ['w', 'g', 'y'] } }, today), null);
  assert.equal(
    handmade(someone, { ...someone, sleep: { [today]: { bed: '23:00', wake: '07:00' } } }, today),
    'Apple Health can log your nights for you',
  );
  assert.equal(handmade({ ...someone, completions: { [today]: ['s'] } }, { ...someone, completions: { [today]: ['s'] } }, today), null);
  assert.equal(healthData.whenCame(timeAt(24, 4, 9), new Date(NOW)), '04:09');
  assert.equal(healthData.whenCame(timeAt(23, 4, 9), new Date(NOW)), 'Yesterday');
  assert.equal(healthData.whenCame(timeAt(12, 4, 9), new Date(NOW)), '12 Dec');
});

test('a workout ended on the watch joins the one logged here', async () => {
  setNow('2026-12-23', '19:02');
  const now = Date.now();
  const calls = [];
  let workouts = [];
  let asked = 0;
  const listeners = {};
  const native = {
    ...pretendHealth(),
    requestAuthorization: async () => {
      asked++;
      return true;
    },
    needsAsking: async () => true,
    savesDenied: () => [],
    readWorkouts: async () => workouts,
    addListener: (n, f) => {
      listeners[n] = f;
      return { remove: () => delete listeners[n] };
    },
  };
  for (const k of ['saveFood', 'saveWater', 'saveWeight', 'saveWorkout', 'deleteWorkout', 'saveMood', 'deleteMood'])
    native[k] = async (...x) => {
      calls.push([k, ...x]);
      return true;
    };
  const { feature: feature } = createApp({ mocks: { expo: { requireOptionalNativeModule: () => native } } });
  const health = feature('health');
  const watchWorkout = feature('watchWorkout');
  const day = '2026-12-23';
  const timeAt = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
  let person = feature('demo').demoState((x) => ({ plan: feature('plan').DEFAULT_PLAN, ...x }), 1, new Date(), 7);
  const before = Object.fromEntries(
    Object.entries(person.training.sessions).map(([d, s]) => {
      const { watch, ...x } = s;
      return [d, x];
    }),
  );
  const myWorkout = {
    program: null,
    day: null,
    name: 'Upper A',
    finished: false,
    startedAt: timeAt(18, 3),
    lastAt: timeAt(18, 57),
    exercises: [{ name: 'Bench press', planned: 1, sets: [{ kg: 60, reps: 8, done: true }] }],
  };
  person = { ...person, demo: false, training: { ...person.training, sessions: { ...before, [day]: myWorkout } } };
  let applied = [];
  const apply = (x) => {
    applied.push(x);
    person = {
      ...person,
      nutrition: feature('healthExercise').withHealthExercise(person.nutrition, x.exercise, x.days, { first: x.firstExercise }),
      training: watchWorkout.withWatch(person.training, x.workouts || [], [x.today, '2026-12-22']),
    };
  };
  await health.connectHealth();
  assert.equal(asked, 1);
  await health.syncHealth(person, apply);
  assert.equal(asked, 2, 'an update asks for what is new once');
  assert.ok(!person.training.sessions[day].watch);
  workouts = [{ start: timeAt(18), end: timeAt(19), minutes: 57, strength: 1, cardio: 0, stretch: 0, kcal: 391.2, bpm: 123.6 }];
  let heard = 0;
  const stopListening = health.onWorkout(() => {
    heard++;
  });
  listeners.onWorkout();
  assert.equal(heard, 1);
  stopListening();
  assert.ok(!listeners.onWorkout);
  applied = [];
  calls.length = 0;
  await health.syncHealth(person, apply);
  assert.equal(asked, 2);
  assert.equal(applied.length, 1);
  assert.deepStrictEqual(person.training.sessions[day].watch, { from: timeAt(18), to: timeAt(19), minutes: 57, kcal: 391, bpm: 124 });
  assert.equal(health.useHealth().last.workout.text, '57 min · 391 kcal');
  assert.equal(applied[0].firstExercise, true);
  assert.equal(health.useHealth().exercise, true);
  assert.deepStrictEqual(
    person.nutrition.exercise[day].filter((e) => e.strength).map((e) => [e.name, e.kcal, e.minutes]),
    [['Strength training', 391, 57]],
  );
  assert.equal(health.useHealth().counts.strength, 57);
  applied = [];
  await health.syncHealth(person, apply);
  assert.equal(applied.length, 0, 'nothing new: nothing applied');
  // finished here: ours isn't saved next to the watch's, even when an earlier one was
  person = {
    ...person,
    training: {
      ...person.training,
      sessions: { ...person.training.sessions, [day]: feature('training').closed(person.training.sessions[day]) },
    },
  };
  calls.length = 0;
  await health.syncHealth(person, apply);
  assert.ok(!calls.some(([k, d]) => k === 'saveWorkout' && d === day));
  const healthData = feature('healthData');
  const earlier = { training: { sessions: { [day]: { ...person.training.sessions[day], finishedAt: timeAt(18, 30) } } } };
  assert.equal(healthData.workoutToSave(earlier, day, now), null);
  const { watch, ...withoutWatch } = earlier.training.sessions[day];
  assert.ok(healthData.workoutToSave({ training: { sessions: { [day]: withoutWatch } } }, day, now).from);
  // cardio isn't the workout logged here
  workouts = [{ start: timeAt(18), end: timeAt(19), minutes: 57, strength: 0, cardio: 1, stretch: 0, kcal: 500, bpm: 150 }];
  person = { ...person, training: { ...person.training, sessions: { [day]: myWorkout } } };
  applied = [];
  await health.syncHealth(person, apply);
  assert.ok(!person.training.sessions[day].watch);
});
