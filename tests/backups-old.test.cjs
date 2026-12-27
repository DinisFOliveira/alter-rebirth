/** Protects backups made by older versions: they open, keep everything that was in them, and opening twice changes nothing. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { store } = app;
const today = '2026-12-23';
setNow(today);
const full = fullState(app);

const copy = (o) => JSON.parse(JSON.stringify(o));
const opensAsItWas = (saved, what) => {
  const opened = copy(store.migrate(copy(saved)));
  assert.deepEqual(copy(store.migrate(copy(opened))), opened, what + ': opened twice');
  assert.ok(opened.program.xpRules.length && opened.program.xpRules.every((rule) => rule.from && rule.key), what + ': rules');
  for (const key of ['completions', 'journal', 'sleep', 'focus', 'haircut', 'quits', 'vacations'])
    if (saved[key]) assert.deepEqual(opened[key], saved[key], what + ': ' + key);
  const idsOf = (state) => [...state.habits, ...(state.archivedHabits || [])].map((habit) => habit.id).sort();
  /* some versions moved habits to the archive */ assert.deepEqual(idsOf(opened), idsOf(saved), what + ': habits');
  if (saved.money?.log) {
    assert.deepEqual(opened.money.log, saved.money.log, what + ': money');
    assert.equal(opened.money.budget, saved.money.budget);
  }
  if (saved.training?.sessions)
    assert.deepEqual(Object.keys(opened.training.sessions), Object.keys(saved.training.sessions), what + ': workouts');
  if (saved.body?.weights) assert.deepEqual(opened.body.weights, saved.body.weights, what + ': weights');
  return opened;
};
// 3
test('with any part missing, nothing else is lost', () => {
  opensAsItWas(full, 'a full state');
  opensAsItWas(store.makeDefaultState(), 'a fresh one');
  for (const version of [undefined, 2, 4, 5]) opensAsItWas({ ...full, presetsVersion: version }, 'presets ' + version);
  for (const key of Object.keys(full)) {
    if (key === 'habits') continue;
    const { [key]: gone, ...rest } = full;
    opensAsItWas(rest, 'without ' + key);
  }
});

test('states of older versions', () => {
  {
    const s = copy(full);
    delete s.program.judgeFrom;
    delete s.program.planCore;
    opensAsItWas(s, 'old program');
    s.nutrition = { goal: null };
    opensAsItWas(s, 'no goal yet');
    delete s.nutrition;
    opensAsItWas(s, 'before the diary');
    s.prefs = { holdTick: false, focusMin: 50, trainView: 'calories' };
    s.reminders = { on: true, times: { bed: '23:00' }, off: { x: true }, schedule: { bed: '23:30', wake: '07:30' } };
    s.timer = { mode: 'focus', startedAt: 1, endsAt: 2 };
    s.unknown = 'kept';
    const m = opensAsItWas(s, 'everything else');
    assert.equal(m.unknown, 'kept');
    assert.equal(m.prefs.focusMin, 50);
    assert.deepEqual(m.reminders.schedule, { bed: '23:30', wake: '07:30' });
    assert.deepEqual(m.timer, s.timer);
  }
});

test('what is not a backup, and parts that hold nonsense', () => {
  const copyOf = (o) => JSON.parse(JSON.stringify(o));
  assert.throws(() => store.migrate({}), 'no habits: not a backup');
  assert.throws(() => store.migrate({ habits: null }));
  const opened = store.migrate({
    ...copyOf(full),
    completions: null,
    journal: [],
    body: { weights: null, food: [1], inbody: {} },
    program: { ...copyOf(full.program), coreHistory: null, startDay: null },
    plan: { firstStart: null },
    money: { log: null, budget: 300 },
  });
  assert.deepEqual(opened.completions, {});
  assert.deepEqual(opened.journal, {});
  assert.deepEqual(copyOf(opened.body), { weights: {}, food: {}, inbody: [] });
  assert.ok(Array.isArray(opened.program.coreHistory) && opened.program.startDay);
  assert.ok(opened.plan.firstStart);
  assert.deepEqual(opened.money.log, []);
  assert.equal(opened.money.budget, 300);
});
