/** Protects what a tip says it changed: only from enough of your own days, never from one you already did, never from chance. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const app = createApp();
const { tipChange } = app.feature('tipChange');
const { shiftDay } = app.feature('dates');

const today = '2027-03-01';
const ago = (n) => shiftDay(today, -n);
const water = (from, to, ml) => Object.fromEntries(Array.from({ length: from - to + 1 }, (_, i) => [ago(from - i), ml(i)]));
const wobble = (base) => (i) => base + [0, 250, -250, 100, -100][i % 5];
const drinks = (tipsSince, before = 2000, after = 2600) => ({ habits: [], water: { ...water(80, 21, wobble(before)), ...water(20, 0, wobble(after)) }, tipsSince: { Water: tipsSince } });

test('the days before a tip against the days after it', () => {
  const state = drinks({ first: ago(70), bottle: ago(21) });
  assert.deepEqual(tipChange(state, 'Water', 'bottle', today), { since: ago(21), what: 'Water', before: '2 L', after: '2.6 L', unit: 'a day', turn: 1 });
  assert.equal(tipChange(drinks({ first: ago(70), bottle: ago(21) }, 2600, 2000), 'Water', 'bottle', today).turn, -1);
  assert.equal(tipChange(drinks({ first: ago(70), bottle: ago(21) }, 2300, 2350), 'Water', 'bottle', today).turn, 0);
});

test('what you ticked on your first day there is what you already did', () => {
  assert.equal(tipChange(drinks({ first: ago(21), bottle: ago(21) }), 'Water', 'bottle', today), null);
  assert.equal(tipChange(drinks({}), 'Water', 'bottle', today), null);
  assert.equal(tipChange({ habits: [] }, 'Water', 'bottle', today), null);
});

test('with few days, or two tips at once, there is only the day it began', () => {
  assert.deepEqual(tipChange(drinks({ first: ago(70), bottle: ago(6) }), 'Water', 'bottle', today), { since: ago(6) });
  assert.deepEqual(tipChange(drinks({ first: ago(70), bottle: ago(21), meals: ago(21) }), 'Water', 'bottle', today), { since: ago(21) });
  // The next one began three days later: what came after it is not this one's any more, and that one has nothing clean before it.
  const both = drinks({ first: ago(70), bottle: ago(21), meals: ago(18) });
  assert.deepEqual(tipChange(both, 'Water', 'bottle', today), { since: ago(21) });
  assert.deepEqual(tipChange(both, 'Water', 'meals', today), { since: ago(18) });
});

test('where nothing is measured it is how often you did it, without the days off', () => {
  const read = { id: 'r', name: 'Read' };
  const completions = {};
  for (let n = 60; n >= 1; n -= 1) if (n <= 20 || n % 2) completions[ago(n)] = ['r'];
  const state = { habits: [read], completions, tipsSince: { Read: { first: ago(60), pages: ago(20) } } };
  assert.deepEqual(tipChange(state, 'Read', 'pages', today), { since: ago(20), what: 'Read', before: '50%', after: '100%', unit: 'of days', turn: 1 });
  // A week away inside it is no week of misses.
  const away = { ...state, completions: Object.fromEntries(Object.entries(completions).filter(([d]) => d > ago(1) || d < ago(5))), vacations: [{ from: ago(5), to: ago(1) }] };
  assert.equal(tipChange(away, 'Read', 'pages', today).after, '100%');
});

test('ticking keeps the day, and taking the tick off forgets it', () => {
  const store = app.storeWith({ habits: [] });
  store.do.tickTip('Water', 'The basics/Tied to things', ago(9));
  assert.deepEqual(store.state.tipsSince, { Water: { 'The basics/Tied to things': ago(9) } });
  store.do.tickTip('Water', 'The basics/Tied to things', ago(3));
  assert.deepEqual([store.state.tipsSince, store.state.tipsDone], [{}, {}]);

  // Undo of a tap by mistake: the day you started comes back.
  store.do.tickTip('Water', 'The basics/Tied to things', ago(3));
  assert.equal(store.state.tipsSince.Water['The basics/Tied to things'], ago(3));

  store.do.saveTip('Water', { name: 'Big bottle', text: '', done: true }, ago(9));
  const [mine] = store.state.tips.Water;
  assert.equal(mine.since, ago(9));
  // Changing its words, or deleting it and taking that back, does not start it again.
  store.do.saveTip('Water', { ...mine, text: 'One litre' }, today);
  assert.equal(store.state.tips.Water[0].since, ago(9));
  store.do.deleteTip('Water', mine.id);
  store.do.saveTip('Water', mine, today);
  assert.equal(store.state.tips.Water[0].since, ago(9));
  store.do.saveTip('Water', { ...mine, done: false, since: null }, today);
  assert.equal('since' in store.state.tips.Water[0], false);
});

test('your alter says which one worked, by its name, and only good news', () => {
  const { factsOf } = app.feature('alterFacts');
  const said = (state) => factsOf(app.storeWith(state).state, today).find((f) => f.key === 'fact:tip')?.text;
  const id = 'The basics/Tied to things';
  assert.equal(said(drinks({ first: ago(70), [id]: ago(21) })), 'Water went from 2 L to 2.6 L a day since “Tied to things”, 8 Feb.');
  assert.equal(said(drinks({ first: ago(70), [id]: ago(21) }, 2600, 2000)), undefined);
});

test('it hardly ever sees a change where there is none', () => {
  let said = 0;
  let all = 0;
  // Two hundred people whose nights change by chance only.
  for (let who = 1; who <= 200; who += 1) {
    let x = who * 7919;
    const dice = () => ((x = (x * 48271) % 2147483647) / 2147483647);
    const sleep = Object.fromEntries(Array.from({ length: 60 }, (_, i) => {
      const slept = 400 + Math.round((dice() + dice() + dice()) * 40);
      return [ago(59 - i), { bed: '00:00', wake: `0${Math.floor(slept / 60)}:${String(slept % 60).padStart(2, '0')}` }];
    }));
    const change = tipChange({ habits: [], sleep, tipsSince: { Sleep: { first: ago(59), dark: ago(28) } } }, 'Sleep', 'dark', today);
    all += 1;
    if (change.turn) said += 1;
  }
  assert.ok(said / all < 0.04, `${said} of ${all}`);
});
