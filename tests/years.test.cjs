/** Years of data: quick, and the same numbers as the slow way. And a phone that changes time zone in the middle of a day. */
process.env.TZ = 'Europe/Lisbon';
const { test } = require('node:test');
const assert = require('node:assert');
const { RealDate, createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { shiftDay } = app.dates;
const { goalOn } = app.feature('nutrition');
const { weekWeight } = app.feature('plan');
const { weekStart } = app.feature('training');
const { progression } = app.feature('progression');
const { isPerfectDay } = app.feature('program');

/** The goal on a day by going through every Monday since it was set, one by one. */
function walked(state, day) {
  const goal = state.nutrition.goal;
  const way = Math.sign(goal.weekly);
  let { weightKg } = goal;
  let reached = false;
  for (let monday = weekStart(shiftDay(goal.set, 13)); monday <= day; monday = shiftDay(monday, 7)) {
    const kg = weekWeight(state.body, monday);
    if (kg == null) continue;
    weightKg = Math.round(kg * 10) / 10;
    const past = way * (weightKg - goal.goalKg);
    reached = past >= 0 || (reached && past > -1);
  }
  return { weightKg, reached };
}

test('a goal of years ago says the same on any day, whichever is asked first', () => {
  setNow('2028-02-29');
  for (let seed = 1; seed <= 12; seed += 1) {
    const set = shiftDay('2024-06-01', seed);
    const weights = {};
    // Up and down around the weight wanted, with days and whole weeks without the scale.
    for (let i = 0; i < 1400; i += 1) if ((i * seed) % 5 && i % 90 > 12) weights[shiftDay(set, i)] = 74 + Math.sin(i / (40 + seed)) * 4 + ((i * 7 * seed) % 11) / 10;
    const goal = { mode: 'custom', aim: 'lose', weekly: -0.5, weightKg: 79, goalKg: 73, set, tdee: 2600 };
    const state = { ...app.store.makeDefaultState(), body: { weights, food: {}, inbody: [] }, nutrition: { goal, diary: {} } };
    for (let k = 0; k < 200; k += 1) {
      const day = shiftDay(set, ((k * 131 + seed) % 1420) - 10);
      const { weightKg, reached } = goalOn(state, day);
      assert.deepStrictEqual({ weightKg, reached }, walked(state, day), `seed ${seed}, ${day}`);
    }
    // One more weigh-in, or another goal, is worked out again.
    const heavier = { ...state, body: { ...state.body, weights: Object.fromEntries(Object.entries(weights).map(([d, kg]) => [d, kg + 3])) } };
    const other = { ...state, nutrition: { goal: { ...goal, goalKg: 77 } } };
    for (const s of [heavier, other]) assert.deepStrictEqual(goalOn(s, '2028-02-29').weightKg, walked(s, '2028-02-29').weightKg);
    assert.strictEqual(goalOn(other, '2028-02-29').reached, walked(other, '2028-02-29').reached);
  }
});

test('the streak goes through a leap day, the ends of years and three digits', () => {
  setNow('2029-01-02');
  const first = '2026-01-01';
  const completions = {};
  for (let d = first; d <= '2029-01-02'; d = shiftDay(d, 1)) completions[d] = ['a'];
  const program = { startDay: first, judgeFrom: first, planCore: true, coreIds: ['a'], coreHistory: [{ from: first, ids: ['a'] }], xpRules: [{ from: first, key: 'work', soft: true }] };
  const state = { ...app.store.makeDefaultState(), habits: [{ id: 'a', name: 'Read', emoji: '📚', stat: 'mind', xp: 10 }], completions, program, social: { log: [] } };
  const prog = progression(state);
  assert.strictEqual(prog.streak, Object.keys(completions).length);
  assert.strictEqual(prog.strikes, 0);
  assert.ok(prog.max && prog.level === 10);
  assert.ok('2028-02-29' in prog.earned && isPerfectDay(state, '2028-02-29'));
});

// ---------- Travel ----------
/** The app goes on in another place at this moment. */
const at = (zone, utc) => {
  process.env.TZ = zone;
  new RealDate().getHours();
  setNow(RealDate.parse(utc));
};
const [LISBON, NEW_YORK, TOKYO] = ['Europe/Lisbon', 'America/New_York', 'Asia/Tokyo'];
/** Someone with two core habits done from the 2nd to the 9th of November. */
function traveller() {
  at(LISBON, '2026-11-02T10:00:00Z');
  const first = app.dates.dayKey();
  let state = app.act(app.store.makeDefaultState(), 'addHabits', [{ name: 'Read', emoji: '📚', stat: 'mind' }, { name: 'Stretch', emoji: '🤸', stat: 'body' }]);
  const ids = state.habits.map((h) => h.id);
  state = { ...state, program: { ...state.program, coreIds: ids, startDay: first, judgeFrom: first, coreHistory: [{ from: first, ids }] } };
  const me = {
    tick: (day = app.dates.dayKey()) => {
      for (const id of ids) state = app.act(state, 'toggleHabit', id, day);
    },
    get now() {
      const { streak, strikes } = progression(state);
      return { day: app.dates.dayKey(), streak, strikes };
    },
  };
  for (let i = 2; i <= 9; i += 1) {
    at(LISBON, `2026-11-0${i}T12:00:00Z`);
    me.tick();
  }
  return me;
}

test('flying west, and to Tokyo and back in a day, loses no day and counts none twice', (t) => {
  t.after(() => at(LISBON, '2026-12-25T10:00:00Z'));
  const west = traveller();
  at(LISBON, '2026-11-10T08:00:00Z');
  west.tick();
  at(NEW_YORK, '2026-11-11T02:00:00Z'); // the 11th in Lisbon, still the 10th here
  assert.deepStrictEqual(west.now, { day: '2026-11-10', streak: 9, strikes: 0 });
  at(NEW_YORK, '2026-11-11T15:00:00Z');
  west.tick();
  assert.deepStrictEqual(west.now, { day: '2026-11-11', streak: 10, strikes: 0 });

  const back = traveller();
  at(LISBON, '2026-11-10T08:00:00Z');
  back.tick();
  at(TOKYO, '2026-11-10T16:00:00Z'); // already the 11th
  back.tick();
  at(LISBON, '2026-11-10T20:00:00Z'); // the 10th again, with the 11th done ahead
  assert.deepStrictEqual(back.now, { day: '2026-11-10', streak: 9, strikes: 0 });
  at(LISBON, '2026-11-11T12:00:00Z');
  assert.deepStrictEqual(back.now, { day: '2026-11-11', streak: 10, strikes: 0 });
});

test('flying east ends the day early, and ticking yesterday gives the streak back', (t) => {
  t.after(() => at(LISBON, '2026-12-25T10:00:00Z'));
  const east = traveller();
  at(TOKYO, '2026-11-10T16:00:00Z'); // the 11th, and the 10th wasn't ticked in time
  east.tick('2026-11-10');
  assert.deepStrictEqual(east.now, { day: '2026-11-11', streak: 9, strikes: 0 });
});
