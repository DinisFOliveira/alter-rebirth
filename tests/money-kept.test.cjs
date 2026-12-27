/** Protects the money quits and skipped wishes keep: it never moves to a goal twice, nor gets lost with one. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { feature, storeWith } = createApp();
const money = feature('money');
setNow('2026-12-24');

let store, act;

test('money moved to a goal', () => {
  const wish = (id, price) => ({ id, name: id, price, added: '2026-12-01', done: 'skipped', doneDay: '2026-12-02' });
  const free = () => money.autoSaved(store.state, Date.now()).free;
  const start = () =>
    storeWith({
      habits: [],
      completions: {},
      quits: [],
      money: {
        ...money.EMPTY_MONEY,
        wishes: [wish('a', 100), wish('b', 50)],
        goals: [
          { id: 'g', name: 'g', target: 500, saved: 20 },
          { id: 'h', name: 'h', target: 90, saved: 0 },
        ],
      },
    });
  store = start();
  act = store.do;
  act.moveKept('g', 100);
  assert.equal(free(), 50);
  act.deleteGoal('g');
  assert.equal(free(), 150, 'back to be moved again');
  store = start();
  act = store.do;
  act.moveKept('g', 100);
  act.addToGoal('g', -90);
  act.deleteGoal('g');
  assert.equal(free(), 80, 'only what was still in it');
  store = start();
  act = store.do;
  act.moveKept('h', 100);
  act.deleteGoal('h');
  assert.equal(free(), 50, 'a goal you reached spent it');
  store = start();
  act = store.do;
  // Money > Wallet offers what the goal is missing, and the rest stays kept.
  act.moveKept('h', money.keptFor(store.state.money.goals[1], free()));
  assert.deepEqual([store.state.money.goals[1].saved, free()], [90, 60]);
  assert.equal(money.keptFor(store.state.money.goals[0], free()), 60, 'all of it when it fits');
  store = start();
  act = store.do;
  act.moveKept('g', 100);
  act.deleteWish('b');
  assert.equal(free(), 0, 'the same money is not moved twice');
  act.deleteWish('a');
  assert.equal(store.state.money.movedKept, 0);
  store = start();
  act = store.do;
  act.moveKept('g', 30);
  act.reopenWish('a');
  assert.equal(free(), 20);
  assert.equal(store.state.money.wishes[0].done, null);
  store = start();
  act = store.do;
  act.deleteGoal('nope');
  assert.equal(store.state.money.goals.length, 2);
});
