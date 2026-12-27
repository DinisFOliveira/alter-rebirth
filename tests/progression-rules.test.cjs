/** Protects the rules of XP: the sets of rules over time, days away, near-perfect days, rough days, and what a focus block is worth. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const progression = feature('progression');
const wellbeing = feature('wellbeing');
const { shiftDay } = dates;
const today = '2026-12-23';
setNow(today);
const full = fullState(app);
const ago = (n) => shiftDay(today, -n);
const yesterday = ago(1);
const habits = full.habits;

const withEmptyDays = (empty, extra = {}) => {
  const c = {};
  for (let i = 0; i < 60; i++) if (!empty.includes(i)) c[ago(i)] = ['a', 'b', 'c'];
  return {
    ...full,
    ...extra,
    completions: c,
    journal: {},
    sleep: {},
    training: { sessions: {} },
    nutrition: { ...full.nutrition, diary: {} },
    vacations: extra.vacations || [],
    prefs: extra.prefs || {},
    program: {
      ...full.program,
      startDay: ago(60),
      judgeFrom: ago(60),
      coreIds: ['a', 'b'],
      coreHistory: [{ from: ago(60), ids: ['a', 'b'] }],
      xpRules: [],
    },
  };
};
test('new rules only count from today on: the past keeps its XP', () => {
  {
    const before = JSON.parse(JSON.stringify(full));
    delete before.program.xpRules;
    const migrated = store.migrate(before);
    assert.deepEqual(migrated.program.xpRules, [{ from: dates.dayKey(), key: progression.NEW_RULES }]);
    const byOldRules = progression.progression({ ...migrated, program: { ...migrated.program, xpRules: [] } }, yesterday);
    const byRulesNow = progression.progression(migrated, yesterday);
    assert.equal(byOldRules.xp, byRulesNow.xp, 'yesterday is what it was');
    assert.deepEqual(store.migrate(JSON.parse(JSON.stringify(migrated))).program.xpRules, migrated.program.xpRules, 'kept');
    assert.deepEqual(
      store.makeDefaultState().program.xpRules.map((e) => e.key),
      ['gentle', progression.NEW_RULES],
    );
  }
});

test('asked about days away: three or more, lately, and once', () => {
  assert.equal(wellbeing.awayGap(withEmptyDays([]), today), null);
  assert.equal(wellbeing.awayGap(withEmptyDays([1, 2]), today), null, 'two days are just two days');
  assert.deepEqual(wellbeing.awayGap(withEmptyDays([0, 1, 2, 3]), today), { from: ago(3), to: ago(1), days: 3 });
  assert.deepEqual(wellbeing.awayGap(withEmptyDays([1, 2, 3, 4, 5, 6, 7]), today), { from: ago(7), to: ago(1), days: 7 });
  assert.deepEqual(wellbeing.awayGap(withEmptyDays([2, 3, 4]), today), { from: ago(4), to: ago(2), days: 3 }, 'back since yesterday');
  assert.equal(wellbeing.awayGap(withEmptyDays([4, 5, 6]), today), null, 'too long ago to ask');
  assert.equal(wellbeing.awayGap(withEmptyDays([1, 2, 3], { prefs: { awayAnswered: ago(1) } }), today), null, 'answered');
  assert.equal(
    wellbeing.awayGap(withEmptyDays([1, 2, 3], { vacations: [{ from: ago(3), to: ago(1) }] }), today),
    null,
    'already a vacation',
  );
  {
    const person = withEmptyDays([1, 2, 3]);
    person.journal = { [ago(2)]: { mood: 3 } };
    assert.equal(wellbeing.awayGap(person, today), null, 'a review is not away');
  }
  {
    const person = withEmptyDays([1, 2, 3]);
    person.program.judgeFrom = ago(2);
    assert.equal(wellbeing.awayGap(person, today), null, 'before you started');
  }
  for (const [n, rules] of [
    [7, 'first'],
    [7, 'fair'],
    [9, 'first'],
    [9, 'fair'],
  ]) {
    const gap = [...Array(n)].map((_, i) => i + 1);
    const person = withEmptyDays(gap);
    person.program.xpRules = [{ from: ago(60), key: rules }];
    const before = progression.progression(person, ago(n + 1));
    const good = progression.progression({ ...person, vacations: [wellbeing.awayGap(person, today)] }, today);
    assert.ok(good.xp >= before.xp && good.level >= before.level);
  }
  // near miss & texts
});

test('one habit short is a near day under fair rules, and nothing is lost under gentle ones', () => {
  {
    const person = withEmptyDays([]);
    person.habits = habits;
    person.program.coreIds = ['a', 'b', 'c'];
    person.program.coreHistory = [{ from: ago(60), ids: ['a', 'b', 'c'] }];
    person.program.xpRules = [{ from: ago(60), key: 'fair' }];
    person.completions[ago(1)] = ['a', 'b'];
    let result = progression.progression({ ...person }, today);
    assert.equal(result.strikes, 0);
    assert.equal(result.missedYesterday, false);
    assert.ok(result.events.some((e) => e.type === 'near'));
    assert.ok(Math.abs(result.multiplier - 1.9) < 1e-9);
    person.completions[today] = ['a', 'b'];
    result = progression.progression({ ...person }, today);
    assert.equal(result.todayNear, true);
    person.completions[ago(1)] = ['a'];
    result = progression.progression({ ...person }, today);
    assert.equal(result.strikes, 1);
    assert.equal(result.missedYesterday, true);
    person.program.xpRules = [{ from: ago(60), key: 'gentle' }];
    result = progression.progression({ ...person }, today);
    assert.equal(result.strikes, 0);
    assert.equal(result.lost, 0);
    assert.equal(result.missCost, 0);
    assert.equal(result.missRelapses, false);
  }
});

const missing = (rules, miss, rough = []) => {
  const c = {};
  for (let i = 1; i <= 60; i++) if (!miss.includes(i)) c[ago(i)] = ['a', 'b', 'c'];
  return {
    ...full,
    habits: ['a', 'b', 'c'].map((id) => ({ ...habits[0], id, name: id })),
    completions: c,
    journal: {},
    sleep: {},
    focus: {},
    social: { log: [] },
    training: { sessions: {} },
    vacations: [],
    badDays: Object.fromEntries(rough.map((n) => [ago(n), true])),
    program: {
      ...full.program,
      startDay: ago(60),
      judgeFrom: ago(60),
      coreIds: ['a', 'b', 'c'],
      coreHistory: [{ from: ago(60), ids: ['a', 'b', 'c'] }],
      xpRules: [{ from: ago(60), key: rules }],
    },
  };
};
for (const rules of ['fair', 'work']) {
  test(`a rough day costs nothing, whatever was done (${rules} rules)`, () => {
    // a missed day costs, the same day called rough doesn't
    const missed = progression.progression(missing(rules, [1]), today);
    const rough = progression.progression(missing(rules, [1], [1]), today);
    assert.equal(missed.strikes, 1);
    assert.equal(missed.lost, 50);
    assert.equal(rough.strikes, 0);
    assert.equal(rough.lost, 0);
    assert.equal(rough.missedYesterday, false);
    assert.equal(rough.streak, 0);
    assert.ok(rough.events.some((e) => e.text === 'Rough day · nothing lost'));
    assert.ok(rough.xp > missed.xp);
    // it halves the bonus like a miss under C, and never clears the strikes you had
    assert.equal(rough.multiplier, missed.multiplier);
    {
      const result = progression.progression(missing(rules, [1, 3], [1]), today);
      assert.equal(result.strikes, 1);
      assert.equal(result.lost, 50);
    }
    // two misses then a rough one is no relapse
    {
      const result = progression.progression(missing(rules, [1, 2, 3], [1]), today);
      assert.equal(result.strikes, 2);
      assert.ok(!result.events.some((e) => e.type === 'relapse'));
      assert.ok(progression.progression(missing(rules, [1, 2, 3]), today).events.some((e) => e.type === 'relapse'));
    }
    // with its few habits done the streak pauses instead of ending
    {
      const person = missing(rules, [1], [1]);
      person.completions[ago(1)] = wellbeing.minimumIds(person);
      const result = progression.progression(person, today);
      assert.equal(result.streak, 59);
      assert.equal(result.lost, 0);
    }
  });

  test(`a rough day today (${rules} rules)`, () => {
    {
      const remindersConfig = feature('remindersConfig');
      const person = missing(rules, []);
      person.badDays = { [today]: true };
      const result = progression.progression(person, today);
      assert.equal(result.missCost, 0);
      assert.equal(result.missRelapses, false);
      const text = remindersConfig.reminderBody(
        remindersConfig.REMINDERS.find((r) => r.key === 'core'),
        person,
        today,
        today,
      );
      assert.ok(!/strike|perfect/.test(text), text); // its few habits never make a perfect day
    }
  });
}

test('the days before these rules are judged as they were', () => {
  for (const k of ['first', 'firm']) {
    assert.equal(progression.progression(missing(k, [1], [1]), today).strikes, 1, k);
  }
  for (const k of ['fair', 'work']) assert.equal(progression.ruleSetOn(missing(k, [], [1]), ago(1)), progression.RULE_SETS[k]);
  assert.equal(progression.NEW_RULES, 'work');
});

test('what a focus block is worth, by the rules and by its length', () => {
  const life = feature('life');
  const timeAt = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
  const byRules = (key, x = {}) => ({
    ...full,
    focus: {},
    focusTime: {},
    program: { ...full.program, xpRules: [{ from: '2026-01-01', key }] },
    ...x,
  });
  const blocks = (s, ...mins) => {
    let time = timeAt(8);
    const gained = [];
    for (const m of mins) {
      const block = { mode: 'focus', startedAt: time, endsAt: time + m * 60000 };
      gained.push(progression.blockXp(s, block));
      s = { ...s, ...life.withBlock(s, block) };
      time += m * 60000;
    }
    return [gained, progression.focusXp(s, today), s.focus[today], s.focusTime[today]];
  };
  assert.deepEqual(blocks(byRules('first'), 15, 25, 120), [[5, 5, 5], 15, 3, 160]);
  for (const k of ['firm', 'fair', 'gentle']) {
    assert.deepEqual(blocks(byRules(k), 15, 25, 120), [[3, 5, 24], 32, 3, 160]);
    assert.deepEqual(blocks(byRules(k), 120, 120, 120), [[24, 24, 2], 50, 3, 360]);
    assert.equal(blocks(byRules(k), 120, 120, 120, 60)[0][3], 0);
  }
  // blocks from before the minutes were kept
  const before = byRules('fair', { focus: { [today]: 2 } });
  delete before.focusTime;
  assert.equal(progression.focusXp(before, today), 10);
  assert.deepEqual(blocks(before, 50), [[10], 20, 3, 100]);
  // past midnight it counts on the day it ends
  const block = { startedAt: timeAt(23, 50), endsAt: timeAt(23, 50) + 25 * 60000 };
  assert.deepEqual(Object.keys(life.withBlock(byRules('fair'), block).focus), ['2026-12-24']);
  const without = progression.progression(byRules('fair'), today).xp;
  const with120 = progression.progression(
    { ...byRules('fair'), ...life.withBlock(byRules('fair'), { startedAt: timeAt(8), endsAt: timeAt(10) }) },
    today,
  ).xp;
  assert.equal(with120 - without, 24);
});

test('a missed day halves the bonus you built up, and by the first rules it takes all of it', () => {
  const after = (rules) => progression.progression(missing(rules, [1]), today).multiplier;
  const before = (rules) => progression.progression(missing(rules, []), ago(1)).multiplier;
  for (const rules of ['firm', 'fair', 'work']) assert.ok(Math.abs(after(rules) - 1 - (before(rules) - 1) / 2) < 0.051, rules);
  assert.ok(before('first') > 1);
  assert.ok(after('first') < 1.1);
});
