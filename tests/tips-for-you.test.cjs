/** Protects the part of a Tips page that is about you: right numbers, and silence while there is nothing to say. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { forYou, PAGES_FOR_YOU } = app.feature('tipsForYou');
const { TIPS } = app.feature('habitTips');
const { shiftDay } = app.feature('dates');
const today = '2026-12-25';
const say = (state, page) => forYou(state, page, today)[0]?.[1];

test('somebody who just started is told nothing about data they don’t have', () => {
  const state = app.store.migrate({ habits: [] });
  const silent = PAGES_FOR_YOU.filter((page) => page !== 'Vitamins');
  assert.deepEqual(silent.filter((page) => forYou(state, page, today).length), []);
  assert.deepEqual(forYou(state, 'Read', today), []);
});

test('every page that has it exists, and with a full life it says something short', () => {
  const state = demoPerson(app);
  for (const page of PAGES_FOR_YOU) {
    assert.ok(TIPS[page], page);
    for (const [name, text] of forYou(state, page, today)) {
      assert.ok(name.length <= 34 && text.length <= 190, `${page}: ${text}`);
      assert.ok(!/NaN|undefined|null|Infinity|—/.test(text), `${page}: ${text}`);
    }
  }
  assert.ok(PAGES_FOR_YOU.filter((page) => forYou(state, page, today).length).length > 10);
});

test('eight weeks of a cream and four of creatine are counted from what you ticked', () => {
  const habits = [{ id: 'a', name: 'Skincare', stat: 'discipline' }, { id: 'b', name: 'Take creatine', stat: 'body' }];
  const done = (n, id) => Object.fromEntries(Array.from({ length: n }, (_, i) => [shiftDay(today, -i), [id]]));
  assert.match(say({ habits, completions: done(12, 'a') }, 'Skincare'), /^Done on 12 of the last 56 days\. Too few/);
  assert.match(say({ habits, completions: done(90, 'a') }, 'Skincare'), /^Done on 56 of the last 56 days\. Enough/);
  assert.match(say({ habits, completions: done(28, 'b') }, 'Creatine'), /^Taken on 28 of the last 28 days\. Your muscles/);
  assert.equal(say({ habits, completions: {} }, 'Creatine'), undefined);
});

test('coffee and sunlight follow the hours you sleep', () => {
  const state = { reminders: { schedule: { bed: '23:30', wake: '07:00' } }, sleep: {} };
  assert.match(say(state, 'No late caffeine'), /23:30.*at 19:30.*before 11:30/);
  assert.match(say(state, 'Morning sunlight'), /before 08:00/);
});

test('vitamin D is only brought up in the dark months', () => {
  assert.equal(forYou({}, 'Vitamins', '2026-12-25').length, 1);
  assert.equal(forYou({}, 'Vitamins', '2027-02-28').length, 1);
  assert.equal(forYou({}, 'Vitamins', '2027-03-01').length, 0);
  assert.equal(forYou({}, 'Vitamins', '2026-07-01').length, 0);
});
