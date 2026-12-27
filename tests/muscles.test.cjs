/** Protects the muscles: every exercise has its parts, the drawing covers them all, warm-ups count for nothing, and each program fills its own bars. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { feature, store } = app;

const exercises = feature('exercises');
const strength = feature('strength');
const bodyMap = feature('bodyMap');
const progression = feature('progression');
const training = feature('training');
const programs = feature('programs');

test('every exercise has its parts, in the right muscle', () => {
  for (const [name, exercise] of Object.entries(exercises.EXERCISES)) {
    const parts = exercises.partsOf(name, exercise.muscle);
    assert.ok(parts.main.length, name);
    for (const k of [...parts.main, ...parts.help]) assert.ok(exercises.PARTS[k], name + k);
    assert.ok(parts.main.some((k) => exercises.PARTS[k].group === exercise.muscle) || name === 'Back extension', name);
    assert.equal(new Set([...parts.main, ...parts.help]).size, parts.main.length + parts.help.length, name);
  }
  for (const migrated of Object.keys(exercises.MUSCLES))
    assert.equal(exercises.PARTS[exercises.partsOf('My thing', migrated).main[0]].group, migrated);
  assert.equal(exercises.muscleLabel('Rope tricep thing', 'arms'), 'Triceps');
  assert.equal(exercises.muscleLabel('Biceps curl', 'arms'), 'Biceps');
  assert.equal(exercises.muscleLabel('x', 'other'), 'Other');
});

test('every part is drawn, and a touch finds it', () => {
  const drawn = new Set([...bodyMap.PART_PLATES.front, ...bodyMap.PART_PLATES.back].map((p) => p.muscle));
  assert.deepEqual([...drawn].sort(), Object.keys(exercises.PARTS).sort());
  for (const person of ['front', 'back'])
    for (const parts of bodyMap.PART_PLATES[person]) {
      assert.ok(!/NaN|undefined/.test(parts.d));
      const exercise = parts.points.reduce((n, q) => n + q[0], 0) / parts.points.length;
      const y = parts.points.reduce((n, q) => n + q[1], 0) / parts.points.length;
      assert.equal(
        bodyMap.muscleAt(person, 82 + exercise, y, bodyMap.PART_PLATES[person] && bodyMap.PART_PLATES),
        parts.muscle,
        person + parts.muscle,
      );
    }
});

test('warm-ups count for nothing, from the rules that say so', () => {
  const oneSet = (o = {}) => ({ kg: 50, reps: 8, done: true, ...o });
  const log = {
    sessions: {
      '2026-12-22': {
        finished: true,
        exercises: [{ name: 'Bench press', sets: [oneSet({ type: 'warmup' }), oneSet(), oneSet(), oneSet()] }],
      },
    },
    programs: [],
  };
  const week = strength.partsWeek(log, '2026-12-21', '2026-12-24');
  assert.equal(week.sets.midChest, 3);
  assert.equal(week.sets.triceps, 1.5);
  assert.equal(week.last.triceps, '2026-12-22');
  assert.equal(week.sets.biceps, 0);
  const day = '2026-12-22';
  const workout = {
    finished: true,
    exercises: [
      { name: 'Bench press', sets: [...Array(4)].map(() => oneSet({ type: 'warmup' })).concat([...Array(4)].map(() => oneSet())) },
    ],
  };
  const xpBy = (k) =>
    progression.sessionXp(
      { habits: [], completions: {}, training: { sessions: { [day]: workout } }, program: { xpRules: [{ from: '2026-01-01', key: k }] } },
      day,
    );
  const xpNow = xpBy('work');
  assert.equal(xpBy('fair') - xpNow, Math.round(25) - Math.round(12.5));
  const person = feature('demo').demoState(store.migrate, 'x', new Date(), 7);
  const savedBefore = { ...person, program: { ...person.program, xpRules: [{ from: '2026-10-01', key: 'fair', soft: true }] } };
  const migrated = store.migrate(JSON.parse(JSON.stringify(savedBefore)));
  assert.equal(migrated.program.xpRules.length, 2);
  assert.equal(migrated.program.xpRules[1].key, 'work');
  const again = store.migrate(JSON.parse(JSON.stringify(migrated)));
  assert.equal(again.program.xpRules.length, 2);
  const today = feature('dates').dayKey();
  assert.ok(migrated.program.xpRules[1].from > today);
  assert.equal(
    progression.progression(migrated, today).totalXp ?? progression.progression(migrated, today).xp,
    progression.progression({ ...savedBefore }, today).totalXp ?? progression.progression({ ...savedBefore }, today).xp,
  );
});

test('a week of each program fills its own bars, and none goes over', () => {
  for (const program of programs.PROGRAMS) {
    const mine = training.fromLibrary(program.key, 'x');
    const following = { sessions: {}, programs: [mine], programId: 'x' };
    for (const complex of [false, true]) {
      const aims = strength.aimsOf(following, complex);
      const muscles = complex ? feature('exercises').PARTS : feature('exercises').MUSCLES;
      for (const muscle in muscles) assert.ok(aims[muscle] >= 0 && aims[muscle] <= muscles[muscle].target, program.key + muscle);
      assert.ok(Object.values(aims).filter(Boolean).length >= (complex ? 9 : 6), program.key + ' trains most of the body');
      for (let from = 0; from < mine.days.length; from++) {
        const sessions = {};
        for (let i = 0; i < program.perWeek; i++) {
          const day = mine.days[(from + i) % mine.days.length];
          const workout = training.makeSession(mine, day.id);
          workout.exercises.forEach((e, j) => {
            e.sets = Array.from({ length: day.exercises[j].sets }, () => ({ kg: 20, reps: 10, done: true }));
          });
          workout.finished = true;
          sessions['2026-12-' + (21 + i)] = workout;
        }
        const log = { ...following, sessions };
        const sets = complex ? strength.partsWeek(log, '2026-12-21', '2026-12-27').sets : training.weekVolume(log, '2026-12-27').sets;
        for (const muscle in muscles) {
          if (!aims[muscle]) continue;
          const load = strength.muscleLoad(muscle, sets[muscle], aims[muscle]);
          assert.equal(load.part, 1, `${program.key} from ${from}: ${muscle} ${sets[muscle]} of ${aims[muscle]}`);
          assert.notEqual(load.state, 'over', program.key + muscle);
        }
      }
    }
  }
});

test('without a program, or with an empty one', () => {
  for (const log of [
    undefined,
    {},
    { sessions: {} },
    { sessions: {}, programs: [{ id: 'e', name: 'E', perWeek: 3, days: [] }], programId: 'e' },
    { sessions: {}, programs: [{ id: 'e', name: 'E', perWeek: 0, days: [{ id: 'd1', name: 'A', exercises: [] }] }], programId: 'e' },
  ])
    for (const complex of [false, true])
      for (const aim of Object.values(strength.aimsOf(log, complex))) assert.ok(aim >= 0 && Number.isFinite(aim));
  assert.equal(strength.muscleLoad('chest', 10).state, 'enough');
  assert.equal(strength.muscleLoad('chest', 6).state, 'some');
  assert.equal(strength.muscleLoad('chest', 6, 6).state, 'enough');
  assert.equal(strength.muscleLoad('chest', 21, 6).state, 'over');
});
