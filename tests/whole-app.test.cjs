/** Protects the app as a whole: every function that reads the state works on New Year, on demo people and on broken backups. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson, fullState } = require('./people.cjs');
const { problemsWith, stateFunctions } = require('./everything.cjs');

const app = createApp();
const functions = stateFunctions(app);

test('there are functions to try', () => assert.ok(functions.length > 100, `${functions.length}`));

test('the change of year, day by day', () => {
  const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'];
  for (const seed of [7, 42])
    for (const day of days) {
      const person = demoPerson(app, day, seed);
      setNow(day, '21:30');
      assert.deepEqual(problemsWith(functions, person, day), [], `person ${seed} on ${day}`);
    }
});

test('a backup with a part missing or empty still opens, and everything works on it', () => {
  const today = '2026-12-23';
  setNow(today);
  const full = fullState(app, today);
  const saved = JSON.stringify(full);
  const usual = new Set(problemsWith(functions, full, today));
  const opens = (what, breakIt) => {
    const state = JSON.parse(saved);
    breakIt(state);
    const problems = problemsWith(functions, app.store.migrate(state), today).filter((problem) => !usual.has(problem));
    assert.deepEqual(problems, [], what);
  };
  const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const PARTS = ['plan', 'body', 'training', 'reminders', 'prefs', 'money', 'nutrition', 'program', 'social'];
  for (const key of Object.keys(full)) {
    if (key === 'habits') continue; // without habits it isn't a backup, and says so
    opens(`without ${key}`, (state) => delete state[key]);
    opens(`${key} is null`, (state) => (state[key] = null));
    if (!PARTS.includes(key) || !isObject(full[key])) continue;
    for (const part of Object.keys(full[key])) {
      opens(`without ${key}.${part}`, (state) => delete state[key][part]);
      opens(`${key}.${part} is null`, (state) => (state[key][part] = null));
    }
  }
});
