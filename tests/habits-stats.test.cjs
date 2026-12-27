/** Protects the numbers of a habit: strength, streaks, milestones, the half year, times of day and what goes with fuller days. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { bestTime, createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const habitStats = feature('habitStats');
const tickTimes = feature('tickTimes');
const today = '2026-12-23';
setNow(today);
const full = fullState(app);

const ago = (n) => dates.shiftDay(today, -n);
const near = (x, y, e, m) => assert.ok(Math.abs(x - y) <= e, (m || '') + ' ' + x + ' vs ' + y);
const base = store.migrate({ ...full, badDays: {}, vacations: [], journal: {}, training: { sessions: {} } });
const habit = (id, x = {}) => ({ id, name: 'Habit ' + id, emoji: '📖', stat: 'mind', xp: 10, ...x });
const stateWith = (habits, days, x = {}) => {
  const c = {};
  for (const [id, list] of Object.entries(days)) for (const n of list) (c[ago(n)] = c[ago(n)] || []).push(id);
  return { ...base, habits, completions: c, ...x };
};
const span = (from, to = 0) => Array.from({ length: from - to + 1 }, (_, i) => from - i);
const statsOf = (list, x = {}, hx = {}) => {
  const h = habit('r', hx);
  const st = stateWith([h], { r: list }, x);
  return habitStats.habitStats(st, h, today);
};

test('strength grows with practice and falls gently', () => {
  {
    const s = statsOf(span(59));
    near(s.strength, 84, 1, '60 days in a row');
    assert.equal(s.total, 60);
    assert.equal(s.streak, 60);
    assert.equal(s.best, 60);
    const nearly = statsOf(span(61).filter((n) => n % 10 !== 4));
    near(nearly.strength, 78, 4, 'two months of nearly every day');
    let last = 0;
    for (const d of s.series) {
      assert.ok(d.value > last && d.value < 100);
      last = d.value;
    }
    const miss = statsOf(span(60).filter((n) => n !== 1));
    const whole = statsOf(span(60, 2));
    assert.ok(whole.strength - miss.strength < 2, 'one miss barely shows');
    const stopped = statsOf(span(100, 40));
    assert.ok(stopped.strength > 30 && stopped.strength < 50, '40 days off falls gently ' + stopped.strength);
    assert.ok(stopped.stage >= 3);
    assert.equal(stopped.lean, 1);
    // today still open is no miss
    assert.equal(statsOf(span(20, 1)).lean, 0);
    assert.equal(statsOf(span(20, 1)).streak, 20);
    near(statsOf(span(20, 1)).series.at(-1).value, statsOf(span(20, 1)).series.at(-2).value, 1e-9);
    // away and rough days: nothing lost, and done anyway they count
    const flat = span(40, 11);
    const v = statsOf(flat, { vacations: [{ from: ago(10), to: ago(1) }] });
    const r = statsOf(flat, { badDays: Object.fromEntries(span(10, 1).map((n) => [ago(n), true])) });
    const before = statsOf(flat).series[29].value;
    near(v.series.at(-1).value, before, 1e-9);
    near(r.series.at(-1).value, before, 1e-9);
    assert.equal(v.lean, 0);
    assert.ok(statsOf(flat).series.at(-1).value < before);
    assert.ok(statsOf([...flat, 5], { vacations: [{ from: ago(10), to: null }] }).series.at(-1).value > before);
    // rising and falling: "up" only looks a month back
    assert.equal(statsOf(span(5)).up, statsOf(span(5)).strength);
    assert.ok(statsOf(span(90)).up > 0 && statsOf(span(90)).up < 15);
    assert.ok(statsOf(span(90, 30)).up < 0);
    assert.equal(statsOf(span(90, 10)).last30, 20);
  }
});

test('the plant of a habit grows and only goes back one size', () => {
  {
    assert.deepEqual(
      [1, 6, 7, 20, 21, 49, 50].map((n) => statsOf(span(n - 1)).stage),
      [1, 1, 2, 2, 3, 3, 4],
    );
    const none = statsOf([]);
    assert.deepEqual(
      [none.stage, none.strength, none.total, none.streak, none.best, none.age, none.lean, none.up, none.first, none.usual],
      [0, 0, 0, 0, 0, 0, 0, 0, null, null],
    );
    assert.deepEqual(none.series, []);
    // a tree left alone for a year goes back one size and no more; a sprout stays a sprout
    assert.equal(statsOf(span(465, 365)).stage, 3);
    assert.equal(statsOf([400]).stage, 1);
    assert.ok(statsOf(span(120, 6)).stage === 4 && statsOf(span(120, 6)).lean > 0);
    for (const list of [span(300).filter((n) => (n * 7919) % 10 < 7), span(200).filter((n) => (n * 31) % 9 < 4)]) {
      let best = 0;
      for (const d of statsOf(list).series) {
        best = Math.max(best, d.stage);
        assert.ok(d.stage >= Math.max(1, best - 1) && d.stage <= best);
      }
    }
  }
});

test('a weekly habit is judged when the week ends', () => {
  {
    const weeksOf = (weeks, x) =>
      statsOf(
        weeks.map((n) => n * 7 + 3),
        x,
        { per: 'week' },
      );
    const eight = weeksOf(span(8));
    near(eight.strength, 84, 2, 'nine Sundays');
    assert.equal(eight.streak, 9);
    assert.equal(eight.best, 9);
    assert.equal(eight.unit, 'week');
    assert.equal(eight.lean, 0);
    assert.ok(weeksOf([8, 7, 6, 5]).strength < weeksOf([8, 7, 6, 5]).series.find((d) => d.day === ago(38)).value);
    assert.equal(weeksOf(span(8, 1)).lean, 0, 'this week is still open');
    const twice = statsOf([9, 8], {}, { per: 'week' });
    near(twice.series.at(-1).value, statsOf([9], {}, { per: 'week' }).series.at(-1).value, 1e-9, 'twice in a week counts once');
    assert.equal(eight.weekdays[6].done, 9);
    assert.equal(eight.weekdays[6].of, 9);
    assert.equal(eight.weekdays[0].done, 0);
  }
});

test('Gym follows the workouts of your program: rest days cost nothing', () => {
  {
    const four = feature('training').sessionsPerWeek({ ...base.training });
    const days = span(69).filter((n) => n % 7 < four);
    const gym = statsOf(days, {}, { name: 'Gym' });
    const other = statsOf(days);
    assert.ok(four >= 2 && four < 7);
    assert.ok(gym.strength >= 80, 'gym ' + gym.strength);
    assert.ok(gym.strength > other.strength + 5);
    let lowest = 0;
    for (const d of gym.series) {
      assert.ok(d.value >= lowest - 1e-9);
      lowest = d.value;
    }
  }
});

test('streaks are the ones of Today, and the best is never shorter', () => {
  for (let k = 1; k < 25; k++) {
    const list = span(120).filter((n) => ((n * k * 2654435761) >>> 0) % 100 < 80);
    const h = habit('r');
    const st = stateWith([h], { r: list });
    const x = habitStats.habitStats(st, h, today);
    assert.equal(x.streak, store.habitStreak(st, 'r', dates.parseDay(today)));
    assert.ok(x.best >= x.streak);
    assert.equal(x.total, list.length);
    assert.equal(
      x.weekdays.reduce((n, d) => n + d.done, 0),
      list.length,
    );
    assert.ok(x.weekdays.every((d) => d.done <= d.of));
    assert.equal(x.series.length, Math.max(...list) + 1);
  }
  // cached for one state, new for the next
  {
    const h = habit('r');
    const st = stateWith([h], { r: [1] });
    assert.equal(habitStats.habitStats(st, h, today), habitStats.habitStats(st, h, today));
    assert.equal(habitStats.habitStats({ ...st, completions: {} }, h, today).total, 0);
  }
});

test('milestones and their party', () => {
  assert.deepEqual(
    [0, 1, 6, 7, 99, 100, 999, 1000, 1499, 1500, 2600].map((n) => Object.values(habitStats.milestoneAt(n))),
    [
      [0, 1],
      [1, 7],
      [1, 7],
      [7, 21],
      [50, 100],
      [100, 200],
      [500, 1000],
      [1000, 1500],
      [1000, 1500],
      [1500, 2000],
      [2500, 3000],
    ],
  );
  {
    const h = habit('r');
    const g = habit('g');
    const toCheer = (st) => habitStats.milestonesToCheer(st, today).map((x) => [x.habit.id, x.times]);
    assert.deepEqual(toCheer(stateWith([h], { r: span(20) })), [['r', 21]]);
    assert.deepEqual(toCheer(stateWith([{ ...h, cheered: 21 }], { r: span(20) })), []);
    assert.deepEqual(toCheer(stateWith([{ ...h, cheered: 7 }], { r: span(20) })), [['r', 21]]);
    assert.deepEqual(toCheer(stateWith([h], { r: span(21, 1) })), [['r', 21]], 'counted for yesterday');
    assert.deepEqual(toCheer(stateWith([h], { r: span(22, 2) })), []);
    assert.deepEqual(toCheer(stateWith([h], { r: span(29) })), []);
    assert.deepEqual(toCheer(stateWith([h], { r: [0] })), [], 'a first time has no party');
    const two = stateWith([h, g], { r: span(20), g: span(6) });
    const list = habitStats.milestonesToCheer(two, today);
    const p = habitStats.milestoneParty(list);
    assert.equal(p.text, 'Habit r, 21 times  ·  Habit g, 7 times');
    const one = habitStats.milestoneParty(list.slice(0, 1));
    assert.equal(one.text, 'Habit r, 21 times');
    assert.notEqual(one.key, p.key);
  }
});

test('the half year, day by day', () => {
  {
    const h = habit('r', { parts: 'skincare' });
    const st = stateWith([h], { r: [40, 3, 2] }, { parts: { [ago(1)]: { r: ['am'] } }, badDays: { [ago(5)]: true } });
    const map = habitStats.heatMap(st, h, today);
    assert.equal(map.length, 26);
    assert.ok(map.every((x) => x.length === 7));
    const by = Object.fromEntries(map.flat().map((c) => [c.day, c.kind]));
    assert.deepEqual(
      [40, 3, 2, 1, 0, 5, 4, 41, -1].map((n) => by[ago(n)]),
      ['done', 'done', 'done', 'part', 'open', 'off', 'miss', 'before', 'future'],
    );
    assert.equal(dates.parseDay(map[0][0].day).getDay(), 1);
    assert.ok(
      habitStats
        .heatMap(stateWith([h], {}), h, today)
        .flat()
        .every((c) => ['before', 'future'].includes(c.kind)),
    );
  }
});

test('the time each habit was ticked', () => {
  {
    const at = (h, m) => new Date(2026, 11, 23, h, m);
    const s0 = { ...base, completions: {}, tickedAt: {} };
    const c = (...ids) => ({ [today]: ids });
    let s1 = tickTimes.withTickTimes(s0, { ...s0, completions: c('a') }, at(8, 5));
    assert.deepEqual(s1.tickedAt, { [today]: { a: '08:05' } });
    let s2 = tickTimes.withTickTimes(s1, { ...s1, completions: c('a', 'b') }, at(21, 40));
    assert.deepEqual(s2.tickedAt, { [today]: { a: '08:05', b: '21:40' } });
    let s3 = tickTimes.withTickTimes(s2, { ...s2, completions: c('b') }, at(21, 41));
    assert.deepEqual(s3.tickedAt, { [today]: { b: '21:40' } });
    assert.deepEqual(tickTimes.withTickTimes(s3, { ...s3, completions: {} }, at(22, 0)).tickedAt, {});
    // a tick for yesterday, or anything else changing, leaves no time
    const y = { ...s0, completions: { [ago(1)]: ['a'] } };
    assert.equal(tickTimes.withTickTimes(s0, y, at(9, 0)), y);
    const z = { ...s1, haircut: today };
    assert.equal(tickTimes.withTickTimes(s1, z, at(9, 0)), z);
    // old days go
    const many = { ...s0, tickedAt: Object.fromEntries(span(300, 1).map((n) => [ago(n), { a: '07:00' }])) };
    const k = Object.keys(tickTimes.withTickTimes(many, { ...many, completions: c('a') }, at(8, 0)).tickedAt);
    assert.equal(k.length, tickTimes.TIMES_KEPT);
    assert.ok(k.every((d) => d > ago(tickTimes.TIMES_KEPT)));
    assert.doesNotThrow(() =>
      tickTimes.withTickTimes({ ...s0, tickedAt: undefined }, { ...s0, tickedAt: undefined, completions: c('a') }, at(8, 0)),
    );
    const u = (list) => tickTimes.usualTime({ tickedAt: Object.fromEntries(list.map((t, i) => [ago(i), { a: t }])) }, 'a');
    assert.equal(u(['08:08', '08:12', '08:11', '08:30']), null);
    assert.equal(u(['08:08', '08:12', '08:11', '08:30', '07:50']), '08:10');
    assert.equal(u(['23:50', '00:10', '23:55', '00:20', '23:40']), '23:55');
    assert.equal(u(['06:00', '12:00', '18:00', '22:00', '09:00', '15:00']), null);
    assert.equal(tickTimes.usualTime({}, 'a'), null);
    assert.equal(tickTimes.usualTime({ tickedAt: { [today]: null } }, 'a'), null);
    // saved states: old ones, and broken ones
    const old = { ...full };
    delete old.tickedAt;
    assert.deepEqual(store.migrate(old).tickedAt, {});
    assert.deepEqual(store.migrate({ ...full, tickedAt: null }).tickedAt, {});
    assert.deepEqual(store.migrate({ ...full, tickedAt: { [today]: { a: '08:00' } } }).tickedAt, { [today]: { a: '08:00' } });
  }
});

test('what goes with your fuller days', () => {
  {
    const habits = ['r', 'x', 'y', 'z'].map((id) => habit(id));
    const program = { program: { ...base.program, startDay: ago(60) } };
    const good = (n) => n % 3 !== 0;
    const all = span(60);
    const company = (d, x = {}) => habitStats.bestCompany(stateWith(habits, d, { ...program, ...x }), today);
    const r = company({
      r: all.filter(good),
      x: all.filter((n) => good(n) || n % 2),
      y: all.filter((n) => (good(n) ? n % 5 : n % 4 === 0)),
      z: all.filter((n) => n % 2),
    });
    assert.equal(r.habit.id, 'r');
    assert.ok(r.with > r.without + 0.15 && r.with <= 1 && r.without >= 0);
    // writing things down is only having opened the app
    const logs = habits.map((h) => (h.id === 'r' ? { ...h, name: 'Log food' } : h));
    const same = { r: all.filter(good), x: all.filter((n) => good(n) || n % 2), y: all.filter((n) => (good(n) ? n % 5 : n % 4 === 0)), z: all.filter((n) => n % 2) };
    assert.notEqual(habitStats.bestCompany(stateWith(logs, same, program), today)?.habit.id, 'r');
    // its own tick never helps it: with the others always the same there is nothing to say
    assert.equal(company({ r: all.filter(good), x: all, y: all, z: all }), null);
    assert.equal(
      company({ r: all.filter((n) => n % 2), x: all.filter((n) => n % 3), y: all.filter((n) => n % 5), z: all.filter((n) => n % 7) }),
      null,
      'nothing stands out',
    );
    const few = span(18);
    assert.equal(company({ r: few.filter(good), x: few.filter(good), y: few.filter(good), z: few }), null, 'too early');
    const rare = (n) => n > 3;
    assert.equal(company({ r: all.filter(rare), x: all.filter(rare), y: all.filter(rare), z: all }), null, 'under five days on one side');
    // days with nothing ticked say nothing, and neither do weekly habits or days away
    assert.equal(company({ r: all.filter(good), x: all.filter(good), y: all.filter(good), z: all.filter(good) }), null);
    assert.equal(habitStats.bestCompany(stateWith(habits.slice(0, 2), { r: all.filter(good), x: all.filter(good) }, program), today), null);
    assert.equal(habitStats.bestCompany(stateWith([], {}), today), null);
  }
});

test('two years of fourteen habits are still fast', () => {
  {
    const habits = Array.from({ length: 14 }, (_, i) => habit('h' + i));
    const completions = {};
    for (let n = 0; n < 730; n++)
      completions[ago(n)] = habits.filter((_, i) => ((n * (i + 3) * 2654435761) >>> 0) % 10 < 8).map((h) => h.id);
    const freshState = () => {
      const st = {
        ...base,
        habits: habits,
        completions: { ...completions },
        vacations: [{ from: ago(300), to: ago(290) }],
        program: { ...base.program, startDay: ago(729) },
      };
      return st;
    };
    const one = bestTime(() => {
      const st = freshState();
      habits.forEach((h) => habitStats.habitStats(st, h, today));
    });
    assert.ok(one < 60, `every habit: ${one} ms`);
    const rest = bestTime(() => {
      const st = freshState();
      habitStats.bestCompany(st, today);
      habitStats.milestonesToCheer(st, today);
      habitStats.heatMap(st, habits[0], today);
    });
    assert.ok(rest < 60, `the rest: ${rest} ms`);
  }
});
