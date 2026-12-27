/** Protects the money rules: what a day may spend, the month against its budget, silent days, the review and the usual spends. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { feature } = createApp();
const money = feature('money');
const near = (is, want, why = '') => assert.ok(Math.abs(is - want) < 0.01, `${why} ${is} vs ${want}`);
const day = (n) => `2026-12-${String(n).padStart(2, '0')}`;
setNow('2026-12-23');

const spend = (day, amount, cat = 'food', x = {}) => ({ id: day + amount, day, amount, cat, ...x });
let state = {
  quits: [],
  money: {
    ...money.EMPTY_MONEY,
    budget: 310,
    log: [spend('2026-12-01', 10), spend('2026-12-02', 50), spend('2026-12-04', 3)],
    noSpend: { '2026-12-03': true },
  },
};
test('euros are written with cents only when there are some', () => {
  assert.deepEqual(
    [money.eur(12), money.eur(12.5), money.eur(1250), money.eur(-3), money.eur(1234567.891), money.eur(0), money.eur(-0.001)],
    ['€12', '€12.50', '€1,250', '-€3', '€1,234,567.89', '€0', '€0'],
  );
});

test('the allowance of a day, and what kind of day it was', () => {
  assert.equal(money.dayAllowance(state, '2026-12-01'), 10);
  assert.equal(money.dayAllowance(state, '2026-12-02'), 10);
  assert.deepEqual(
    ['01', '02', '03', '04', '05'].map((d) => money.dayKind(state, '2026-12-' + d)),
    ['under', 'over', 'zero', 'under', 'empty'],
  );
  assert.deepEqual(money.controlRun(state, '2026-12-05'), { run: 2, best: 2 });
  let summary = money.daySummary(state, '2026-12-04');
  assert.ok(Math.abs(summary.allowance - 250 / 28) < 1e-9);
  assert.equal(summary.left, Math.round((250 / 28 - 3) * 100) / 100);
  assert.ok(Math.abs(summary.tomorrow - 247 / 27) < 1e-9);
  assert.equal(money.daySummary(state, '2026-12-31').tomorrow, null);
});

test('a cancelled subscription keeps its past charges', () => {
  state.money.subs = [
    { id: 's', name: 'S', amount: 31, dayOfMonth: 5, since: '2026-10-01' },
    { id: 'x', name: 'X', amount: 5, dayOfMonth: 31, since: '2026-10-01', until: '2026-12-10' },
  ];
  assert.deepEqual(
    money
      .spendsBetween({ money: state.money }, '2026-10-01', '2026-12-31')
      .filter((z) => z.cat === 'subs')
      .map((z) => z.day),
    ['2026-10-05', '2026-10-31', '2026-11-05', '2026-11-30', '2026-12-05'],
  );
  assert.equal(money.subsTotals(state).monthly, 31);
  assert.deepEqual(
    money.nextCharges(state, '2026-12-06').map((z) => [z.next, z.inDays]),
    [['2027-01-05', 30]],
  );
  assert.equal(money.nextCharges(state, '2026-12-05')[0].inDays, 0);
});

test('what was saved before pays for a big day', () => {
  assert.deepEqual(
    ((x) => ['01', '05', '06'].map((d) => money.dayKind(x, '2026-12-' + d)))({
      money: { ...money.EMPTY_MONEY, budget: 310, log: [spend('2026-12-01', 1), spend('2026-12-05', 40), spend('2026-12-06', 30)] },
    }),
    ['under', 'under', 'over'],
  );
});

test('without a budget nothing is judged', () => {
  assert.equal(money.dayAllowance({ money: { log: [] } }, '2026-12-01'), null);
  assert.deepEqual(money.controlRun({ money: { log: [spend('2026-12-01', 3)] } }, '2026-12-02'), { run: 0, best: 0 });
  assert.equal(money.dayKind({ money: { log: [spend('2026-12-01', 3)] } }, '2026-12-01'), 'logged');
  assert.equal(money.monthDays(state, '2026-12-05').length, 31);
  assert.equal(money.monthDays(state, '2026-12-05')[5].kind, 'future');
});

test('the category is guessed from the name of the place', () => {
  for (const [n, c] of [
    ['CONTINENTE BOM DIA', 'food'],
    ['Uber Eats', 'food'],
    ['UBER *TRIP', 'transport'],
    ['Pingo Doce', 'food'],
    ['ZARA 1234', 'clothes'],
    ['Prozis', 'gym'],
    ['STEAM GAMES', 'fun'],
    ['Bar do Zé', 'out'],
    ['Barbearia X', 'care'],
    ['Bolt Food', 'food'],
    ['Bolt', 'transport'],
    ['CP - Comboios', 'transport'],
    ['Padaria Portuguesa', 'food'],
    ['', 'other'],
    ['H&M', 'clothes'],
  ])
    assert.equal(money.guessCat({ money: { log: [] } }, n), c, n);
  assert.equal(money.guessCat({ money: { log: [spend('2026-12-01', 9, 'fun', { note: 'Barbearia X' })] } }, 'barbearia x'), 'fun');
});

test('the list of a month, the checkup and what quits and skipped wishes kept', () => {
  assert.equal(money.spendDays(state, '2026-12-31', { month: '2026-12' })[0].items.length > 0, true);
  assert.equal(money.shiftMonth('2026-01', -1), '2025-12');
  assert.ok(money.checkupPrompt({ ...state, quits: [] }, '2026-12-05').includes('Monthly budget: €310'));
  const kept = money.autoSaved(
    { quits: [{ name: 'Smoking', perDay: 3, startedAt: 0 }], money: { wishes: [{ done: 'skipped', price: 60 }], movedKept: 50 } },
    10 * 864e5,
  );
  assert.deepEqual([kept.total, kept.free], [90, 40]);
});

const monthOf = (log, x = {}) => ({
  money: { ...money.EMPTY_MONEY, log: log.map(([day, amount], i) => ({ id: 'e' + i, day, amount, cat: 'food' })), ...x },
});
let spent;
let month;
test('a month that starts halfway only gets its share of the budget', () => {
  spent = monthOf([['2026-12-23', 5]], { budget: 310 });
  month = money.monthSummary(spent, '2026-12-23');
  assert.equal(month.budget, 90);
  assert.equal(month.budgetFrom, '2026-12-23');
  near(money.dayAllowance(spent, '2026-12-23'), 10);
  near(month.left, 85);
  assert.equal(money.monthSummary(spent, '2027-01-02').budget, 310, 'next month in full');
  assert.equal(money.monthSummary(spent, '2027-01-02').budgetFrom, null);
  near(money.dayAllowance(spent, '2027-01-01'), 10);
  assert.equal(money.monthSummary(monthOf([['2026-12-01', 5]], { budget: 310 }), '2026-12-23').budget, 310);
  assert.equal(money.monthSummary(monthOf([], { budget: 310 }), '2026-12-23').budget, 90);
  near(money.dayAllowance(monthOf([], { budget: 310 }), '2026-12-23'), 10);
  near(money.daySummary(monthOf([], { budget: 310 }), '2026-12-23').tomorrow, 10);
  // nothing logged yet, then the first spend: today's money doesn't jump
  near(money.dayAllowance(monthOf([['2026-12-23', 5]], { budget: 310 }), '2026-12-24'), (90 - 5) / 8);
  // with rent (charged on the 1st, before the start) it only shares the free part
  spent = monthOf([['2026-12-23', 5]], {
    budget: 810,
    subs: [
      { id: 'r', name: 'Rent', amount: 500, dayOfMonth: 1, since: '2026-12-23' },
      { id: 'g', name: 'Gym', amount: 31, dayOfMonth: 28, since: '2026-12-23' },
    ],
  });
  month = money.monthSummary(spent, '2026-12-23');
  assert.equal(month.budget, Math.round((279 * 9) / 31 + 31));
  near(money.dayAllowance(spent, '2026-12-23'), (month.budget - 31) / 9);
});

test('a budget the fixed costs take whole is still a budget', () => {
  const rent = { id: 'r', name: 'Rent', amount: 400, dayOfMonth: 1, since: '2026-12-27' };
  const state = { money: { ...money.EMPTY_MONEY, budget: 300, subs: [rent] } };
  assert.equal(money.monthBudget(state, '2026-12', '2026-12-27'), 0);
  const today = money.daySummary(state, '2026-12-27');
  assert.deepEqual([today.allowance, today.left, today.gone, today.over], [0, 0, true, 0], 'null would ask for a budget again');
  assert.equal(money.monthSummary(state, '2026-12-27').left, 0);
});

test('rent on the 1st is not going fast', () => {
  const full = { budget: 810, income: 1000, subs: [{ id: 'r', name: 'Rent', amount: 500, dayOfMonth: 1, since: '2026-01-01' }] };
  spent = monthOf(
    [
      ['2026-11-02', 5],
      ['2026-12-01', 8],
    ],
    full,
  );
  month = money.monthSummary(spent, '2026-12-01');
  assert.ok(month.pace < 0.05, 'pace ' + month.pace);
  assert.deepEqual([month.keep.by, month.keep.amount], ['budget', 190]);
  spent = monthOf([['2026-11-02', 5], ...Array.from({ length: 10 }, (_, i) => ['2026-12-' + String(i + 1).padStart(2, '0'), 20])], full);
  month = money.monthSummary(spent, '2026-12-10');
  assert.ok(month.pace > 0.05);
  assert.equal(month.keep.by, 'pace');
  near(month.keep.amount, 1000 - 500 - 620);
  assert.equal(money.monthSummary(monthOf([['2026-11-02', 5]], { income: 900 }), '2026-12-03').keep, null, 'no idea yet');
  assert.equal(money.monthSummary(spent, '2026-12-10').budget, 810);
});

test('the review of a month that began halfway', () => {
  spent = monthOf(
    [
      ['2026-11-20', 100],
      ['2026-12-03', 50],
    ],
    { budget: 300, income: 900 },
  );
  let review = money.lastMonthReview(spent, '2026-12-03');
  near(review.underBudget, 10);
  assert.equal(review.rate, null);
  assert.equal(
    money.lastMonthReview(
      monthOf(
        [
          ['2026-11-20', 100],
          ['2026-12-03', 50],
          ['2027-01-02', 1],
        ],
        { budget: 300, income: 900 },
      ),
      '2027-01-02',
    ).before,
    null,
  );
  review = money.lastMonthReview(
    monthOf(
      [
        ['2026-10-01', 80],
        ['2026-11-20', 100],
      ],
      { budget: 300, income: 900 },
    ),
    '2026-12-03',
  );
  assert.equal(review.before, 80);
  near(review.rate, 800 / 900);
  assert.ok(
    money.checkupPrompt(monthOf([['2026-12-23', 5]], { budget: 310 }), '2026-12-23').includes('Monthly budget: €310') &&
      /only started logging on 2026-12-23/.test(money.checkupPrompt(monthOf([['2026-12-23', 5]], { budget: 310 }), '2026-12-23')),
  );
  assert.ok(!/only started/.test(money.checkupPrompt(monthOf([['2026-06-23', 5]]), '2026-12-23')));
  assert.equal(
    money.controlRun(
      monthOf(
        [
          ['2026-12-20', 9],
          ['2026-12-21', 9],
          ['2026-12-22', 40],
          ['2026-12-23', 5],
        ],
        { budget: 310 },
      ),
      '2026-12-23',
    ).run,
    1,
  );
});

const stateWith = (log, noSpend = {}, budget = 310) => ({
  quits: [],
  money: { ...money.EMPTY_MONEY, budget, log: log.map(([day, amount], i) => ({ id: i, day, amount, cat: 'food' })), noSpend },
});
const old = [['2026-12-01', 5]];

test('days with nothing logged are told apart from quiet days', () => {
  let state = stateWith([...old, ['2027-01-01', 10]]);
  let summary = money.daySummary(state, '2027-01-20');
  assert.equal(summary.silent.length, 18);
  assert.equal(summary.silent[0], '2027-01-02');
  near(summary.allowance, 300 / 30, 'as if on pace');
  near(summary.left, 10);
  near(summary.tomorrow, (10 * 12 - 0) / 11, 'stop here: tomorrow');
  // Two quiet days are only quiet.
  summary = money.daySummary(state, '2027-01-04');
  assert.deepEqual(summary.silent, []);
  near(summary.allowance, 300 / 28);
  near(summary.tomorrow, money.dayAllowance(state, '2027-01-05'));
  // Said so, or logged: nothing is silent.
  state = stateWith(
    [...old, ['2027-01-01', 10]],
    Object.fromEntries(Array.from({ length: 18 }, (_, i) => ['2027-01-' + String(i + 2).padStart(2, '0'), true])),
  );
  summary = money.daySummary(state, '2027-01-20');
  assert.deepEqual(summary.silent, []);
  near(summary.allowance, 300 / 12);
  // It starts at the last thing you logged, and never before the month.
  state = stateWith([...old, ['2027-01-01', 10], ['2027-01-10', 50]]);
  assert.deepEqual(money.silentDays(state, '2027-01-14'), ['2027-01-11', '2027-01-12', '2027-01-13']);
  assert.equal(money.silentDays(stateWith(old), '2027-01-20')[0], '2027-01-01');
  assert.deepEqual(money.silentDays(stateWith([]), '2027-01-20'), [], 'never logged: nothing forgotten');
  assert.deepEqual(money.silentDays(stateWith(old, {}, null), '2027-01-20'), []);
  // The usual numbers are the same as before with a spend today.
  state = stateWith([...old, ['2027-01-01', 10], ['2027-01-02', 30], ['2027-01-03', 4]]);
  summary = money.daySummary(state, '2027-01-03');
  near(summary.tomorrow, money.dayAllowance(state, '2027-01-04'));
  assert.equal(money.daySummary(state, '2027-01-31').tomorrow, null);
  state.money.log.push(
    { id: 9, day: '2027-01-04', amount: 7.5, cat: 'other', note: 'Estimate', est: true },
    { id: 10, day: '2027-01-05', amount: 7.5, cat: 'other', note: 'Estimate', est: true },
  );
  assert.deepEqual(money.usualNames(state, '2027-01-06'), []);
});

test('the month and today agree, whenever the subscription charges', () => {
  for (let firstLogged = 1; firstLogged <= 23; firstLogged++)
    for (let chargeDay = 1; chargeDay <= 31; chargeDay++)
      for (const since of ['2026-11-01', '2026-12-01', '2026-12-10', '2026-12-23', undefined]) {
        const log = [];
        for (let n = firstLogged; n <= 23; n += 2) log.push({ id: 'l' + n, day: day(n), amount: 3, cat: 'food' });
        const state = {
          money: { ...money.EMPTY_MONEY, budget: 310, log, subs: [{ id: 's', name: 'X', amount: 10, dayOfMonth: chargeDay, since }] },
          quits: [],
        };
        const month = money.monthSummary(state, day(23));
        const summary = money.daySummary(state, day(23));
        const today = money
          .spendsBetween(state, day(23), day(23))
          .filter((e) => e.cat !== 'subs')
          .reduce((k, e) => k + e.amount, 0);
        // what is left of the month = today's allowance x days left, minus today's spends
        assert.ok(
          Math.abs(month.left - (summary.allowance * month.daysLeft - today)) < 0.02,
          JSON.stringify({ first: firstLogged, dom: chargeDay, since, left: month.left, al: summary.allowance, today }),
        );
      }
});

test('the review of last month only speaks of months you logged', () => {
  const stateWith = (log) => ({
    money: {
      ...money.EMPTY_MONEY,
      budget: 300,
      income: 900,
      log,
      subs: [{ id: 's', name: 'X', amount: 8, dayOfMonth: 28, since: '2026-11-01' }],
    },
    quits: [],
  });
  const spend = (day, amount) => ({ id: day, day, amount, cat: 'food' });
  const startedLate = money.lastMonthReview(stateWith([spend('2027-01-02', 5)]), '2027-01-03');
  const none = money.lastMonthReview(stateWith([]), '2027-01-03');
  const firstMonth = money.lastMonthReview(stateWith([spend('2026-12-01', 50), spend('2026-12-20', 30)]), '2027-01-03');
  const secondMonth = money.lastMonthReview(stateWith([spend('2026-11-01', 90), spend('2026-12-20', 30)]), '2027-01-03');
  assert.equal(startedLate, null);
  assert.equal(none, null);
  assert.equal(firstMonth.before, null);
  assert.equal(firstMonth.spent, 88);
  assert.ok(firstMonth.rate > 0.9);
  assert.equal(secondMonth.before, 98);
});

test('the guess of a month leaves out days that look forgotten', () => {
  const stateWith = (days, no = []) => ({
    money: {
      ...money.EMPTY_MONEY,
      budget: 400,
      income: 900,
      log: days.map((d) => ({ id: 'l' + d, day: day(d), amount: 10, cat: 'food' })),
      noSpend: Object.fromEntries(no.map((d) => [day(d), true])),
    },
    quits: [],
  });
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const keepOf = (x) => money.monthSummary(x, day(23)).keep;
  const every = keepOf(stateWith(range(1, 23)));
  const stopped = keepOf(stateWith(range(1, 10)));
  const gapInTheMiddle = keepOf(stateWith([...range(1, 8), ...range(14, 23)]));
  const saidNoSpend = keepOf(stateWith(range(1, 10), range(11, 22)));
  const few = keepOf(stateWith([1, 2, 3]));
  assert.equal(Math.round(every.amount), 590);
  assert.ok(Math.abs(stopped.amount - 590) < 40, stopped.amount);
  assert.equal(Math.round(gapInTheMiddle.amount), 590);
  assert.ok(saidNoSpend.amount > 740);
  assert.equal(few.by, 'budget');
});
