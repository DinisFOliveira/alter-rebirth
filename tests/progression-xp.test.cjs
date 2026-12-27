/** Protects XP: what each day earned adds up to the total, the first days are fair, and changing the core habits never takes XP by surprise. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { bestTime, createApp } = require('./harness.cjs');
const { people, random } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const progression = feature('progression');
const program = feature('program');
const { shiftDay } = dates;

test('what each day earned covers the total, on made-up people', () => {
  const pad = (n) => String(n).padStart(2, '0');
  const dayNumber = (i) => {
    const d = new Date(2026, 10, 1 + i);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  let withLosses = 0;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 20; run++) {
    const habits = [1, 2, 3, 4, 5, 6].map((i) => ({ id: 'h' + i, xp: 10, core: i < 4 }));
    const completions = {};
    const journal = {};
    const n = 50;
    const p = 0.6 + run * 0.02;
    for (let i = 0; i < n; i++) {
      completions[dayNumber(i)] = habits.filter(() => random() < p).map((h) => h.id);
      if (random() < 0.5) journal[dayNumber(i)] = { reviewed: true, mood: 4 };
    }
    const person = {
      habits,
      completions,
      journal,
      training: { sessions: {} },
      focus: {},
      social: { log: [] },
      program: {
        startDay: dayNumber(0),
        judgeFrom: dayNumber(0),
        coreIds: ['h1', 'h2', 'h3'],
        coreHistory: [{ from: dayNumber(0), ids: ['h1', 'h2', 'h3'] }],
      },
      quits: [],
      plan: {},
      reminders: {},
    };
    const result = progression.progression(person, dayNumber(n - 1));
    const sum = Object.values(result.earned).reduce((x, y) => x + y, 0);
    assert.equal(Object.keys(result.earned).length, n);
    assert.ok(sum >= result.xp, 'earned covers the total');
    assert.ok(Math.abs(sum - result.lost - result.xp) % 1 === 0);
    if (!result.lost) assert.equal(sum, result.xp);
    else withLosses += 1;
  }
  assert.ok(withLosses > 0, 'some of them lost XP');
});

const { DEFAULT_PLAN } = feature('plan');
const today = '2026-12-25';
const ago = (n) => shiftDay(today, -n);
const habits = ['a', 'b', 'c'].map((id) => ({ id, name: id, xp: 20 }));
const person = (from, history, completions, x = {}) => ({
  plan: { ...DEFAULT_PLAN, firstStart: from },
  habits: habits,
  archivedHabits: [],
  completions,
  journal: {},
  body: { weights: {}, food: {}, inbody: [] },
  training: { sessions: {}, custom: {} },
  focus: {},
  social: { log: [] },
  xpBank: 500,
  program: { startDay: from, judgeFrom: from, coreIds: history[history.length - 1].ids, coreHistory: history },
  ...x,
});
let someone;
let result;
test('the first day and the first miss', () => {
  someone = person(ago(1), [{ from: ago(1), ids: ['a', 'b'] }], {});
  result = progression.progression(someone, today);
  assert.deepEqual([result.strikes, result.lost, result.missedYesterday, result.firstDay], [0, 0, false, false]);
  assert.equal(progression.progression(person(today, [{ from: today, ids: ['a'] }], {}), today).firstDay, true);
  someone = person(ago(2), [{ from: ago(2), ids: ['a', 'b'] }], {});
  result = progression.progression(someone, today);
  assert.deepEqual([result.strikes, result.lost], [1, 50]);
});

test('core habits picked later, and adding one after finishing the day', () => {
  someone = person(
    ago(5),
    [
      { from: ago(5), ids: [] },
      { from: ago(2), ids: ['a'] },
    ],
    {},
  );
  result = progression.progression(someone, today);
  assert.equal(result.strikes, 1);
  assert.equal(program.isFirstDay(someone, ago(2)), true);
  assert.equal(program.isFirstDay(someone, ago(1)), false);
  // a perfect first day counts
  result = progression.progression(person(ago(1), [{ from: ago(1), ids: ['a', 'b'] }], { [ago(1)]: ['a', 'b'] }), today);
  assert.equal(result.streak, 1);
  // adding a core habit after finishing the day
  const done = { [ago(4)]: ['a'], [ago(3)]: ['a'], [ago(2)]: ['a'], [ago(1)]: ['a', 'b'] };
  someone = person(
    ago(4),
    [
      { from: ago(4), ids: ['a'] },
      { from: ago(2), ids: ['a', 'b'] },
    ],
    done,
  );
  result = progression.progression(someone, today);
  assert.deepEqual([result.strikes, result.streak], [0, 4]);
  someone = person(
    ago(4),
    [
      { from: ago(4), ids: ['a'] },
      { from: ago(2), ids: ['a', 'b'] },
    ],
    { ...done, [ago(1)]: ['a'] },
  );
  assert.equal(progression.progression(someone, today).strikes, 1, 'the day after it does count');
  someone = person(
    ago(4),
    [
      { from: ago(4), ids: ['a'] },
      { from: today, ids: ['a', 'b'] },
    ],
    { ...done, [today]: ['a'] },
  );
  assert.equal(progression.progression(someone, today).todayPerfect, true);
  someone.completions[today] = [];
  assert.equal(progression.progression({ ...someone }, today).todayPerfect, false);
  // changing them isn't a first day
  assert.equal(program.isFirstDay(someone, today), false);
});

test('the replay of all the XP is worked out once for each state and day', () => {
  const START = '2026-01-01';
  const dayOf = (n) => dates.shiftDay(START, n);
  const luck = random(7);
  const habits = [{ id: 'a' }, { id: 'b' }];
  const completions = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [dayOf(i), luck() < 0.8 ? ['a', 'b'] : ['a']]));
  const program = { startDay: START, judgeFrom: START, coreIds: ['a', 'b'], coreHistory: [{ from: START, ids: ['a', 'b'] }] };
  const person = {
    habits,
    completions,
    program,
    archivedHabits: [],
    journal: {},
    focus: {},
    social: { log: [] },
    badDays: {},
    vacations: [],
    xpBank: 0,
    plan: {},
    training: { sessions: {}, programs: [] },
  };
  const last = dayOf(199);
  const once = progression.progression(person, last);
  assert.deepEqual(once, progression.progression({ ...person }, last), 'a copy says the same');
  assert.deepEqual(once, progression.progression(person, last));
  assert.notDeepEqual(once, progression.progression(person, dayOf(150)), 'each day its own');
  const without = { ...person, completions: { ...completions, [last]: [] } };
  assert.ok(progression.progression(without, last).xp <= once.xp);
  once.xp = -1;
  assert.notEqual(progression.progression(person, last).xp, -1, 'nobody can spoil what is kept');
  const again = bestTime(() => {
    for (let i = 0; i < 2000; i++) progression.progression(person, last);
  });
  assert.ok(again < 400, `2000 more took ${again} ms`);
});

test('the XP of each day, read once, is what replaying up to that day says: the monthly cards go by it', () => {
  const last = '2026-12-25';
  for (const [name, person] of Object.entries(people(app, { today: last }))) {
    const { xpOn } = progression.progression(person, last);
    for (let i = 0; i < 70; i++) {
      const day = shiftDay(last, -i);
      if (day in xpOn) assert.equal(xpOn[day], progression.progression(person, day).xp, `${name}, ${day}`);
    }
  }
});
