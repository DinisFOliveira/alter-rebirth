/** Protects fixed costs: the days they charge, one charge a month whatever you change, their totals and the way a plan writes them. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { dates, feature, open, state, storeWith } = createApp();
const money = feature('money');
const costDays = feature('costDays');
const planImport = feature('planImport');
const { shiftDay } = dates;
setNow('2026-12-25');

const music = (x) => ({ id: 's', name: 'Music', amount: 10, dayOfMonth: 10, since: '2026-01-10', ...x });
const stateWith = (s) => ({ habits: [], completions: {}, money: { ...money.EMPTY_MONEY, subs: [s] } });
const edit = (s, patch, today) => {
  const x = storeWith(stateWith(s));
  x.do.updateSub('s', { name: 'Music', amount: s.amount, dayOfMonth: s.dayOfMonth, ...patch }, today);
  return x.state;
};
const month = (s, m) => money.subCharges(s, `${m}-01`, money.lastDayOf ? money.lastDayOf(m) : `${m}-31`).map((e) => [e.day, e.amount]);

test('a new price or day never charges a month twice', () => {
  let state = edit(music(), { amount: 12, dayOfMonth: 20 }, '2026-12-12');
  assert.deepEqual(month(state, '2026-11'), [['2026-11-10', 10]]);
  assert.deepEqual(month(state, '2026-12'), [['2026-12-10', 10]], 'once, at the old price');
  assert.deepEqual(month(state, '2027-01'), [['2027-01-20', 12]]);
  assert.equal(money.nextCharges(state, '2026-12-12')[0].next, '2027-01-20', 'and the list says when');
  // not charged yet this month: the new price is this month's
  state = edit(music(), { amount: 12, dayOfMonth: 20 }, '2026-12-05');
  assert.deepEqual(month(state, '2026-12'), [['2026-12-20', 12]]);
  assert.deepEqual(month(state, '2026-11'), [['2026-11-10', 10]]);
  state = edit(music(), { amount: 12 }, '2026-12-05');
  assert.deepEqual(month(state, '2026-12'), [['2026-12-10', 12]]);
  // on the day it charges
  state = edit(music(), { amount: 12 }, '2026-12-10');
  assert.deepEqual(month(state, '2026-12'), [['2026-12-10', 10]]);
  assert.equal(money.nextCharges(state, '2026-12-10')[0].next, '2027-01-10');
  // only the day or the name: no second one
  state = edit(music(), { name: 'Films' }, '2026-12-12');
  assert.equal(state.money.subs.length, 1);
  // a typo, seen at once
  state = edit(music({ amount: 100, dayOfMonth: 12, since: '2026-12-12' }), { amount: 10 }, '2026-12-12');
  assert.deepEqual(month(state, '2026-12'), [['2026-12-12', 10]]);
  assert.equal(state.money.subs.length, 1);
  // two changes on one day
  {
    const x = storeWith(stateWith(music()));
    x.do.updateSub('s', { name: 'Music', amount: 12, dayOfMonth: 20 }, '2026-12-12');
    const id = money.activeSubs(x.state)[0].id;
    x.do.updateSub(id, { name: 'Music', amount: 13, dayOfMonth: 20 }, '2026-12-12');
    assert.equal(x.state.money.subs.length, 2);
    assert.deepEqual(month(x.state, '2026-12'), [['2026-12-10', 10]]);
    assert.deepEqual(month(x.state, '2027-01'), [['2027-01-20', 13]]);
  }
  // December to January, the 31st, and one from before there was a since
  state = edit(music({ dayOfMonth: 31, since: undefined }), { amount: 12 }, '2026-12-31');
  assert.deepEqual(month(state, '2026-12'), [['2026-12-31', 10]]);
  assert.deepEqual(month(state, '2027-01'), [['2027-01-31', 12]]);
  assert.deepEqual(month(state, '2027-02').length, 1);
});

test('a skipped wish taken back, and the next one skipped', () => {
  {
    const x = storeWith({
      quits: [],
      habits: [],
      completions: {},
      money: {
        ...money.EMPTY_MONEY,
        goals: [{ id: 'g', name: 'Trip', target: 500, saved: 0 }],
        wishes: [
          { id: 'w1', name: 'Shoes', price: 100, done: null },
          { id: 'w2', name: 'Game', price: 50, done: null },
        ],
      },
    });
    const free = () => money.autoSaved(x.state, 0).free;
    x.do.resolveWish('w1', 'skipped', '2026-12-12');
    assert.equal(free(), 100);
    x.do.moveKept('g', 100);
    assert.equal(free(), 0);
    x.do.reopenWish('w1');
    assert.equal(free(), 0);
    x.do.resolveWish('w2', 'skipped', '2026-12-12');
    assert.equal(free(), 50);
    x.do.resolveWish('w1', 'bought', '2026-12-13');
    assert.equal(x.state.money.log.length, 1);
    x.do.reopenWish('w1');
    assert.equal(x.state.money.log.length, 0);
    assert.equal(free(), 50, 'a bought one kept nothing');
  }
});

const near = (x, y, m) => assert.ok(Math.abs(x - y) < 0.006, (m || '') + ` ${x} != ${y}`);
const costs = (subs, more = {}) => ({ quits: [], money: { ...money.EMPTY_MONEY, subs, ...more } });
const gym = { id: 'g', name: 'Gym', amount: 15, weeks: 2, from: '2027-01-01', since: '2026-12-25' };

const phone = { id: 'p', name: 'Phone', amount: 10, dayOfMonth: 8, since: '2026-01-01' };
test('the days a cost charges', () => {
  assert.deepEqual(costDays.chargeDays(gym, '2027-01-01', '2027-02-28'), [
    '2027-01-01',
    '2027-01-15',
    '2027-01-29',
    '2027-02-12',
    '2027-02-26',
  ]);
  assert.deepEqual(
    money.subCharges(costs([gym]), '2026-12-01', '2027-01-20').map((x) => x.day),
    ['2027-01-01', '2027-01-15'],
    'nothing before it was added',
  );
  assert.equal(costDays.chargeDays(gym, '2027-01-01', '2027-12-31').length, 27); // 1 Jan to 31 Dec, both ends
  assert.deepEqual(costDays.chargeDays({ ...gym, weeks: 1 }, '2026-12-20', '2027-01-10'), ['2026-12-25', '2027-01-01', '2027-01-08']);
  // clocks change in March and October; it is still a Friday
  for (const d of costDays.chargeDays(gym, '2027-01-01', '2030-12-31')) assert.equal(costDays.weekdayOf(d), 4, d);
  // month and year, short months and leap years, against a plain walk day by day
  for (const c of [
    { dayOfMonth: 31 },
    { dayOfMonth: 1 },
    { dayOfMonth: 29, month: 2 },
    { dayOfMonth: 15, month: 12 },
    { dayOfMonth: 1, month: 1 },
    { weeks: 2, from: '2026-03-04' },
    { weeks: 1, from: '2028-03-04' },
  ]) {
    const want = [];
    for (let d = '2026-11-20'; d <= '2029-03-10'; d = shiftDay(d, 1)) {
      const [y, m, n] = d.split('-').map(Number);
      const last = new Date(y, m, 0).getDate();
      const hit = c.weeks
        ? ((dates.daysBetween(c.from, d) % (c.weeks * 7)) + c.weeks * 7) % (c.weeks * 7) === 0
        : (!c.month || c.month === m) && n === Math.min(c.dayOfMonth, last);
      if (hit) want.push(d);
    }
    assert.deepEqual(costDays.chargeDays(c, '2026-11-20', '2029-03-10'), want, JSON.stringify(c));
    for (let d = '2027-01-25'; d <= '2027-03-05'; d = shiftDay(d, 1))
      assert.equal(costDays.nextCharge(c, d), costDays.chargeDays(c, d, '2029-12-31')[0]);
  }
  assert.deepEqual(costDays.nextTwo(4, '2026-12-25'), ['2026-12-25', '2027-01-01'], 'today is one of them');
  assert.deepEqual(costDays.nextTwo(3, '2026-12-25'), ['2026-12-31', '2027-01-07']);
});

test('totals by the month and by the year', () => {
  near(money.subsTotals(costs([gym])).monthly, 32.5);
  near(money.subsTotals(costs([gym])).yearly, 390);
  assert.equal(money.subsTotals(costs([gym])).average, true);
  assert.equal(money.subsTotals(costs([phone])).average, false);
  near(money.subsTotals(costs([phone])).monthly, 10);
  near(money.subsTotals(costs([{ ...phone, month: 3, amount: 60 }])).monthly, 5);
});

test('a month with three payments leaves less for the rest', () => {
  const state = costs([gym, phone], { budget: 300, income: 400, noSpend: { '2026-12-01': true } });
  const monthOn = (day) => money.monthSummary(state, day);
  near(monthOn('2027-01-01').left, 300 - 45 - 10);
  near(monthOn('2027-02-01').left, 300 - 30 - 10);
  for (let d = '2027-01-01'; d <= '2027-01-31'; d = shiftDay(d, 1)) {
    const m = monthOn(d);
    near(m.left, 245, d);
    near(m.subsSoFar + m.comingSubs, 55, d);
  }
  near(money.dayAllowance(state, '2027-01-01'), 245 / 31);
  near(money.dayAllowance(state, '2027-02-01'), 260 / 28);
  // the next one, in order
  assert.deepEqual(
    money.nextCharges(costs([phone, gym]), '2026-12-25').map((x) => [x.name, x.next, x.inDays]),
    [
      ['Gym', '2027-01-01', 7],
      ['Phone', '2027-01-08', 14],
    ],
  );
  assert.match(money.checkupPrompt(state, '2027-01-10'), /Fixed costs: Gym €15 every 2 weeks, Phone €10 every month/);
});

test('a plan from an AI says how often each cost is paid', () => {
  const src = JSON.stringify({
    app: 'alter-rebirth-plan',
    version: 1,
    name: 'My plan',
    start: '2027-01-04',
    phases: [{ type: 'maintain', days: 60, kcal: 0, rate: [0, 0] }],
    money: {
      income: 400,
      budget: 300,
      fixed: [
        { name: 'Gym', amount: 15, every: '2 weeks', next: '2027-01-01' },
        { name: 'Class', amount: 5, every: 'week', next: '2027-01-06' },
        { name: 'Insurance', amount: 120, every: 'year', next: '2027-05-20' },
        { name: 'Phone', amount: 10, day: 8 },
        { name: 'Pass', amount: 40, every: 'month', day: 3 },
        { name: 'Fort', amount: 1, every: 'biweekly', next: '2027-01-02' },
        { name: 'Every other', amount: 2, every: 'every other week', next: '2027-01-02' },
        { name: 'Two months', amount: 2, every: '2 months', day: 4 },
      ],
    },
  });
  const w = planImport.readPlan(src).plan.money.fixed;
  assert.deepEqual(
    w.map(({ amount, ...x }) => x),
    [
      { name: 'Gym', weeks: 2, from: '2027-01-01' },
      { name: 'Class', weeks: 1, from: '2027-01-06' },
      { name: 'Insurance', dayOfMonth: 20, month: 5 },
      { name: 'Phone', dayOfMonth: 8 },
      { name: 'Pass', dayOfMonth: 3 },
      { name: 'Fort', weeks: 2, from: '2027-01-02' },
      { name: 'Every other', weeks: 2, from: '2027-01-02' },
      { name: 'Two months', dayOfMonth: 4 },
    ],
  );
});

const subs = () => state().money.subs;
const put = (list) => {
  open({ ...state(), money: { ...state().money, subs: list, log: [], noSpend: {} } });
};
const charges = (from, to) => money.subCharges(state(), from, to).map((x) => [x.day, x.amount]);
const today = '2027-01-15'; // a Friday
assert.equal(costDays.weekdayOf(today), 4);

const monthly = { id: 'g', name: 'Gym', amount: 30, dayOfMonth: 1, since: '2026-10-05' };
const fortnightly = { id: 'g', name: 'Gym', amount: 15, weeks: 2, from: '2026-11-20', since: '2026-11-20' };
test('a cost added in the store charges only from that day on', () => {
  put([]);
  open().addSub({ name: 'Gym', amount: 15, weeks: 2, from: today }, today);
  assert.deepEqual(charges('2026-12-01', '2027-02-12'), [
    [today, 15],
    ['2027-01-29', 15],
    ['2027-02-12', 15],
  ]);
  // a typo put right the same day
  open().updateSub(subs()[0].id, { name: 'Gym', amount: 16, weeks: 2, from: today }, today);
  assert.equal(subs().length, 1);
  assert.deepEqual(charges('2027-01-01', '2027-01-29'), [
    [today, 16],
    ['2027-01-29', 16],
  ]);
  open().updateSub(subs()[0].id, { name: 'Gym', amount: 16, weeks: 2, from: '2027-01-22' }, today);
  assert.equal(subs().length, 1);
  assert.deepEqual(charges('2027-01-01', '2027-02-06'), [
    ['2027-01-22', 16],
    ['2027-02-05', 16],
  ]);
});

test('changing how often it is paid keeps what it charged', () => {
  put([monthly]);
  open().updateSub('g', { name: 'Gym', amount: 15, weeks: 2, from: '2027-01-22' }, today);
  assert.deepEqual(charges('2026-10-01', '2027-02-20'), [
    ['2026-11-01', 30],
    ['2026-12-01', 30],
    ['2027-01-01', 30],
    ['2027-01-22', 15],
    ['2027-02-05', 15],
    ['2027-02-19', 15],
  ]);
  // and paid today, for the first time
  put([monthly]);
  open().updateSub('g', { name: 'Gym', amount: 15, weeks: 2, from: today }, today);
  assert.deepEqual(charges('2027-01-01', '2027-01-31'), [
    ['2027-01-01', 30],
    [today, 15],
    ['2027-01-29', 15],
  ]);
  // both today: once
  put([{ ...monthly, dayOfMonth: 15 }]);
  open().updateSub('g', { name: 'Gym', amount: 15, weeks: 2, from: today }, today);
  assert.deepEqual(charges('2027-01-02', '2027-01-31'), [
    [today, 30],
    ['2027-01-29', 15],
  ]);
  // never charged yet, with a day before today in its rhythm
  put([{ id: 'n', name: 'New', amount: 9, dayOfMonth: 28, since: '2027-01-14' }]);
  open().updateSub('n', { name: 'New', amount: 9, weeks: 2, from: '2027-01-28' }, today);
  assert.equal(subs().length, 1);
  assert.deepEqual(charges('2027-01-01', '2027-01-31'), [['2027-01-28', 9]]);
});

test('moving to the other week, a new price and a new name', () => {
  // 20 Nov, 4, 18 Dec, 1, 15, 29 Jan
  put([fortnightly]);
  open().updateSub('g', { name: 'Gym', amount: 15, weeks: 2, from: '2027-01-22' }, '2027-01-16');
  assert.deepEqual(
    charges('2026-11-01', '2027-02-10').map((x) => x[0]),
    ['2026-11-20', '2026-12-04', '2026-12-18', '2027-01-01', '2027-01-15', '2027-01-22', '2027-02-05'],
  );
  // a new price counts from the next payment; only the name changes nothing
  put([fortnightly]);
  open().updateSub('g', { name: 'Gym', amount: 18, weeks: 2, from: '2027-01-29' }, '2027-01-16');
  assert.deepEqual(charges('2027-01-01', '2027-02-12'), [
    ['2027-01-01', 15],
    ['2027-01-15', 15],
    ['2027-01-29', 18],
    ['2027-02-12', 18],
  ]);
  put([fortnightly]);
  open().updateSub('g', { name: 'Gym 2', amount: 15, weeks: 2, from: '2027-01-29' }, '2027-01-16');
  assert.equal(subs().length, 1);
  assert.equal(charges('2026-11-01', '2027-01-31').length, 6);
  // changed again before it starts
  put([fortnightly]);
  open().updateSub('g', { name: 'Gym', amount: 18, weeks: 2, from: today }, today);
  assert.equal(subs().length, 2);
  {
    const id = subs()[1].id;
    open().updateSub(id, { name: 'Gym', amount: 18, dayOfMonth: 20 }, today);
    assert.deepEqual(charges('2027-01-15', '2027-02-20'), [
      [today, 15],
      ['2027-01-20', 18],
      ['2027-02-20', 18],
    ]);
  }
  // by the month, as before: a new price after this month's charge waits for the next one, even with another day
  put([monthly]);
  open().updateSub('g', { name: 'Gym', amount: 35, dayOfMonth: 20 }, today);
  assert.deepEqual(charges('2027-01-01', '2027-02-28'), [
    ['2027-01-01', 30],
    ['2027-02-20', 35],
  ]);
  put([{ ...monthly, dayOfMonth: 20 }]);
  open().updateSub('g', { name: 'Gym', amount: 35, dayOfMonth: 20 }, today);
  assert.deepEqual(charges('2027-01-01', '2027-01-31'), [['2027-01-20', 35]]);
  put([{ ...monthly, dayOfMonth: 20 }]);
  open().updateSub('g', { name: 'Gym', amount: 35, dayOfMonth: 15 }, today);
  assert.deepEqual(charges('2027-01-01', '2027-02-15'), [
    [today, 35],
    ['2027-02-15', 35],
  ]);
});

test('once a year, and cancelled', () => {
  put([{ id: 'y', name: 'Cloud', amount: 20, dayOfMonth: 9, month: 3, since: '2026-01-01' }]);
  assert.deepEqual(
    charges('2026-01-01', '2027-12-31').map((x) => x[0]),
    ['2026-03-09', '2027-03-09'],
  );
  open().updateSub('y', { name: 'Cloud', amount: 25, dayOfMonth: 9, month: 3 }, today);
  assert.deepEqual(charges('2026-01-01', '2027-12-31'), [
    ['2026-03-09', 20],
    ['2027-03-09', 25],
  ]);
  // cancelled the day it is paid: that one counts
  put([fortnightly]);
  open().deleteSub('g', today);
  assert.deepEqual(
    charges('2027-01-01', '2027-03-01').map((x) => x[0]),
    ['2027-01-01', today],
  );
  assert.equal(money.activeSubs(state()).length, 0);
  put([{ id: 'n', name: 'New', amount: 9, weeks: 2, from: '2027-01-22', since: today }]);
  open().deleteSub('n', today);
  assert.equal(subs().length, 0);
});

test('old gym fees move to Care, supplements stay', () => {
  assert.equal(money.catInfo('gym').label, 'Supplements');
  const spend = (cat, note, x = {}) => ({ id: note, day: '2026-12-24', amount: 10, cat, note, ...x });
  const old = {
    ...money.EMPTY_MONEY,
    care: undefined,
    log: [
      spend('gym', 'CrossFit'),
      spend('gym', 'Ginásio'),
      spend('gym', 'City Fitness'),
      spend('gym', 'Gym'),
      spend('gym', 'Gym fee'),
      spend('gym', 'Gym gloves'),
      spend('gym', 'Prozis'),
      spend('gym', 'Farmácia'),
      spend('gym', undefined),
      spend('other', 'Farmácia'),
      spend('other', 'Gym'),
      spend('food', 'CrossFit'),
      spend('gym', 'CrossFit', { est: true }),
    ],
  };
  const moved = money.withCare(old);
  assert.deepEqual(
    moved.log.map((x) => x.cat),
    ['care', 'care', 'care', 'care', 'care', 'gym', 'gym', 'gym', 'gym', 'care', 'care', 'food', 'gym'],
  );
  const sum = (l) => l.reduce((s, x) => s + x.amount, 0);
  assert.equal(sum(moved.log), sum(old.log));
  assert.equal(money.guessCat({ money: { ...moved, log: moved.log.slice(0, 10) } }, 'CrossFit'), 'care');
});
