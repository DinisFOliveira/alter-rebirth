/** Protects the workout as it fits today: short on time, what hurts, notes and rests that stay, what goes into the program afterwards, and old sets put right. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, bestTime } = require('./harness.cjs');

const app = createApp();
const { act, dates, feature, store } = app;
const { shiftDay } = dates;
const training = feature('training');
const workoutToday = feature('workoutToday');
const exercises = feature('exercises');
const programs = feature('programs');
const strength = feature('strength');
const today = '2026-12-24';
setNow(today, '18:00');
const daysAgo = (n) => shiftDay(today, -n);

const namesOf = (s) => s.exercises.map((e) => e.name);
const ticked = (s, kg = 50, reps = 8, n = 99) => ({
  ...s,
  exercises: s.exercises.map((e, i) => ({ ...e, sets: e.sets.map((x) => (i < n ? { ...x, kg, reps, done: true } : x)) })),
});
const upperLower = training.fromLibrary('ul4', 'p1');
const trainingWith = (x = {}) => ({ programs: [upperLower], programId: 'p1', sessions: {}, ...x });
// hurting
let person = { ...store.migrate({ ...store.makeDefaultState(), habits: [] }), training: trainingWith() };
/** One action of the store on `st`; what comes back is the training. */
const does = (name, ...args) => {
  person = act(person, name, ...args);
  return person.training;
};
test('short on time: the first exercises, whole', () => {
  for (const lib of programs.PROGRAMS) {
    const q = training.fromLibrary(lib.key, 'q');
    const t = { programs: [q], programId: 'q', sessions: {} };
    for (const d of q.days) {
      const full = workoutToday.todaysWorkout(t, q, d.id);
      assert.deepEqual(
        namesOf(full),
        d.exercises.map((e) => e.name),
      );
      assert.ok(!('left' in full) && !('short' in full) && !('spared' in full));
      for (const m of [45, 30]) {
        const s = workoutToday.todaysWorkout(t, q, d.id, m);
        assert.ok(s.exercises.length >= 1);
        assert.deepEqual(namesOf(s), namesOf(full).slice(0, s.exercises.length), 'the first ones, in order');
        assert.deepEqual([...namesOf(s), ...(s.left || [])], namesOf(full));
        s.exercises.forEach((e, i) => assert.equal(e.sets.length, full.exercises[i].sets.length, 'whole exercises'));
        const min = s.exercises.reduce((n, e) => n + (e.planned * (exercises.EXERCISES[e.name].rest + 40)) / 60, 0);
        assert.ok(min <= m || s.exercises.length === 1, lib.key + ' ' + d.name + ' ' + m + ' → ' + min);
        assert.equal(!!s.short, s.exercises.length < full.exercises.length);
        assert.equal(training.sessionDiffers(q, s), false, 'nothing to keep');
      }
      const times = workoutToday.shortTimes(t, q, d.id);
      assert.ok(times.every((m) => [45, 30].includes(m)));
    }
  }
  assert.deepEqual(workoutToday.shortTimes(trainingWith(), upperLower, 'd1'), [45, 30]);
  assert.deepEqual(namesOf(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1', 45)), [
    'Bench press',
    'Barbell row',
    'Overhead press',
    'Lat pulldown',
  ]);
  assert.deepEqual(namesOf(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1', 30)), ['Bench press', 'Barbell row']);
  assert.ok(
    namesOf(workoutToday.todaysWorkout(trainingWith({ rests: { 'Bench press': 90, 'Barbell row': 90 } }), upperLower, 'd1', 30)).length > 2,
    'your own shorter rests make room for more',
  );
  assert.deepEqual(workoutToday.shortTimes(trainingWith(), upperLower, 'nope'), []);
  assert.deepEqual(workoutToday.todaysWorkout(trainingWith(), upperLower, null, 30).exercises, []);
  // next time: targets from the last time each was really done, the rotation goes on, no comparing with a full one
  {
    const s1 = training.closed(ticked(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1'), 40));
    const s2 = training.closed(ticked(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1', 30), 60));
    const t = trainingWith({ sessions: { [daysAgo(8)]: s1, [daysAgo(4)]: s2 } });
    assert.equal(training.lastTime(t, 'Lat pulldown', today).day, daysAgo(8));
    assert.equal(training.lastTime(t, 'Bench press', today).day, daysAgo(4));
    assert.equal(training.weeksOff(t, training.lastTime(t, 'Lat pulldown', today), today, 'Lat pulldown'), 0);
    assert.equal(training.nextDay(t, upperLower, today), 'd2');
    assert.equal(strength.workoutReport(t, {}, daysAgo(4)).last, null);
    const t2 = trainingWith({ sessions: { ...t.sessions, [today]: s1 } });
    assert.equal(strength.workoutReport(t2, {}, today).last.day, daysAgo(8), 'compares with the last full one');
    // two short weeks: still no "weeks off" for what was only left out for time
    const t3 = trainingWith({ sessions: { [daysAgo(20)]: s1, [daysAgo(13)]: s2, [daysAgo(6)]: s2 } });
    assert.equal(training.weeksOff(t3, training.lastTime(t3, 'Lat pulldown', today), today, 'Lat pulldown'), 0);
  }
});

test('a workout left open is closed, short or not', () => {
  {
    const at = Date.now() - 30 * 36e5;
    const s = ticked(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1', 30));
    const day = dates.dayKey(new Date(at));
    assert.equal(training.forgottenWorkout(trainingWith({ sessions: { [day]: { ...s, startedAt: at } } })), day);
  }
});

test('the list of what loads each joint', () => {
  for (const [j, x] of Object.entries(exercises.JOINTS)) {
    assert.ok(x.label);
    for (const n of x.loads) assert.ok(exercises.EXERCISES[n], j + ' ' + n);
    assert.equal(new Set(x.loads).size, x.loads.length, j);
    for (const m of x.muscles) assert.ok(exercises.MUSCLES[m]);
  }
  assert.ok(
    exercises.loadsJoint('shoulder', 'Mine', 'chest') &&
      !exercises.loadsJoint('shoulder', 'Mine', 'quads') &&
      !exercises.loadsJoint('nope', 'Squat', 'quads'),
  );
});

test('it hurts: nothing that loads it is left, and the program stays', () => {
  const table = [];
  for (const lib of programs.PROGRAMS) {
    const q = training.fromLibrary(lib.key, 'q');
    const equips = new Set(q.days.flatMap((d) => d.exercises.map((e) => exercises.EXERCISES[e.name].equip)));
    for (const joint of Object.keys(exercises.JOINTS)) {
      const t = { programs: [q], programId: 'q', sessions: {}, hurts: { [joint]: { from: today, until: dates.shiftDay(today, 14) } } };
      for (const d of q.days) {
        const s = workoutToday.todaysWorkout(t, q, d.id);
        const n = namesOf(s);
        assert.equal(new Set(n).size, n.length, 'no doubles');
        assert.ok(
          n.filter((x) => exercises.sameMove(x, 'Deadlift')).length <=
            Math.max(1, d.exercises.filter((e) => exercises.sameMove(e.name, 'Deadlift')).length),
          'no pile of deadlifts ' + n,
        );
        for (const e of s.exercises) {
          assert.equal(workoutToday.hurtBy(t, e), null);
          const was = d.exercises.find((x) => x.name === (e.for ?? e.name));
          assert.equal(e.sets.length, was.sets);
          if (e.for) {
            assert.notEqual(e.for, e.name);
            if (lib.place !== 'gym')
              assert.ok(
                equips.has(exercises.EXERCISES[e.name].equip) || exercises.EXERCISES[e.name].equip === 'bodyweight',
                lib.key + ' ' + e.name,
              );
            assert.ok(!['Good morning', 'Nordic curl', 'Deadlift', 'Kettlebell swing'].includes(e.name));
            table.push([joint, e.for, e.name]);
          }
        }
        assert.equal(s.exercises.length + (s.spared?.length || 0), d.exercises.length);
        assert.equal(training.sessionDiffers(q, s), false, lib.key + ' ' + joint + ' ' + d.name + JSON.stringify([n, s.spared]));
        assert.deepEqual(
          training.meantExercises(d.exercises, s).map((x) => x.name),
          d.exercises.map((x) => x.name),
        );
      }
    }
  }
  // one you know comes first; triceps never become a curl
  {
    const t = trainingWith({
      hurts: { back: { until: '2999-01-01' } },
      sessions: {
        [daysAgo(90)]: training.closed(ticked({ ...training.makeSession(null), exercises: [training.newExercise('Machine row')] })),
      },
    });
    assert.equal(workoutToday.todaysWorkout(t, upperLower, 'd1').exercises.find((e) => e.for === 'Barbell row').name, 'Machine row');
  }
  for (const [, x, y] of table) if (exercises.EXERCISES[x].muscle === 'arms') assert.ok(exercises.sameMove(x, y), x + ' ' + y);
});

test('said in the middle of it, and two weeks later', () => {
  {
    let t = does('startWorkout', today, 'd1', true);
    assert.equal(t.sessions[today].exercises.length, 7);
    does('updateSet', today, 0, 0, { kg: 60, reps: 8, done: true });
    const before = person.training;
    t = does('sayHurt', today, 'elbow', 'Bench press');
    const s = t.sessions[today];
    assert.equal(s.exercises[0].name, 'Bench press');
    assert.equal(s.exercises[0].sets.length, 1);
    assert.equal(s.exercises[1].for, 'Bench press');
    assert.equal(s.exercises[1].sets.length, 3);
    assert.ok(!s.exercises.slice(1).some((e) => workoutToday.hurtBy(t, e)));
    assert.equal(training.sessionDiffers(upperLower, s), false);
    assert.equal(t.hurts.elbow.until, dates.shiftDay(today, 14));
    assert.ok(!t.hurts.elbow.also);
    t = does('takeBackHurt', today, before.hurts, before.sessions[today]);
    assert.deepEqual(t.sessions[today], before.sessions[today]);
    assert.ok(!t.hurts);
    // said of one the list doesn't have for that joint: it counts all the same, and is not forgotten
    t = does('sayHurt', today, 'wrist', 'Lat pulldown');
    assert.deepEqual(t.hurts.wrist.also, ['Lat pulldown']);
    assert.ok(!namesOf(t.sessions[today]).includes('Lat pulldown'));
    t = does('sayHurt', today, 'wrist', 'Lat pulldown');
    assert.deepEqual(t.hurts.wrist.also, ['Lat pulldown']);
    assert.ok(!namesOf(workoutToday.todaysWorkout(t, upperLower, 'd1')).includes('Lat pulldown'));
    // removing the one standing in doesn't take the original out of the program
    const i = t.sessions[today].exercises.findIndex((e) => e.for === 'Lat pulldown');
    t = does('removeExercise', today, i);
    assert.equal(training.sessionDiffers(upperLower, t.sessions[today]), false);
    // two weeks later it asks, once; still hurts keeps it out, gone brings it back
    const later = dates.shiftDay(today, 14);
    assert.equal(workoutToday.hurtToAsk(t, dates.shiftDay(today, 13)), null);
    assert.equal(workoutToday.hurtToAsk(t, later), 'wrist');
    t = does('stillHurts', 'wrist');
    assert.equal(workoutToday.hurtToAsk(t, later), null);
    assert.ok(workoutToday.hurtBy(t, { name: 'Bench press' }));
    t = does('endHurt', 'wrist');
    assert.equal(workoutToday.hurtBy(t, { name: 'Bench press' }), null);
    assert.deepEqual(
      namesOf(workoutToday.todaysWorkout(t, upperLower, 'd1')),
      upperLower.days[0].exercises.map((e) => e.name),
    );
  }
});

test('back after two weeks out: lighter', () => {
  {
    const out = training.closed(
      ticked(workoutToday.todaysWorkout(trainingWith({ hurts: { elbow: { until: '2999-01-01' } } }), upperLower, 'd1')),
    );
    const t = trainingWith({
      sessions: {
        [daysAgo(20)]: training.closed(ticked(workoutToday.todaysWorkout(trainingWith(), upperLower, 'd1'), 60)),
        [daysAgo(13)]: out,
        [daysAgo(6)]: out,
      },
    });
    const last = training.lastTime(t, 'Bench press', today);
    assert.equal(last.day, daysAgo(20));
    const off = training.weeksOff(t, last, today, 'Bench press');
    assert.equal(off, 2);
    assert.equal(training.suggestion('Bench press', last, undefined, { off }).kg, 52.5);
    assert.equal(training.weeksOff(t, training.lastTime(t, 'Barbell row', today), today, 'Barbell row'), 0);
    assert.equal(training.weeksOff(t, last, today), 0);
  }
});

test('into the program goes only what was meant', () => {
  person = { ...person, training: trainingWith() };
  {
    let t = does('startWorkout', today, 'd1', true, 30);
    assert.deepEqual(t.sessions[today].left.length, 5);
    // a machine is taken: last; then free again: now
    t = does('moveExercise', today, 0, 1);
    assert.deepEqual(namesOf(t.sessions[today]), ['Barbell row', 'Bench press']);
    assert.equal(training.sessionDiffers(upperLower, t.sessions[today]), false, 'the order of one day is not the program');
    t = does('replaceExercise', today, 0, 'Dumbbell row');
    assert.equal(training.sessionDiffers(upperLower, t.sessions[today]), true);
    t = does('addExercise', today, 'Plank');
    person = { ...person, training: { ...t, sessions: { [today]: ticked(t.sessions[today], 50, 8, 2) } } };
    t = does('finishWorkout', today);
    assert.deepEqual(namesOf(t.sessions[today]), ['Dumbbell row', 'Bench press'], 'never ticked: left out');
    t = does('saveSessionToProgram', today);
    const saved = training.activeProgram(t).days[0].exercises;
    assert.deepEqual(
      saved.map((e) => e.name).sort(),
      ['Bench press', 'Dumbbell row', 'Overhead press', 'Lat pulldown', 'Lateral raise', 'Biceps curl', 'Triceps pushdown'].sort(),
      'what was left out for time stays in the program',
    );
    assert.deepEqual(
      saved.map((e) => e.name),
      ['Bench press', 'Dumbbell row', 'Overhead press', 'Lat pulldown', 'Lateral raise', 'Biceps curl', 'Triceps pushdown'],
      'in its place',
    );
    assert.equal(saved.find((e) => e.name === 'Bench press').sets, 4);
    assert.ok(saved.every((e) => e.sets >= 1 && e.reps.length === 2));
    assert.equal(training.sessionDiffers(training.activeProgram(t), t.sessions[today]), false, 'kept: nothing more to ask');
  }
  // swapped, and then not done after all: the program stays
  {
    const s = training.makeSession(upperLower, 'd1');
    s.exercises[6] = { ...training.newExercise('Skull crusher'), was: 'Triceps pushdown' };
    assert.equal(training.sessionDiffers(upperLower, s), true);
    assert.equal(training.sessionDiffers(upperLower, training.closed(ticked(s, 50, 8, 6))), false);
    assert.equal(training.sessionDiffers(upperLower, training.closed(ticked(s))), true);
  }
  // the first one swapped, the second moved
  {
    person = { ...person, training: trainingWith() };
    let t = does('startWorkout', today, 'd1');
    t = does('replaceExercise', today, 0, 'Dips');
    t = does('moveExercise', today, 1, 6);
    assert.deepEqual(
      training.meantExercises(upperLower.days[0].exercises, t.sessions[today]).map((x) => x.name),
      ['Dips', ...upperLower.days[0].exercises.slice(1).map((e) => e.name)],
    );
    t = does('replaceExercise', today, 0, 'Push-up');
    t = does('replaceExercise', today, 0, 'Bench press');
    assert.ok(!('was' in t.sessions[today].exercises[0]));
    assert.equal(training.sessionDiffers(upperLower, t.sessions[today]), false);
  }
  // unfinished exercises aren't taken out of the program
  {
    const s = training.closed(ticked(training.makeSession(upperLower, 'd1'), 50, 8, 5));
    assert.equal(s.exercises.length, 5);
    assert.equal(training.sessionDiffers(upperLower, s), false);
    const all = training.closed(ticked(training.makeSession(upperLower, 'd1')));
    assert.ok(!('left' in all));
    const removed = ticked({ ...training.makeSession(upperLower, 'd1') });
    removed.exercises.splice(2, 1);
    assert.equal(training.sessionDiffers(upperLower, removed), true);
    // the same exercise twice in a day
    const q = {
      ...upperLower,
      days: [
        {
          ...upperLower.days[0],
          exercises: [upperLower.days[0].exercises[0], upperLower.days[0].exercises[1], upperLower.days[0].exercises[0]],
        },
      ],
    };
    const tq = { programs: [q], programId: 'p1', sessions: {} };
    for (const m of [null, 45, 30]) {
      const s2 = workoutToday.todaysWorkout(tq, q, 'd1', m);
      assert.equal(training.sessionDiffers(q, s2), false, 'twice ' + m + namesOf(s2));
    }
  }
});

test('notes and rests stay with the exercise', () => {
  person = { ...person, training: trainingWith() };
  {
    let t = does('startWorkout', daysAgo(3), 'd1');
    does('setExerciseNote', daysAgo(3), 0, 'Seat on 4');
    does('setExerciseNote', daysAgo(3), 1, 'Straps');
    person = { ...person, training: { ...person.training, sessions: { [daysAgo(3)]: ticked(person.training.sessions[daysAgo(3)]) } } };
    does('finishWorkout', daysAgo(3));
    t = does('startWorkout', today, 'd1');
    assert.equal(t.sessions[today].exercises[0].note, 'Seat on 4');
    t = does('replaceExercise', today, 0, 'Dumbbell bench press');
    assert.ok(!t.sessions[today].exercises[0].note, 'the note is not the other exercise');
    t = does('replaceExercise', today, 0, 'Bench press');
    assert.equal(t.sessions[today].exercises[0].note, 'Seat on 4');
    t = does('setExerciseNote', today, 1, '');
    assert.equal(workoutToday.withNote(t, { name: 'Barbell row' }).note, undefined, 'taken away for good');
    assert.equal(workoutToday.withNote(t, { name: 'Bench press' }).note, 'Seat on 4');
    assert.equal(workoutToday.withNote(t, { name: 'Squat', note: 'x' }).note, undefined);
    assert.equal(workoutToday.restOf(t, 'Bench press'), 180);
    t = does('setRest', 'Bench press', 150);
    assert.equal(workoutToday.restOf(t, 'Bench press'), 150);
    assert.equal(workoutToday.restOf(t, 'Squat'), 180);
    assert.equal(workoutToday.restOf({}, 'Nothing'), 120);
  }
});

test('an old set put right: the false record goes', () => {
  {
    const day = (n) => training.closed(ticked(training.makeSession(upperLower, 'd1'), n));
    person = {
      ...person,
      training: trainingWith({ sessions: { [daysAgo(20)]: day(60), [daysAgo(10)]: day(60), [daysAgo(5)]: day(62.5) } }),
    };
    does('updateSet', daysAgo(10), 0, 1, { kg: 600 });
    assert.deepEqual(training.prsOn(person.training, daysAgo(10)), ['Bench press']);
    assert.ok(!training.prsOn(person.training, daysAgo(5)).includes('Bench press'));
    does('updateSet', daysAgo(10), 0, 1, { kg: 60 });
    assert.deepEqual(training.prsOn(person.training, daysAgo(10)), []);
    assert.ok(training.prsOn(person.training, daysAgo(5)).includes('Bench press'));
    const n = training.countSets(person.training.sessions[daysAgo(10)]);
    does('removeSet', daysAgo(10), 0, 1);
    assert.equal(training.countSets(person.training.sessions[daysAgo(10)]), n - 1);
    assert.equal(person.training.sessions[daysAgo(10)].finished, true);
  }
});

test('broken states and years of workouts', () => {
  for (const x of [{ hurts: null }, { hurts: { nope: {} } }, { hurts: { knee: null } }, { rests: null }, { makeup: null }]) {
    const t = trainingWith(x);
    workoutToday.todaysWorkout(t, upperLower, 'd1', 30);
    workoutToday.shortTimes(t, upperLower, 'd1');
    workoutToday.hurtToAsk(t, today);
    workoutToday.withHurt(t, upperLower, today, 'knee', 'Squat');
  }
  // years of workouts stay quick
  {
    const sessions = {};
    for (let i = 1; i < 700; i++)
      sessions[daysAgo(i)] = training.closed(ticked(training.makeSession(upperLower, upperLower.days[i % 4].id)));
    const t = trainingWith({ sessions, hurts: { shoulder: { until: '2999-01-01' } } });
    const ms = bestTime(() => {
      workoutToday.shortTimes(t, upperLower, 'd1');
      workoutToday.todaysWorkout(t, upperLower, 'd1');
    });
    assert.ok(ms < 150, 'slow: ' + ms);
  }
});

test('a workout deleted takes the tick of its habit with it', () => {
  const habits = [
    { id: 'gym', name: feature('habitPresets').PLAN_HABITS.gym },
    { id: 'read', name: 'Read' },
  ];
  const other = { '2026-12-20': { finished: true } };
  for (const day of [today, daysAgo(1)]) {
    const before = { habits, completions: { [day]: ['read', 'gym'] }, training: { sessions: { [day]: { finished: true }, ...other } } };
    const after = act(before, 'deleteWorkout', day);
    assert.deepEqual(after.completions[day], ['read']);
    assert.deepEqual(after.training.sessions, other);
  }
  const unfinished = { habits, completions: { [today]: ['gym'] }, training: { sessions: { [today]: {} } } };
  assert.deepEqual(act(unfinished, 'deleteWorkout', today).completions[today], ['gym'], 'one you never finished ticked nothing');
});
