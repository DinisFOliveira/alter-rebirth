/** Protects the way back after a relapse: one habit, then two, then all; and saying afterwards that yesterday was a rough day. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const { shiftDay } = dates;
const today = '2026-12-24';
setNow(today, '09:00');
const daysAgo = (n) => shiftDay(today, -n);
const copy = (value) => JSON.parse(JSON.stringify(value));
const wellbeing = feature('wellbeing');
const progression = feature('progression');
const full = fullState(app, today);

const CORE = ['a', 'b', 'c', 'd'];
const HABITS = [...CORE, 'x'].map((id) => ({ id, name: id, emoji: 'x', stat: 'body', xp: 10 }));
// done: { daysAgo: how many core habits }, all of them on the others
const person = (done, { soft = true, key = 'fair', n = 60, ...x } = {}) => {
  const completions = {};
  for (let i = 0; i <= n; i++) {
    const l = CORE.slice(0, done[i] ?? (i ? 4 : 0));
    if (l.length) completions[daysAgo(i)] = l;
  }
  return {
    ...copy(full),
    habits: HABITS,
    archivedHabits: [],
    completions,
    journal: {},
    sleep: {},
    focus: {},
    focusTime: {},
    social: { log: [] },
    training: { ...full.training, sessions: {} },
    vacations: [],
    badDays: {},
    program: {
      ...full.program,
      startDay: daysAgo(n),
      judgeFrom: daysAgo(n),
      coreIds: CORE,
      coreHistory: [{ from: daysAgo(n), ids: CORE }],
      xpRules: [{ from: daysAgo(n), key, ...(soft ? { soft: true } : {}) }],
    },
    ...x,
  };
};
const replay = (done, o) => progression.progression(person(done, o), today);
const HARD = { soft: false };
test('a relapse yesterday: one is enough, then two, then all', () => {
  {
    let now2 = replay({ 3: 0, 2: 0, 1: 0 });
    assert.deepEqual(now2.restart, { need: 1, done: 0 });
    assert.equal(now2.todayNear, false);
    assert.ok(now2.comebackWaiting);
    now2 = replay({ 3: 0, 2: 0, 1: 0, 0: 1 });
    assert.deepEqual(now2.restart, { need: 1, done: 1 });
    assert.equal(now2.todayNear, true);
    assert.equal(now2.todayPerfect, false);
    assert.equal(now2.multiplier, replay({ 3: 0, 2: 0, 1: 0 }).multiplier, 'no bonus');
    const anyOne = person({ 3: 0, 2: 0, 1: 0 });
    anyOne.completions[today] = ['d'];
    assert.equal(progression.progression(anyOne, today).todayNear, true);
    const notCore = person({ 3: 0, 2: 0, 1: 0 });
    notCore.completions[today] = ['x'];
    assert.equal(progression.progression(notCore, today).todayNear, false, 'a core one');
    now2 = replay({ 4: 0, 3: 0, 2: 0, 1: 1 });
    assert.deepEqual(now2.restart, { need: 2, done: 0 });
    assert.equal(now2.missedYesterday, false);
    assert.equal(now2.strikes, 0);
    assert.equal(now2.lost, progression.progression(person({ 4: 0, 3: 0, 2: 0, 1: 1 }), daysAgo(1)).lost, 'nothing taken');
    now2 = replay({ 5: 0, 4: 0, 3: 0, 2: 1, 1: 2 });
    assert.equal(now2.restart, null, 'then all count again');
    assert.equal(now2.strikes, 0);
    now2 = replay({ 6: 0, 5: 0, 4: 0, 3: 1, 2: 2, 1: 2 });
    assert.equal(now2.strikes, 1, 'the third day asks for all');
    assert.equal(now2.missedYesterday, true);
  }
});

test('a day of it not kept, days off in the middle, and small cores', () => {
  {
    let now2 = replay({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
    assert.deepEqual(now2.restart, { need: 1, done: 0 });
    assert.equal(now2.strikes, 2);
    now2 = replay({ 5: 0, 4: 0, 3: 0, 2: 1, 1: 1 });
    assert.deepEqual(now2.restart, { need: 2, done: 0 });
    assert.equal(now2.strikes, 1);
  }
  // all of them on the first day is a perfect day like any other
  {
    const now2 = replay({ 5: 0, 4: 0, 3: 0, 2: 4, 1: 2 });
    assert.equal(now2.restart, null);
    assert.ok(!now2.comebackWaiting);
    assert.equal(now2.strikes, 0);
  }
  // off, rough or on holiday in the middle: it waits
  {
    const someone = person({ 7: 0, 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, { vacations: [{ from: daysAgo(4), to: daysAgo(1), why: 'ill' }] });
    assert.deepEqual(progression.progression(someone, today).restart, { need: 1, done: 0 });
    assert.equal(
      progression.progression({ ...someone, vacations: [{ from: daysAgo(4), to: daysAgo(-1), why: 'ill' }] }, today).restart,
      null,
    );
    assert.equal(progression.progression({ ...person({ 3: 0, 2: 0, 1: 0 }), badDays: { [today]: true } }, today).restart, null);
  }
  // a core of one has nothing softer; of two, only the first day
  {
    const coreOfOne = person({ 3: 0, 2: 0, 1: 0 });
    coreOfOne.program = { ...coreOfOne.program, coreIds: ['a'], coreHistory: [{ from: daysAgo(60), ids: ['a'] }] };
    assert.equal(progression.progression(coreOfOne, today).restart, null);
    coreOfOne.completions[today] = ['a'];
    assert.equal(progression.progression({ ...coreOfOne }, today).todayPerfect, true);
    const coreOfTwo = person({ 4: 0, 3: 0, 2: 0, 1: 1 });
    coreOfTwo.program = { ...coreOfTwo.program, coreIds: ['a', 'b'], coreHistory: [{ from: daysAgo(60), ids: ['a', 'b'] }] };
    assert.equal(progression.progression(coreOfTwo, today).restart, null);
  }
});

test('only with the rules that forgive', () => {
  for (const key of ['first', 'firm', 'gentle']) assert.equal(replay({ 3: 0, 2: 0, 1: 0 }, { key }).restart, null, key);
  assert.equal(replay({ 3: 0, 2: 0, 1: 0 }, HARD).restart, null);
});

test('any history: never more than two soft days for each relapse', () => {
  let helped = 0;
  for (let seed = 1; seed <= 200; seed++) {
    let x = seed * 104729;
    const offer = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const done = {};
    const luck = offer();
    for (let i = 0; i <= 60; i++) done[i] = offer() < luck ? 4 : Math.floor(offer() * 4);
    const soft = person(done);
    const hard = person(done, HARD);
    const now2 = progression.progression(soft, today);
    const withoutIt = progression.progression(hard, today);
    assert.ok(now2.xp >= 0 && !Number.isNaN(now2.xp));
    if (now2.xp > withoutIt.xp) helped++;
    const kindsOf = (st) => {
      const out = {};
      for (let i = 60; i >= 0; i--) {
        const e = progression
          .progression(st, daysAgo(i - 1))
          .events.filter((y) => y.day === daysAgo(i) && ['miss', 'relapse', 'near'].includes(y.type));
        out[i] = {
          miss: e.some((y) => y.type === 'miss'),
          relapse: e.some((y) => y.type === 'relapse'),
          soft: e.some((y) => /way back/.test(y.text)),
        };
      }
      return out;
    };
    if (seed <= 60) {
      const k = kindsOf(soft);
      let left = 0;
      for (let i = 60; i >= 1; i--) {
        if (k[i].soft) {
          assert.ok(left > 0, 'soft without a relapse');
          left--;
        }
        if (k[i].relapse) left = 2;
        if (i <= 54) {
          const week = [0, 1, 2, 3, 4, 5, 6].map((j) => k[i + j]);
          if (week.filter((y) => y.miss).length >= 5)
            assert.ok(
              week.some((y) => y.relapse),
              'five misses, no relapse',
            );
        }
      }
    }
  }
  assert.ok(helped > 20);
});

test('falling on purpose pays nothing', () => {
  {
    const keptGoing = replay({ 0: 4 }).xp;
    for (const d of [
      { 6: 0, 5: 0, 4: 0, 3: 1, 2: 2, 1: 4, 0: 4 },
      { 8: 0, 7: 0, 6: 0, 5: 4, 4: 4, 3: 4, 2: 4, 1: 4, 0: 4 },
    ])
      assert.ok(replay(d).xp < keptGoing - 400);
    const always = {};
    for (let i = 0; i <= 60; i++) always[i] = [2, 1, 0, 0, 0][i % 5];
    const near = {};
    for (let i = 0; i <= 60; i++) near[i] = 3;
    assert.ok(replay(always).xp < replay(near).xp / 4, 'the loop pays nothing');
  }
});

test('yesterday was a rough day: said afterwards, once a week', () => {
  {
    const someone = person({ 1: 1 });
    const before = progression.progression(someone, today);
    assert.equal(before.missedYesterday, true);
    const offer = progression.roughYesterday(someone, today);
    assert.equal(offer.day, daysAgo(1));
    assert.equal(offer.back, 50);
    const badDays = wellbeing.withBadDay(someone, offer.day, true);
    assert.deepEqual(badDays[daysAgo(1)], { ids: ['a'] });
    const now2 = progression.progression({ ...someone, badDays }, today);
    assert.equal(now2.strikes, 0);
    assert.equal(now2.lost, 0);
    assert.equal(now2.xp, before.xp + 50);
    assert.equal(now2.level, offer.level);
    assert.equal(progression.roughYesterday({ ...someone, badDays }, today), null, 'said already');
    assert.equal(progression.roughYesterday(person({}), today), null, 'nothing to forgive');
    assert.equal(progression.roughYesterday(person({ 1: 3 }), today), null);
    for (const n of [2, 6])
      assert.equal(
        progression.roughYesterday({ ...someone, badDays: { [daysAgo(n)]: true } }, today)?.day,
        n < 7 ? undefined : daysAgo(1),
        'one a week',
      );
    assert.ok(progression.roughYesterday({ ...someone, badDays: { [daysAgo(8)]: true } }, today));
    assert.equal(progression.roughYesterday({ ...someone, badDays: { [today]: { ids: ['a'] } } }, today), null, 'today is one');
    assert.equal(wellbeing.badDayAvailable({ ...someone, badDays }, today).inDays, 6);
    assert.equal(wellbeing.badDayAvailable({ ...someone, badDays }, today).ok, false);
    assert.deepEqual(wellbeing.withBadDay({ ...someone, badDays }, today, true), badDays, 'a second one in the week does nothing');
    assert.deepEqual(wellbeing.withBadDay({ ...someone, badDays }, daysAgo(1), false), {});
    assert.equal(progression.roughYesterday(person({ 1: 0 }, { key: 'firm' }), today), null, 'rules without rough days');
    // the third strike taken back brings the relapse's XP too
    const thirdStrike = person({ 3: 0, 2: 0, 1: 0 });
    const offered = progression.roughYesterday(thirdStrike, today);
    assert.ok(offered.back > 150, offered.back);
  }
});

test('the minimum of a rough day stays with it', () => {
  {
    const weighIn = { id: 'w', name: 'Weigh in', emoji: 'x', stat: 'body', xp: 10 };
    const someone = person({ 3: 0 });
    someone.completions[daysAgo(3)] = ['a'];
    const savedBefore = { ...someone, badDays: { [daysAgo(3)]: true } };
    const savedNow = { ...someone, badDays: wellbeing.withBadDay(someone, daysAgo(3), true) };
    assert.equal(progression.progression(savedBefore, today).streak, 59);
    assert.equal(progression.progression(savedNow, today).streak, 59);
    for (const state of [savedBefore, savedNow]) {
      const addedLater = { ...state, habits: [...HABITS, weighIn], completions: { ...state.completions, [daysAgo(1)]: [...CORE, 'w'] } };
      assert.equal(progression.progression(addedLater, today).streak, 59, 'a habit added later asks nothing of it');
    }
    const hadIt = {
      ...savedBefore,
      habits: [...HABITS, weighIn],
      completions: { ...savedBefore.completions, [daysAgo(9)]: [...CORE, 'w'] },
    };
    assert.ok(progression.progression(hadIt, today).streak < 59, 'one you had does');
    assert.deepEqual(wellbeing.minimumIds({ ...someone, habits: [...HABITS, weighIn] }, today), ['w']);
    assert.deepEqual(
      wellbeing.minimumIds({ ...someone, habits: [...HABITS, weighIn], badDays: { [today]: { ids: ['a'] } } }, today),
      ['a'],
      'today keeps what it said',
    );
    assert.deepEqual(wellbeing.minimumIds({ ...someone, badDays: { [today]: { ids: ['gone', 'a'] } } }), ['a']);
  }
});

test('someone new has the soft way back', () => {
  assert.equal(store.makeDefaultState().program.xpRules[0].soft, true);
});
