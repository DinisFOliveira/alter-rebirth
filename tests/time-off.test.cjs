/** Protects time off: holidays, being ill and exams ask for less, end by themselves, and never change a day gone by. */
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
const program = feature('program');
const plan = feature('plan');
const remindersConfig = feature('remindersConfig');
const full = fullState(app, today);

const HABITS = [
  ['w', 'Weigh in'],
  ['f', 'Log food'],
  ['p', 'Protein'],
  ['c', 'Creatine'],
  ['r', 'Read'],
].map(([id, name]) => ({ id, name, emoji: 'x', stat: 'body', xp: 10 }));
const CORE = ['w', 'f', 'p', 'c'];
const person = (done, x = {}, n = 60) => {
  const completions = {};
  for (let i = 0; i <= n; i++) {
    const l = done(i);
    if (l) completions[daysAgo(i)] = l;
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
      xpRules: [{ from: daysAgo(n), key: 'fair' }],
    },
    ...x,
  };
};
const replay = (s) => progression.progression({ ...s }, today);
test('vacations saved before count the same, and nothing reaches back', () => {
  /** The rule for vacations saved before there was an end and a reason. */
  const wasOff = (s, day) => (s.vacations || []).some((v) => day >= v.from && (!v.to || day <= v.to));
  for (let seed = 1; seed <= 60; seed++) {
    let x = seed * 7919;
    const r = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const vacations = [
      { from: daysAgo(40), to: daysAgo(35) },
      { from: daysAgo(20), to: daysAgo(20) },
      ...(seed % 2 ? [{ from: daysAgo(6), to: null }] : []),
    ];
    const someone = person((i) => i && CORE.concat('r').filter(() => r() < 0.7), { vacations });
    someone.badDays = seed % 3 ? { [daysAgo(12)]: true } : {};
    for (let i = 0; i <= 60; i++) assert.equal(wellbeing.isVacation(someone, daysAgo(i)), wasOff(someone, daysAgo(i)));
    const before = replay(someone);
    const migrated = store.migrate(copy(someone));
    assert.equal(replay(migrated).xp, before.xp, 'migrating changes nothing');
    assert.deepEqual(migrated.vacations, vacations);
    for (let i = 0; i <= 60; i++) assert.deepEqual(program.coreFor(someone, daysAgo(i)), CORE);
    // picking an end or another reason today leaves every day gone by as it was
    for (const why of ['holiday', 'ill', 'exams']) {
      const off = wellbeing.withTimeOff(someone, { from: daysAgo(6), to: daysAgo(-5), why }, today);
      const after = replay({ ...someone, vacations: off });
      const earned = before.earned;
      const f = after.earned;
      for (let i = 1; i <= 60; i++) assert.equal(f[daysAgo(i)] ?? 0, earned[daysAgo(i)] ?? 0, why + ' day ' + i);
      assert.equal(after.lost, before.lost);
      assert.equal(after.strikes, before.strikes);
      for (let i = 1; i <= 60; i++)
        assert.equal(wellbeing.isVacation({ ...someone, vacations: off }, daysAgo(i)), wellbeing.isVacation(someone, daysAgo(i)));
    }
    const ended = wellbeing.withoutTimeOff(someone, today);
    assert.ok(ended.every((v) => v.to && v.to < today));
    const after = replay({ ...someone, vacations: ended });
    assert.equal(after.lost, before.lost);
    for (let i = 1; i <= 60; i++) assert.equal(after.earned[daysAgo(i)], before.earned[daysAgo(i)]);
  }
});

test('it ends by itself, both days in it', () => {
  {
    const someone = person(() => CORE, { vacations: [{ from: daysAgo(3), to: daysAgo(1), why: 'holiday' }] });
    assert.ok(wellbeing.isVacation(someone, daysAgo(1)));
    assert.ok(!wellbeing.isVacation(someone, today));
    assert.equal(wellbeing.timeOffNow(someone, today), null);
    assert.equal(
      wellbeing.timeOffNow({ ...someone, vacations: [{ from: daysAgo(9), to: null }] }, today).why,
      'holiday',
      'an old one still open',
    );
    assert.deepEqual(
      wellbeing.withoutTimeOff({ ...someone, vacations: [{ from: today, to: daysAgo(-3), why: 'ill' }] }, today),
      [],
      'started today: gone',
    );
  }
  {
    const someone = person(() => CORE);
    let off = wellbeing.withTimeOff(someone, { from: daysAgo(9), to: daysAgo(-2), why: 'ill' }, today);
    assert.equal(off[0].from, today, 'never from the past');
    assert.equal(wellbeing.withTimeOff(someone, { from: today, to: daysAgo(3), why: 'ill' }, today)[0].to, today);
    assert.equal(wellbeing.withTimeOff(someone, { from: today, to: daysAgo(-900), why: 'ill' }, today)[0].to, daysAgo(-59));
    assert.ok(wellbeing.withTimeOff(someone, { from: today, to: null, why: 'holiday' }, today)[0].to, 'always an end');
    // moving the end of one that is going on keeps it one; a planned one is replaced
    const goingOn = { ...someone, vacations: [{ from: daysAgo(4), to: daysAgo(-3), why: 'ill' }] };
    assert.deepEqual(wellbeing.withTimeOff(goingOn, { from: daysAgo(4), to: daysAgo(-6), why: 'ill' }, today), [
      { from: daysAgo(4), to: daysAgo(-6), why: 'ill' },
    ]);
    assert.equal(
      wellbeing.withTimeOff(
        { ...someone, vacations: [{ from: daysAgo(-5), to: daysAgo(-9), why: 'holiday' }] },
        { from: daysAgo(-6), to: daysAgo(-9), why: 'holiday' },
        today,
      ).length,
      1,
    );
    const planned = {
      ...someone,
      vacations: wellbeing.withTimeOff(someone, { from: daysAgo(-5), to: daysAgo(-9), why: 'holiday' }, today),
    };
    assert.ok(!wellbeing.isVacation(planned, today));
    assert.equal(wellbeing.timeOffNow(planned, today).from, daysAgo(-5));
  }
});

test('holiday and ill ask for nothing, exams for a few habits', () => {
  for (const why of ['holiday', 'ill']) {
    const off = [{ from: daysAgo(5), to: daysAgo(2) }];
    const someone = person((i) => (i >= 2 && i <= 5 ? [] : CORE), { vacations: off });
    assert.equal(replay({ ...someone, vacations: [{ ...off[0], why }] }).xp, replay(someone).xp, why);
  }
  {
    const someone = person(() => CORE);
    const asked = wellbeing.examIds(someone, today);
    assert.deepEqual(asked, ['w', 'f']);
    const exams = { from: daysAgo(5), to: daysAgo(-9), why: 'exams', ids: asked };
    const inExams = person((i) => (i <= 5 ? ['w', 'f'] : CORE), { vacations: [exams] });
    const before = replay(inExams);
    assert.equal(before.strikes, 0);
    assert.equal(before.streak, 61, 'they keep the streak');
    assert.equal(before.todayPerfect, true);
    assert.equal(before.todayVacation, false);
    assert.equal(
      replay({ ...inExams, vacations: [] }).strikes > 0 || replay({ ...inExams, vacations: [] }).lost > 0,
      true,
      'without exams they were misses',
    );
    // less done is less XP
    assert.ok(before.earned[daysAgo(3)] < replay(person(() => CORE)).earned[daysAgo(3)]);
    // one of the two left out is a miss, all of the core is always enough
    assert.ok(replay(person((i) => (i === 1 ? ['w', 'p', 'c'] : i <= 5 ? ['w', 'f'] : CORE), { vacations: [exams] })).missedYesterday);
    assert.deepEqual(program.coreFor(inExams, daysAgo(3)), ['w', 'f']);
    assert.deepEqual(program.coreFor(inExams, daysAgo(6)), CORE);
    assert.deepEqual(program.programStatus(inExams, today).dayIds, ['w', 'f']);
    assert.deepEqual(program.programStatus(inExams, today).coreIds, CORE, 'your core is still your core');
    // no minimum habit in the core: the one you do most; Study counts when it is core
    const withCore = (ids, done) => {
      const x = person(done);
      x.program = { ...x.program, coreIds: ids, coreHistory: [{ from: daysAgo(60), ids }] };
      return x;
    };
    assert.deepEqual(
      wellbeing.examIds(
        withCore(['p', 'c', 'r'], (i) => (i % 2 ? ['r', 'p'] : ['r'])),
        today,
      ),
      ['r'],
    );
    const study = { ...HABITS[4], name: 'Study' };
    const studies = withCore(['f', 'p', 'r'], () => ['f']);
    studies.habits = [...HABITS.slice(0, 4), study];
    assert.deepEqual(wellbeing.examIds(studies, today), ['f', 'r']);
    assert.deepEqual(
      wellbeing.examIds(
        withCore([], () => null),
        today,
      ),
      [],
    );
    assert.equal(program.hasCore({ ...withCore([], () => null), vacations: [exams] }, today), false, 'nothing picked, nothing judged');
    // a habit leaving the core in the middle: gone from then on, never before; none left: the first one
    const coreChanged = {
      ...inExams,
      habits: HABITS.filter((h) => h.id !== 'f'),
      archivedHabits: [HABITS[1]],
      program: {
        ...inExams.program,
        coreIds: ['w', 'p', 'c'],
        coreHistory: [...inExams.program.coreHistory, { from: daysAgo(2), ids: ['w', 'p', 'c'] }],
      },
    };
    assert.deepEqual(program.coreFor(coreChanged, daysAgo(3)), ['w', 'f']);
    assert.deepEqual(program.coreFor(coreChanged, daysAgo(2)), ['w']);
    assert.deepEqual(program.coreFor(coreChanged, today), ['w']);
    assert.deepEqual(
      program.coreFor(
        { ...inExams, program: { ...inExams.program, coreIds: ['p', 'c'], coreHistory: [{ from: daysAgo(60), ids: ['p', 'c'] }] } },
        daysAgo(1),
      ),
      ['p'],
    );
    // a break inside exams, said afterwards, isn't judged
    const withBreak = person((i) => (i <= 5 && i >= 1 ? [] : CORE), { vacations: [exams, { from: daysAgo(5), to: daysAgo(1) }] });
    assert.equal(replay(withBreak).strikes, 0);
    assert.equal(wellbeing.examsOn(withBreak, daysAgo(3)), null);
    // what the exams asked stays, whatever is added later
    assert.equal(replay({ ...inExams, habits: [...HABITS, { ...HABITS[0], id: 'n', name: 'Study' }] }).xp, before.xp);
    assert.ok(remindersConfig.shouldRemind('core', { ...inExams, completions: {} }, today, today));
    assert.ok(
      !remindersConfig.shouldRemind('core', { ...inExams, completions: { ...inExams.completions, [today]: ['w', 'f'] } }, today, today),
    );
  }
});

test('after 3 or more days off Monday leaves the calories alone', () => {
  {
    const monday = (() => {
      let d = today;
      while (dates.parseDay(d).getDay() !== 1) d = dates.shiftDay(d, -1);
      return d;
    })();
    const before2 = (n) => dates.shiftDay(monday, -n);
    const weights = {};
    const food = {};
    for (let i = 0; i < 70; i++) {
      weights[before2(i)] = 80;
      food[before2(i)] = { kcal: i <= 14 ? 3600 : 3100, protein: 160 };
    }
    const someone = {
      ...person(() => CORE),
      plan: { ...plan.DEFAULT_PLAN, firstStart: before2(14), startWeight: 80, maintenance: 2600 },
      body: { weights, food, inbody: [] },
    };
    const kcal = (v) => plan.dayTargets({ ...someone, vacations: v }, monday);
    const base = kcal([]);
    const last = base.changes.at(-1);
    assert.equal(last?.day, monday, 'a flat scale moves it');
    const before = base.kcal - last.step;
    for (const why of ['holiday', 'ill']) {
      assert.equal(kcal([{ from: before2(3), to: before2(1), why }]).kcal, before);
      assert.equal(kcal([{ from: before2(2), to: before2(1), why }]).kcal, base.kcal, 'two days are not enough');
      assert.equal(kcal([{ from: before2(9), to: before2(5), why }]).kcal, before, '5, 6 and 7 days before');
      assert.equal(kcal([{ from: monday, to: before2(-9), why }]).kcal, base.kcal, 'from Monday on is next week');
    }
    assert.equal(kcal([{ from: before2(6), to: before2(1), why: 'exams' }]).kcal, base.kcal);
    assert.equal(kcal([{ from: before2(6), to: before2(1) }]).kcal, base.kcal, 'what was saved before keeps the calories it had');
  }
});

test('in exams the habits not asked for wait, the others do not', () => {
  {
    const habitStats = feature('habitStats');
    const exams = [{ from: daysAgo(5), to: daysAgo(0), why: 'exams', ids: ['w', 'f'] }];
    const someone = person((i) => (i <= 5 ? [] : CORE), { vacations: exams });
    const withoutExams = { ...someone, vacations: [] };
    const statsOf = (st, id) =>
      habitStats.habitStats(
        st,
        st.habits.find((h) => h.id === id),
        today,
      );
    assert.equal(store.habitStreak(someone, 'p', dates.parseDay(today)), 55);
    assert.equal(store.habitStreak(someone, 'w', dates.parseDay(today)), 0);
    assert.equal(store.habitStreak(withoutExams, 'p', dates.parseDay(today)), 0);
    assert.ok(statsOf(someone, 'p').series.at(-1).value > statsOf(withoutExams, 'p').series.at(-1).value);
    assert.equal(statsOf(someone, 'w').series.at(-1).value, statsOf(withoutExams, 'w').series.at(-1).value);
    assert.ok(
      habitStats
        .heatMap(someone, HABITS[2], today)
        .flat()
        .some((c) => c.kind === 'off'),
    );
    assert.ok(
      !habitStats
        .heatMap(someone, HABITS[0], today)
        .flat()
        .some((c) => c.kind === 'off'),
    );
  }
});

test('days away look like days away in the calendar', () => {
  const { dayStatus } = feature('PerfectDays');
  const demo = feature('demo').demoState(store.migrate, 'x', setNow(today, '18:00'), 7);
  const { from, to } = demo.vacations[0];
  const seen = [];
  for (let day = from; day <= to; day = shiftDay(day, 1)) seen.push(dayStatus(demo, day, today));
  assert.ok(seen.includes('away'));
  assert.deepEqual(
    seen.filter((status) => !['away', 'perfect'].includes(status)),
    [],
  );
});
