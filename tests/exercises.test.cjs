/** Protects the list of exercises: each one trains something, can be swapped, is found by its other names, and every program is made of them. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;

const exercises = feature('exercises');
const common = feature('common');
const programs = feature('programs');
const source = readSource('src/features/exercises.js');

const NAMES = Object.keys(exercises.EXERCISES);
test('every exercise trains something, and has another to swap with', () => {
  assert.ok(NAMES.length >= 155, NAMES.length);
  for (const n of NAMES) {
    const i = exercises.EXERCISES[n];
    const p = exercises.partsOf(n, i.muscle);
    assert.ok(p.main.length, n + ' trains nothing');
    for (const k of [...p.main, ...p.help]) assert.ok(exercises.PARTS[k], n + ' ' + k);
    assert.ok(!p.main.some((k) => p.help.includes(k)), n);
    assert.ok(n === 'Back extension' || p.main.some((k) => exercises.PARTS[k].group === i.muscle), n + ' is in another group');
    assert.ok(i.reps[0] < i.reps[1] && i.step >= 0 && i.rest >= 45 && i.rest <= 210, n);
    assert.ok(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell'].includes(i.equip), n);
    assert.ok(/^[A-Za-z][A-Za-z0-9 ()'’&/-]{1,39}$/.test(n), n);
    assert.equal(exercises.libraryName(n), n);
    assert.equal(exercises.libraryName(n.toUpperCase() + 'S') === null, false, n + 's');
    assert.equal((source.match(new RegExp(`^  '?${n}'?: X\\(`, 'gm')) || []).length, 1, n);
    assert.ok(
      NAMES.some((o) => o !== n && exercises.sameMove(n, o)),
      n + ' has nothing to swap with',
    );
  }
});

test('the lists name real exercises, each once', () => {
  for (const j of Object.values(exercises.JOINTS)) {
    assert.equal(new Set(j.loads).size, j.loads.length);
    for (const n of j.loads) assert.ok(exercises.EXERCISES[n], n);
  }
  const moves = source.slice(source.indexOf('const MOVES'), source.indexOf('export const sameMove'));
  for (const [, n] of moves.matchAll(/'([^']+)'/g)) assert.ok(exercises.EXERCISES[n], n);
  const works = source.slice(source.indexOf('const WORKS'), source.indexOf('const partList'));
  const listed = [...works.matchAll(/\['([^']+)'/g)].flatMap((m) => m[1].split('|'));
  assert.equal(new Set(listed).size, listed.length, 'twice in WORKS');
  for (const n of listed) assert.ok(exercises.EXERCISES[n], n);
  assert.equal(listed.length, NAMES.length);
  for (const p of Object.keys(exercises.PARTS)) assert.ok(NAMES.filter((n) => exercises.partsOf(n).main.includes(p)).length >= 2, p);
});

test('found by other names', () => {
  for (const [t, n] of [
    ['sumo deadlift', 'Sumo deadlift'],
    ['Deadlifts', 'Deadlift'],
    ['stiff-legged deadlift', 'Stiff-leg deadlift'],
    ['RDL', 'Romanian deadlift'],
    ['pendlay rows', 'Pendlay row'],
    ['barbell rows', 'Barbell row'],
    ['hex bar deadlift', 'Trap bar deadlift'],
    ['Bayesian curl', 'Behind-the-back cable curl'],
    ['tricep kickback', 'Triceps kickback'],
    ['sit ups', 'Sit-up'],
    ['hanging knee raises', 'Hanging knee raise'],
    ['leg raises', 'Hanging leg raise'],
    ['wood chops', 'Cable woodchop'],
    ['pullover', 'Dumbbell pullover'],
    ['Glute ham raise', 'Glute-ham raise'],
    ['Arnold press', 'Arnold press'],
    ['banana', null],
  ])
    assert.equal(exercises.libraryName(t), n, t);
});

test('the most common come first', () => {
  {
    const s = readSource('src/features/common.js');
    const order = [...s.slice(s.indexOf('const COMMON'), s.indexOf('const NAMES')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.equal(new Set(order).size, order.length);
    for (const n of order) assert.ok(exercises.EXERCISES[n], n);
    const inOrder = (m) => NAMES.filter((n) => exercises.EXERCISES[n].muscle === m).sort((x, y) => common.byCommon(x, y));
    assert.deepStrictEqual(inOrder('chest').slice(0, 3), ['Bench press', 'Dumbbell bench press', 'Machine chest press']);
    assert.equal(inOrder('quads')[0], 'Squat');
    for (const m of Object.keys(exercises.MUSCLES)) {
      assert.ok(order.includes(inOrder(m)[0]), m);
      assert.ok(inOrder(m).length >= 6, m);
    }
    assert.ok(common.byCommon('Bench press', 'Dips', { Dips: 5 }) > 0);
    assert.ok(common.byCommon('Bench press', 'Dips') < 0);
    assert.ok(common.byCommon('My own', 'Bench press') < 0);
    assert.ok(common.byCommon('Superman', 'Wall sit') !== 0);
  }
});

test('every program is made of them, and the ladders lead somewhere', () => {
  {
    const calisthenics = programs.PROGRAMS.filter((p) => p.place === 'bar');
    assert.ok(calisthenics.length >= 7);
    assert.equal(programs.PLACES.bar, 'Calisthenics');
    assert.equal(new Set(programs.PROGRAMS.map((p) => p.key)).size, programs.PROGRAMS.length);
    for (const p of programs.PROGRAMS) {
      assert.ok(p.days.length >= Math.min(p.perWeek, 2), p.key);
      for (const d of p.days) {
        assert.equal(new Set(d.ex.map((e) => e[0])).size, d.ex.length, p.key + d.name);
        for (const [n, s, lo, hi] of d.ex) {
          assert.ok(exercises.EXERCISES[n], n);
          assert.ok(s >= 1 && s <= 5);
          if (p.place === 'bar') {
            assert.equal(exercises.EXERCISES[n].equip, 'bodyweight', n);
            if (lo) assert.ok(lo <= hi, n);
          }
        }
      }
    }
    for (const p of calisthenics) {
      const groups = new Set(p.days.flatMap((d) => d.ex.flatMap(([n]) => exercises.partsOf(n).main.map((k) => exercises.PARTS[k].group))));
      for (const g of ['chest', 'back', 'quads', 'core']) assert.ok(groups.has(g), p.key + ' leaves out ' + g);
      for (const d of p.days) {
        const sets = d.ex.reduce((n, e) => n + e[1], 0);
        assert.ok(sets >= 14 && sets <= 21, p.key + ' ' + d.name + ' ' + sets);
      }
    }
    for (const n of NAMES) {
      let x = n;
      let k = 0;
      while ((x = exercises.harderThan(x)) && k < 9) {
        assert.ok(exercises.EXERCISES[x], x);
        k += 1;
      }
      assert.ok(k < 9, n);
    }
    assert.equal(exercises.harderThan('Push-up'), 'Archer push-up');
    assert.equal(exercises.harderThan('Pull-up'), 'Chest-to-bar pull-up');
    assert.equal(exercises.harderThan('Muscle-up'), null);
    assert.equal(exercises.harderThan('Bench press'), null);
  }
});
