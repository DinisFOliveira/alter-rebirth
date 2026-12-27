/** Protects what ticking says: a tick taken back from Yesterday isn't cheered, and a countdown over midnight says which day it counted for. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const said = [];
const app = createApp({
  mocks: {
    './now': { useNow: () => new Date() },
    './toast': { showToast: (text) => said.push(text) },
    './Party': { celebrate: ({ text }) => said.push(text) },
    './tickSound': { playSound: () => said.push('sound'), prepareSound() {}, soundOf: () => 'pop' },
  },
});
const { feature, open, state, store } = app;
const habit = (id, x) => ({ id, name: id, emoji: '⭐', stat: 'body', xp: 10, ...x });
const cut = habit('Plan meals', { per: 'week' });
const read = habit('Read', { minutes: 20 });
const person = (x) => ({ ...store.makeDefaultState(), habits: [cut, read], ...x });
/** The hook, on a state, and what it said since. */
const ticks = (given, how) => {
  open(given);
  said.length = 0;
  return feature('useHabitTick').useHabitTick(how);
};

test('unticking a once a week habit from Yesterday says nothing about XP', () => {
  setNow('2026-12-25', '10:00'); // a Friday
  ticks(person({ completions: { '2026-12-23': [cut.id] } }), { back: true }).onToggle(cut);
  assert.deepEqual(state().completions['2026-12-23'], []);
  assert.deepEqual(said, []);
  ticks(person(), { back: true }).onToggle(cut);
  assert.deepEqual(state().completions['2026-12-24'], [cut.id]);
  assert.equal(said.length, 2, 'the sound, and what it earned');
});

test('a countdown started before midnight counts for that day, and says so', () => {
  setNow('2026-12-25', '00:10');
  const timer = (day) => person({ habitTimers: { [read.id]: { day, total: 1, left: 1, endsAt: Date.now() - 1 } } });
  ticks(timer('2026-12-24')).timedToast(read);
  assert.deepEqual(said, ['✓ Read  ·  for yesterday']);
  open().finishHabitTimer();
  assert.deepEqual(state().completions, { '2026-12-24': [read.id] });
  ticks(timer('2026-12-25')).timedToast(read);
  assert.match(said.join(), /^(\+\d+ XP|✓ Read)$/);
});

test('a countdown paused after midnight goes on from where it was', () => {
  const { timerOf } = feature('habitTimers');
  setNow('2026-12-24', '23:50');
  open(person()).toggleHabitTimer(read.id);
  setNow('2026-12-25', '00:02');
  open().toggleHabitTimer(read.id);
  assert.deepEqual(timerOf(state(), read.id, '2026-12-25', Date.now()), { running: false, left: 8 * 60000, total: 20 * 60000 });
  open().toggleHabitTimer(read.id);
  setNow('2026-12-25', '00:10');
  open().finishHabitTimer();
  assert.deepEqual(state().completions, { '2026-12-25': [read.id] });
});
