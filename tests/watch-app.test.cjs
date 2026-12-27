/** Protects the Apple Watch: what the iPhone sends it is what Snapshot.swift reads, and what comes back lands once, on its own day. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource, hasFile, needs } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
if (!hasFile('src/features/watchData.js')) return void test.skip('the watch app is not on this branch');
const app = createApp();
const { dates, feature } = app;
const { shiftDay } = dates;
const watchData = feature('watchData');
const training = feature('training');
const alterLines = feature('alterLines');
const water = feature('water');

setNow('2026-12-23', '18:00');
const TODAY = '2026-12-23';
const plan = feature('plan').DEFAULT_PLAN;
const habit = (id, name, x = {}) => ({ id, name, emoji: 'x', xp: 10, ...x });
const person = {
  alterName: 'Nova',
  habits: [habit('g', 'Gym'), habit('s', 'Skincare', { parts: 'skincare' }), habit('l', 'Laundry', { per: 'week' })],
  completions: {},
  parts: {},
  journal: {},
  vacations: [],
  badDays: {},
  plan: { ...plan },
  program: { startDay: '2026-12-01', judgeFrom: '2026-12-01', coreIds: ['g', 's'], coreHistory: [] },
  archivedHabits: [],
  training: { sessions: {} },
  focus: {},
  social: { log: [] },
  body: { weights: {}, food: {}, inbody: [] },
  nutrition: { goal: null, diary: {}, exercise: {}, foods: [], recent: [], done: {}, notes: {} },
  money: { log: [], noSpend: { [TODAY]: true }, budget: 310, income: null, subs: [], goals: [], wishes: [] },
};
const fromWatch = (o) => JSON.stringify({ day: TODAY, ...o });
const hears = (s, ...l) => ({ ...s, ...watchData.withWatchActions(s, l, TODAY) });
let after;
// a workout, set by set, only from the watch
const now = Date.now();
const oneSet = (x = {}) => ({ kg: null, reps: null, done: false, ...x });
const lastWorkout = {
  program: 'p',
  day: 'd',
  name: 'Push',
  finished: true,
  startedAt: now - 9e8,
  finishedAt: now - 8.9e8,
  exercises: [
    {
      name: 'Bench press',
      sets: [
        { kg: 60, reps: 8, done: true },
        { kg: 60, reps: 7, done: true },
      ],
    },
  ],
};
const openWorkout = {
  program: 'p',
  day: 'd',
  name: 'Push',
  finished: false,
  startedAt: now - 6e5,
  exercises: [
    { name: 'Bench press', sets: [oneSet({ type: 'warmup' }), oneSet(), oneSet()] },
    { name: 'Pull-up', sets: [oneSet()] },
  ],
};
const atTheGym = { ...person, training: { sessions: { '2026-12-20': lastWorkout, [TODAY]: openWorkout } } };
test('habits, and halves of them', () => {
  after = hears(person, fromWatch({ id: '1', type: 'habit', key: 'g', done: true }));
  assert.deepEqual(after.completions[TODAY], ['g']);
  assert.deepEqual(hears(after, fromWatch({ id: '1', type: 'habit', key: 'g', done: true })).completions[TODAY], ['g']);
  assert.deepEqual(hears(after, fromWatch({ id: '2', type: 'habit', key: 'g', done: false })).completions[TODAY], []);
  after = hears(person, fromWatch({ id: '1', type: 'habit', key: 's:am', done: true }));
  assert.deepEqual([after.completions[TODAY], after.parts[TODAY].s], [[], ['am']]);
  after = hears(after, fromWatch({ id: '2', type: 'habit', key: 's:pm', done: true }));
  assert.deepEqual([after.completions[TODAY], after.parts[TODAY].s], [['s'], ['am', 'pm']]);
  after = hears(after, fromWatch({ id: '3', type: 'habit', key: 's:am', done: false }));
  assert.deepEqual([after.completions[TODAY], after.parts[TODAY].s], [[], ['pm']]);
});

test('spends, taking one back, and nonsense that changes nothing', () => {
  after = hears(person, fromWatch({ id: '9', type: 'spend', amount: 4.499, cat: 'food' }));
  assert.deepEqual([after.money.log, after.money.noSpend], [[{ id: '9', day: TODAY, amount: 4.5, cat: 'food', src: 'watch' }], {}]);
  assert.equal(hears(after, fromWatch({ id: '9', type: 'spend', amount: 4.5, cat: 'food' })).money.log.length, 1);
  assert.deepEqual(hears(after, fromWatch({ id: '10', type: 'unspend', of: '9' })).money.log, []);
  assert.equal(hears(after, fromWatch({ id: '10', type: 'unspend', of: '8' })).money.log.length, 1);
  assert.equal(
    hears(
      { ...person, money: { ...person.money, log: [{ id: 'p', day: TODAY, amount: 3, cat: 'food' }] } },
      fromWatch({ id: '10', type: 'unspend', of: 'p' }),
    ).money.log.length,
    1,
    'only what the watch logged',
  );
  for (const nonsense of [
    'nope',
    'null',
    fromWatch({ id: 'a', type: 'spend', amount: -3 }),
    fromWatch({ id: 'a', type: 'spend', amount: 'x' }),
    fromWatch({ id: 'b', type: 'habit', key: 'zzz', done: true }),
    fromWatch({ id: 'b', type: 'habit', key: 's:zz', done: true }),
    fromWatch({ id: 'b', type: 'set', ex: 0, set: 0, name: 'Bench press', done: true }),
    fromWatch({ id: 'b', type: 'urge', at: 1, secs: 60 }),
    JSON.stringify({ id: 'c', type: 'habit', key: 'g', done: true, day: '2026-12-24' }),
    JSON.stringify({ id: 'c', type: 'habit', key: 'g', done: true }),
  ])
    assert.deepEqual(hears(person, nonsense), person, nonsense);
  assert.equal(hears(person, fromWatch({ id: 'q', type: 'spend', amount: 3, cat: '??' })).money.log[0].cat, 'other');
});

test('the amounts it offers', () => {
  const spends = [3.2, 3.2, 3.15, 3.15, 10.99, 10.99, 10.99, 7].map((amount, i) => ({ id: `m${i}`, day: TODAY, amount, cat: 'fun' }));
  const categories = watchData.watchSnapshot({ ...person, money: { ...person.money, log: spends } }, TODAY).money.categories;
  assert.equal(categories.length, 8);
  categories.sort((p, q) => (q.key === 'fun') - (p.key === 'fun'));
  for (const category of categories) {
    assert.equal(category.amounts.length, 6, category.key);
    assert.deepEqual(
      [...category.amounts].sort((x, y) => x - y),
      category.amounts,
    );
    assert.ok(!('uses' in category));
  }
  assert.ok(categories[0].amounts.includes(10.99) && !categories[0].amounts.includes(10) && !categories[0].amounts.includes(7));
  assert.ok(categories[0].amounts.includes(3.15) && categories[0].amounts.includes(3.2));
  assert.deepEqual(categories[1].amounts, [1, 2, 5, 10, 20, 50]);
});

test('what the alter says', () => {
  let alter = watchData.watchSnapshot(person, TODAY).alter;
  assert.ok(alterLines.VOICES.some((v) => v.todo === alter.todo && v.done === alter.done));
  alter = watchData.watchSnapshot({ ...person, badDays: { [TODAY]: true } }, TODAY).alter;
  assert.deepEqual([alter.todo, alter.done], [alterLines.SOFT.rough, alterLines.SOFT.rough]);
});

test('a workout, set by set', () => {
  let workout = watchData.watchSnapshot(atTheGym, TODAY).workout;
  assert.equal(workout.title, 'Push');
  assert.deepEqual(
    workout.sets.map((x) => x.label),
    ['Warm-up', 'Set 1 of 2', 'Set 2 of 2', 'Set 1 of 1'],
  );
  assert.deepEqual([workout.at, workout.done, workout.rest], [0, 0, 0]);
  assert.equal(workout.sets[1].load, '60 kg');
  assert.ok(workout.until > now);
  assert.equal(watchData.watchSnapshot(atTheGym, TODAY, { gym: '2026-12-20' }).workout, undefined, 'finished');
  assert.equal(watchData.watchSnapshot(person, TODAY).workout, undefined);
  const doneSet = (x, o = {}) =>
    fromWatch({ id: `${x.key}${o.done}`, type: 'set', ex: x.ex, set: x.set, name: x.name, reps: x.reps, done: true, ...o });
  let heard = hears(atTheGym, doneSet(workout.sets[1], { reps: 9 }));
  let row = heard.training.sessions[TODAY].exercises[0].sets[1];
  assert.deepEqual(row, { kg: 60, reps: 9, done: true });
  assert.ok(heard.training.sessions[TODAY].lastAt >= now);
  assert.equal(
    hears(heard, doneSet(workout.sets[1], { reps: 5 })).training.sessions[TODAY].exercises[0].sets[1].reps,
    9,
    'twice changes nothing',
  );
  workout = watchData.watchSnapshot(heard, TODAY).workout;
  assert.equal(workout.done, 1);
  assert.deepEqual(
    workout.sets.map((x) => x.label),
    ['Warm-up', 'Set 2 of 2', 'Set 1 of 1'],
  );
  assert.equal(
    hears(heard, doneSet({ key: 'z', ex: 0, set: 1, name: 'Bench press' }, { done: false })).training.sessions[TODAY].exercises[0].sets[1]
      .done,
    false,
    'undo',
  );
  // the exercises moved meanwhile: it goes by name
  const reordered = {
    ...atTheGym,
    training: { sessions: { ...atTheGym.training.sessions, [TODAY]: { ...openWorkout, exercises: [...openWorkout.exercises].reverse() } } },
  };
  assert.equal(hears(reordered, doneSet(workout.sets[1])).training.sessions[TODAY].exercises[1].sets[2].done, true);
  heard = hears(atTheGym, doneSet(watchData.watchSnapshot(atTheGym, TODAY).workout.sets[3]));
  assert.equal(watchData.watchSnapshot(heard, TODAY).workout.at, 1, 'the exercise of the last set');
  const end = now + 90000;
  assert.deepEqual(
    ((x) => [x.rest, x.at])(
      watchData.watchSnapshot(atTheGym, TODAY, { rest: { from: now, endsAt: end, next: { name: 'Pull-up', set: 1, of: 1 } } }).workout,
    ),
    [end, 1],
  );
  assert.equal(
    hears({ ...atTheGym, training: { sessions: { [TODAY]: { ...openWorkout, finished: true } } } }, doneSet(workout.sets[1])).training
      .sessions[TODAY].exercises[0].sets[2].done,
    false,
    'closed is closed',
  );
  const ticksOnly = { ...atTheGym, training: { sessions: { ...atTheGym.training.sessions, [TODAY]: { ...openWorkout, logKg: false } } } };
  assert.equal(watchData.watchSnapshot(ticksOnly, TODAY).workout.sets[1].load, '');
  assert.equal(hears(ticksOnly, doneSet(workout.sets[1])).training.sessions[TODAY].exercises[0].sets[2].kg, null);
});

test('every key Snapshot.swift reads is there, of the right kind', () => {
  const snapshot = watchData.watchSnapshot(atTheGym, TODAY);
  const swift = readSource('targets/watch/Snapshot.swift');
  const KINDS = { String: 'string', Bool: 'boolean', Double: 'number', Int: 'number' };
  const structs = {};
  for (const m of swift.matchAll(/^  struct (\w+): Codable[^{]*\{([\s\S]*?)\n  \}/gm))
    structs[m[1]] = [...m[2].matchAll(/^    let (\w+): (.+)$/gm)].map((x) => [x[1], x[2]]);
  structs.Root = [...swift.matchAll(/^  let (\w+): (.+)$/gm)].map((x) => [x[1], x[2]]);
  const check = (t, v, p) => {
    for (let [k, ty] of structs[t]) {
      const x = v[k];
      if (ty.endsWith('?')) {
        if (x === undefined) continue;
        ty = ty.slice(0, -1);
      }
      assert.ok(x !== undefined && x !== null, p + k);
      const one = (ty, x) => {
        if (KINDS[ty]) {
          assert.equal(typeof x, KINDS[ty], p + k);
          if (ty === 'Int') assert.ok(Number.isInteger(x), p + k);
        } else if (ty[0] === '[') x.forEach((y) => one(ty.slice(1, -1), y));
        else check(ty, x, p + k + '.');
      };
      one(ty, x);
    }
  };
  assert.ok(structs.Root.length === 9 && structs.Habit.length === 7 && structs.WorkoutSet.length === 12);
  check('Root', snapshot, '');
  assert.ok(!JSON.stringify(snapshot).includes('null'));
});

test('every action the watch sends is known here', () => {
  const phoneLink = readSource('targets/watch/PhoneLink.swift');
  assert.deepEqual([...new Set([...phoneLink.matchAll(/"type": "(\w+)"/g)].map((m) => m[1]))].sort(), [
    'focus',
    'habit',
    'set',
    'spend',
    'unfocus',
    'unspend',
    'unweigh',
    'water',
    'weigh',
  ]);
});

test('water: each glass once', () => {
  assert.equal(watchData.watchSnapshot(person, TODAY).water, undefined);
  const realToday = dates.dayKey();
  const drinks = { ...person, habits: [...person.habits, habit('w', '1L of water')] };
  assert.deepEqual(watchData.watchSnapshot(drinks, TODAY).water, { ml: 0, goal: 1000 });
  const glass = (id, ml, day = TODAY) => JSON.stringify({ id, type: 'water', day, ml });
  after = hears(drinks, glass('a', 250));
  assert.equal(after.water[TODAY], 250);
  after = hears(after, glass('a', 250));
  assert.equal(after.water[TODAY], 250, 'the same glass');
  after = hears(after, glass('b', 250), glass('c', -250));
  assert.equal(after.water[TODAY], 250);
  assert.equal(watchData.watchSnapshot(after, TODAY).water.ml, 250);
  after = {
    ...drinks,
    ...watchData.withWatchActions(
      drinks,
      ['a', 'b', 'c', 'd'].map((i) => glass(i, 250, realToday)),
      realToday,
    ),
  };
  assert.ok(after.completions[realToday].includes('w'));
  assert.deepEqual(hears(drinks, glass('x', 99999)), drinks);
});

test('a habit of the week is ticked once a week', () => {
  const weekly = {
    habits: [
      { id: 'lau', name: 'Laundry', emoji: 'x', xp: 10, per: 'week' },
      { id: 'n', name: 'N', emoji: 'x', xp: 10 },
    ],
    completions: { '2026-12-21': ['lau', 'n'] },
    parts: {},
    money: { log: [], noSpend: {} },
  };
  const afterTick = (o, day = '2026-12-23') =>
    watchData.withWatchActions(weekly, [JSON.stringify({ id: '1', type: 'habit', day, ...o })], day).completions;
  assert.deepEqual(afterTick({ key: 'lau', done: false }), { '2026-12-21': ['n'] });
  let done = afterTick({ key: 'lau', done: true });
  assert.equal(
    Object.values(done)
      .flat()
      .filter((x) => x === 'lau').length,
    1,
  );
  done = afterTick({ key: 'n', done: true });
  assert.deepEqual(done['2026-12-23'], ['n']);
  assert.deepEqual(done['2026-12-21'], ['lau', 'n']);
  done = afterTick({ key: 'lau', done: true }, '2026-12-28');
  assert.deepEqual(done['2026-12-28'], ['lau']);
  assert.deepEqual(done['2026-12-21'], ['lau', 'n']);
});

// weigh
setNow('2026-12-25', '10:00');
const WEIGH_DAY = '2026-12-25';
const demo0 = demoPerson(app);
const weighing = {
  ...demo0,
  body: { ...demo0.body, weights: { [shiftDay(WEIGH_DAY, -1)]: 78.4 } },
  completions: { ...demo0.completions, [WEIGH_DAY]: [] },
};
const weighId = weighing.habits.find((h) => h.name === 'Weigh in').id;
const weighsIn = (s, ...list) => ({
  ...s,
  ...watchData.withWatchActions(
    s,
    list.map((x) => JSON.stringify({ day: WEIGH_DAY, ...x })),
    WEIGH_DAY,
  ),
});
let shot;
test('the weight, its Undo, and numbers that can’t be one', () => {
  shot = watchData.watchSnapshot(weighing, WEIGH_DAY);
  assert.deepEqual(shot.weigh, { key: weighId, kg: 78.4 });
  assert.ok(shot.habits.some((h) => h.key === weighId && !h.done));
  let weighed = weighsIn(weighing, { id: '1', type: 'weigh', kg: 78.1 });
  assert.equal(weighed.body.weights[WEIGH_DAY], 78.1);
  assert.ok(weighed.completions[WEIGH_DAY].includes(weighId));
  assert.deepEqual(watchData.watchSnapshot(weighed, WEIGH_DAY).weigh.kg, 78.1);
  assert.equal(JSON.stringify(weighsIn(weighed, { id: '1', type: 'weigh', kg: 78.1 }).body), JSON.stringify(weighed.body), 'twice is once');
  let undone = weighsIn(weighed, { id: '2', type: 'unweigh', kg: 78.1, of: '1' });
  assert.equal(undone.body.weights[WEIGH_DAY], undefined);
  assert.ok(!undone.completions[WEIGH_DAY].includes(weighId));
  // typed on the iPhone in between: Undo leaves it
  undone = weighsIn(
    { ...weighed, body: { ...weighed.body, weights: { ...weighed.body.weights, [WEIGH_DAY]: 77 } } },
    { id: '2', type: 'unweigh', kg: 78.1, of: '1' },
  );
  assert.equal(undone.body.weights[WEIGH_DAY], 77);
  // Undo gets here first
  undone = weighsIn(weighing, { id: '2', type: 'unweigh', kg: 78.1, of: '1' });
  undone = weighsIn(undone, { id: '1', type: 'weigh', kg: 78.1 });
  assert.equal(undone.body.weights[WEIGH_DAY], undefined);
  for (const kg of [0, -1, 20, 301, null, 'x', undefined])
    assert.equal(weighsIn(weighing, { id: '9', type: 'weigh', kg }).body.weights[WEIGH_DAY], undefined, String(kg));
  assert.equal(
    weighsIn(weighing, { id: '9', type: 'weigh', kg: 80, day: '2026-12-26' }).body.weights['2026-12-26'],
    undefined,
    'not tomorrow',
  );
  assert.equal(
    watchData.watchSnapshot({ ...weighing, body: { ...weighing.body, weights: {} } }, WEIGH_DAY).weigh,
    undefined,
    'a first weight is for the iPhone',
  );
});

test('the last habit of the day', () => {
  const core = feature('program').coreFor(weighing, WEIGH_DAY);
  const oneLeft = { ...weighing, completions: { ...weighing.completions, [WEIGH_DAY]: core.slice(1) } };
  shot = watchData.watchSnapshot(oneLeft, WEIGH_DAY);
  assert.ok(!shot.alter.done.some((l) => l.includes('{habit}')), shot.alter.done[0]);
  for (const voice of feature('alterLines').VOICES) assert.ok(!voice.done.some((l) => /\{/.test(l)));
  assert.ok(!JSON.stringify(watchData.watchSnapshot(weighing, WEIGH_DAY)).includes('null'));
});

test('a first workout asks for weights, your own rests, and the coffee of yesterday', () => {
  {
    const shotOf = (s) => watchData.watchSnapshot(s, WEIGH_DAY);
    const program = training.activeProgram(weighing.training);
    const session = { ...training.makeSession(program, program.days[0].id) };
    const gym = (sessions, more = {}) => ({
      ...weighing,
      training: { ...weighing.training, ...more, sessions: { ...sessions, [WEIGH_DAY]: session } },
    });
    let weighId = shotOf(gym({})).workout;
    const asking = weighId.sets.filter((x) => x.kg === 0);
    assert.ok(asking.length > 5, 'a first workout asks for weights: ' + asking.length);
    assert.ok(asking.every((x) => x.load === '' && x.step > 0));
    const first = asking[0];
    const firstSet = { id: 's1', type: 'set', ex: first.ex, set: first.set, name: first.name, reps: 8, kg: 42.5, done: true };
    let given = weighsIn(gym({}), firstSet);
    assert.equal(given.training.sessions[WEIGH_DAY].exercises[first.ex].sets[first.set].kg, 42.5);
    const noWeights = { ...session, logKg: false };
    assert.ok(
      shotOf({ ...weighing, training: { ...weighing.training, sessions: { [WEIGH_DAY]: noWeights } } }).workout.sets.every(
        (q) => !('kg' in q),
      ),
    );
    // a bodyweight one has none to give
    const bodyweight = Object.keys(feature('exercises').EXERCISES || {}).find(
      (n) => training.exerciseInfo(n, weighing.training).equip === 'bodyweight',
    );
    if (bodyweight) {
      const noKilos = { ...session, exercises: [{ ...session.exercises[0], name: bodyweight }] };
      assert.ok(
        shotOf({ ...weighing, training: { ...weighing.training, sessions: { [WEIGH_DAY]: noKilos } } }).workout.sets.every(
          (q) => !('kg' in q),
        ),
        bodyweight,
      );
    }
    const lift = session.exercises[0].name;
    weighId = shotOf(gym(weighing.training.sessions, { rests: { [lift]: 95 } })).workout;
    assert.ok(weighId.sets.filter((q) => q.name === lift && q.label !== 'Warm-up').every((q) => q.rest === 95));
    // the coffee of yesterday is there whatever you repeat more
    const yesterday = shiftDay(WEIGH_DAY, -1);
    const log = [];
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 3; k++) log.push({ id: `o${i}${k}`, day: shiftDay(WEIGH_DAY, -10 - k), amount: 10 + i, cat: 'food' });
    log.push({ id: 'c', day: yesterday, amount: 1.35, cat: 'food', note: 'Coffee' });
    let again = shotOf({ ...weighing, money: { ...weighing.money, log } }).money.again;
    assert.equal(again[0].cents, 135);
    assert.equal(again.length, 5);
    assert.equal(shotOf({ ...weighing, money: { ...weighing.money, log: [] } }).money.again.length, 0);
    assert.equal(shotOf({ ...weighing, body: { ...weighing.body, weights: { [WEIGH_DAY]: 78 } } }).weigh.today, true);
    assert.equal(shotOf(weighing).weigh.today, undefined);
  }
});

const TODAY2 = '2026-12-25';
const YESTERDAY2 = '2026-12-24';
const W = water;
setNow(TODAY2, '18:00');
const demo2 = demoPerson(app);
delete demo2.demo;
const hears2 = (s, ...x) => ({
  ...s,
  ...watchData.withWatchActions(
    s,
    x.map((y) => JSON.stringify(y)),
  ),
});
const workoutOf = (name, sets = 2, at = Date.now() - 60000) => ({
  name: 'Push',
  startedAt: at,
  finished: false,
  exercises: [{ name, muscle: 'abs', reps: [8, 12], sets: Array.from({ length: sets }, () => ({ kg: null, reps: null, done: false })) }],
});
const ownLift = 'My ab wheel';
const withOwn = {
  ...demo2,
  training: {
    ...demo2.training,
    custom: { ...demo2.training.custom, [ownLift]: { muscle: 'abs' } },
    sessions: { ...demo2.training.sessions, [TODAY2]: workoutOf(ownLift) },
  },
};
const neverDone = Object.keys(feature('exercises').EXERCISES).find(
  (k) =>
    feature('exercises').EXERCISES[k].equip === 'barbell' &&
    !Object.values(demo2.training.sessions).some((q) => q.exercises.some((e) => e.name === k)),
);
test('an exercise never weighed, and one that still asks', () => {
  let sets = watchData.watchSnapshot(withOwn, TODAY2).workout.sets;
  assert.equal(sets[0].kg, 0);
  assert.equal(sets[0].bare, true);
  let next = hears2(withOwn, { id: '1', type: 'set', day: TODAY2, ex: 0, set: 0, name: ownLift, reps: 10, done: true, kg: 0 });
  let saved = next.training.sessions[TODAY2].exercises[0].sets[0];
  assert.equal(saved.done, true);
  assert.equal(saved.kg, 0);
  sets = watchData.watchSnapshot(next, TODAY2).workout.sets;
  assert.equal(sets.length, 1);
  assert.equal(sets[0].bare, undefined);
  assert.equal(sets[0].kg, undefined, 'the next one does not ask again');
  next = hears2(withOwn, { id: '1', type: 'set', day: TODAY2, ex: 0, set: 0, name: ownLift, reps: 10, done: true, kg: 12.5 });
  assert.equal(next.training.sessions[TODAY2].exercises[0].sets[0].kg, 12.5);
  // a barbell from the library that was never done still asks, and 0 is not an answer

  const withBarbell = {
    ...withOwn,
    training: { ...withOwn.training, sessions: { ...demo2.training.sessions, [TODAY2]: workoutOf(neverDone) } },
  };
  sets = watchData.watchSnapshot(withBarbell, TODAY2).workout.sets;
  assert.equal(sets[0].kg, 0, neverDone);
  assert.equal(sets[0].bare, undefined);
});

test('sets heard hours later keep their time', () => {
  const started = setNow(YESTERDAY2, '18:00').getTime();
  const lateNight = {
    ...withOwn,
    training: { ...withOwn.training, sessions: { ...demo2.training.sessions, [YESTERDAY2]: workoutOf(neverDone, 3, started) } },
  };
  const lateSet = (i, min, t = {}) => ({
    id: 'z' + i,
    type: 'set',
    day: YESTERDAY2,
    ex: 0,
    set: i,
    name: neverDone,
    reps: 8,
    kg: 40,
    done: true,
    at: started + min * 60000,
    ...t,
  });
  for (const [d, waterHabit] of [
    [YESTERDAY2, '23:00'],
    [TODAY2, '08:30'],
  ]) {
    setNow(d, waterHabit);
    const result = hears2(lateNight, lateSet(0, 10), lateSet(1, 30), lateSet(2, 52));
    assert.equal(training.sessionMinutes(training.closed(result.training.sessions[YESTERDAY2], { tickedOnly: true })), 52, d + waterHabit);
  }
  setNow(YESTERDAY2, '19:00');
  assert.equal(hears2(lateNight, lateSet(0, 10, { at: undefined })).training.sessions[YESTERDAY2].lastAt, Date.now(), 'an older watch app');
  assert.equal(
    hears2(lateNight, lateSet(0, 10, { at: Date.now() + 9e6 })).training.sessions[YESTERDAY2].lastAt,
    Date.now(),
    'a clock ahead',
  );
  assert.equal(
    hears2(lateNight, lateSet(1, 30), lateSet(0, 10)).training.sessions[YESTERDAY2].lastAt,
    started + 30 * 60000,
    'out of order',
  );
});

test('water that reached its goal the evening before', () => {
  setNow(TODAY2, '09:00');
  const waterHabit = demo2.habits.find(W.isWaterHabit) || { id: 'w', name: 'Water', emoji: '💧' };
  const goal = W.habitWater(demo2, waterHabit);
  const almostThere = {
    ...demo2,
    habits: [...demo2.habits.filter((z) => !W.isWaterHabit(z)), waterHabit],
    water: { ...demo2.water, [YESTERDAY2]: goal - 250 },
    completions: { ...demo2.completions, [YESTERDAY2]: (demo2.completions[YESTERDAY2] || []).filter((i) => i !== waterHabit.id) },
  };
  assert.ok(hears2(almostThere, { id: 'w1', type: 'water', day: YESTERDAY2, ml: 250 }).completions[YESTERDAY2].includes(waterHabit.id));
  assert.ok(
    !hears2(
      almostThere,
      { id: 'w1', type: 'water', day: YESTERDAY2, ml: 250 },
      { id: 'w2', type: 'water', day: YESTERDAY2, ml: -250 },
    ).completions[YESTERDAY2].includes(waterHabit.id),
  );
  const link = readSource('targets/watch/PhoneLink.swift');
  for (const c of [
    '"type": "weigh", "key": habit.key',
    '"type": "unweigh", "key": habit.key',
    'session.outstandingUserInfoTransfers.isEmpty else',
    '"at": (Date()',
  ])
    assert.ok(link.includes(c), c);
  assert.ok(readSource('src/features/WatchSync.ios.js').includes('Math.max(KEEP, ids.length)'));
});

test('calories are the same numbers as on the widget', () => {
  setNow('2026-12-25', '14:00');
  const LUNCH_DAY = '2026-12-25';
  const widgetData = feature('widgetData');
  const eater = demoPerson(app);
  delete eater.demo;
  const ate = (kcal, protein, goal = eater.nutrition.goal) => ({
    ...eater,
    nutrition: {
      ...eater.nutrition,
      goal,
      diary: {
        ...eater.nutrition.diary,
        [LUNCH_DAY]: kcal
          ? [{ id: 'x', meal: 'lunch', at: '13:30', name: 'x', serving: '', servings: 1, kcal, protein, carbs: 126, fat: 60 }]
          : [],
      },
    },
    body: { ...eater.body, food: { ...eater.body.food, [LUNCH_DAY]: kcal ? { kcal, protein } : undefined } },
  });
  const foodOf = (s) => JSON.parse(JSON.stringify(watchData.watchSnapshot(s, LUNCH_DAY))).food;
  for (const someone of [ate(1410, 90), ate(0, 0), ate(6000, 400), ate(500, 20, null)]) {
    const onWidget = widgetData.todayProps(someone, LUNCH_DAY);
    const onWatch = foodOf(someone);
    assert.equal(onWatch.figure, onWidget.figure);
    assert.equal(onWatch.caption, onWidget.caption);
    assert.equal(onWatch.part, onWidget.progress);
    assert.equal(onWatch.color, onWidget.color);
    assert.deepEqual(
      onWatch.macros.map((m) => m.part),
      onWidget.macros.map((m) => m.progress),
    );
    assert.deepEqual(Object.keys(onWatch).sort(), ['caption', 'color', 'figure', 'macros', 'part']);
    for (const macro of onWatch.macros) {
      assert.deepEqual(Object.keys(macro).sort(), ['amount', 'color', 'label', 'part']);
      assert.match(macro.amount, /^[\d,]+$/);
      assert.ok(Number.isFinite(macro.part));
    }
  }
  assert.equal(foodOf(ate(6000, 400)).caption, 'kcal over');
  assert.ok(foodOf(ate(6000, 400)).part > 1);
  assert.equal(foodOf(ate(0, 0, null)), undefined, 'nothing for who never counts');
  const snapshotSwift = readSource('targets/watch/Snapshot.swift');
  const foodStruct = snapshotSwift.slice(snapshotSwift.indexOf('struct Food'), snapshotSwift.indexOf('var spoken'));
  for (const key of ['figure', 'caption', 'part', 'color', 'macros', 'label', 'amount'])
    assert.ok(new RegExp('let ' + key + ':').test(foodStruct), key);
  assert.ok(/let food: Food\?/.test(snapshotSwift));
});

test('a focus from the wrist, however late it gets here', () => {
  const at = (time) => new Date(`2026-12-23T${time}:00`).getTime();
  const act = (s, ...list) => ({ ...s, ...watchData.withWatchActions(s, list.map((x) => JSON.stringify({ day: TODAY, ...x })), TODAY) });
  const start = { id: 'f1', type: 'focus', minutes: 45, at: at('17:50') };
  const idle = { ...person, timer: null, focus: {}, focusTime: {}, watchSeen: [] };
  const shown = (s) => watchData.watchSnapshot({ ...weighing, timer: s.timer, prefs: s.prefs ?? {} }, WEIGH_DAY).focus;
  setNow(TODAY, '18:00');
  assert.deepEqual(shown(idle), { minutes: 25, from: 0, ends: 0 });
  const on = act(idle, start);
  assert.deepEqual({ ...on.timer }, { mode: 'focus', startedAt: at('17:50'), endsAt: at('18:35'), by: 'watch' });
  assert.deepEqual(shown(on), { minutes: 25, from: at('17:50'), ends: at('18:35') });
  assert.equal(act(on, start).timer.endsAt, on.timer.endsAt, 'the same one twice');
  assert.equal(act(on, { ...start, id: 'f2', minutes: 90 }).timer.endsAt, on.timer.endsAt, 'the one running goes on');
  // stopped, there or here
  assert.equal(act(on, { id: 'x', type: 'unfocus', from: at('17:50'), of: 'f1', at: at('18:00') }).timer, null);
  assert.ok(act(on, { id: 'x', type: 'unfocus', from: at('12:00'), of: 'f0', at: at('18:00') }).timer, 'another one');
  const early = act(idle, { id: 'x', type: 'unfocus', from: at('17:50'), of: 'f1', at: at('18:00') }, start);
  assert.equal(early.timer, null, 'the end came before the start');
  // hours later: it is a block done, once
  setNow(TODAY, '21:00');
  const late = act(idle, start);
  assert.equal(late.timer, null);
  assert.equal(late.focus[TODAY], 1);
  assert.equal(act(late, start).focus[TODAY], 1);
  // one that ran out on the iPhone and nobody saw still counts when the next starts
  const next = act(on, { id: 'f3', type: 'focus', minutes: 25, at: at('20:59') });
  assert.equal(next.focus[TODAY], 1);
  assert.equal(next.timer.endsAt, at('21:24'));
  for (const odd of [{ minutes: 3 }, { minutes: 500 }, { minutes: 'x' }, { at: 'x' }, { at: 5 }, { id: '' }]) assert.equal(act(idle, { ...start, ...odd }).timer, null, JSON.stringify(odd));
  setNow('2026-12-23', '18:00');
});

test('just after midnight, what it sends is of the new day: a snapshot of yesterday would drop the tick it confirms', needs('src/features/WatchSync.ios.js'), async () => {
  const effects = [];
  const sent = [];
  const at = setNow('2026-12-27', '23:59');
  const { file } = createApp({
    mocks: {
      react: { useEffect: (run) => effects.push(run), useRef: (current) => ({ current }), useState: (first) => [first, () => {}] },
      expo: { requireOptionalNativeModule: () => ({ takeActions: () => [], addListener: () => ({ remove() {} }), send: (json) => sent.push(JSON.parse(json).day) }) },
      'expo-asset': { Asset: {} },
      './alterImages': { ALTER_IMAGES: {}, VERSION: 1 },
      './health': { useHealth: () => ({}) },
      './liveRest': { useLiveRest: () => null },
      './now': { useNow: () => at }, // it only moves once a minute
      './store': { useStore: () => ({ state: {}, applyWatch() {}, finishTimer() {} }) },
      './training': { workoutDay: () => '2026-12-27' },
      './watchData': { watchSnapshot: (state, day) => ({ day, alter: { picture: '' } }), actionId: () => '', withWatchActions: () => ({}) },
    },
  });
  file('src/features/WatchSync.ios.js').default();
  setNow('2026-12-28', '00:00');
  effects.forEach((run) => run());
  await new Promise((done) => setTimeout(done, 500));
  assert.deepEqual(sent, ['2026-12-28']);
});
