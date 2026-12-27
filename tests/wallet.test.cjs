/** Protects the wallet: the total, how it changes over time, and that adding an account isn't earning it. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const wallet = createApp().feature('wallet');

test('the total, the steps it reaches and its line over the days', () => {
  let state = {
    accounts: [
      { id: 1, kind: 'cash', value: 40 },
      { id: 2, kind: 't212', value: 70, currency: 'EUR' },
      { id: 3, kind: 't212', value: 999, currency: 'GBP' },
    ],
    worth: { '2026-12-01': 90 },
  };
  assert.equal(wallet.walletTotal(state), 110);
  state = wallet.withWorth(state, '2026-12-05', { quiet: true, before: 90 });
  assert.equal(state.stepSeen, 100);
  assert.equal(wallet.stepReached(state), null);
  state = wallet.withWorth({ ...state, accounts: [{ id: 1, kind: 'cash', value: 260 }] }, '2026-12-10');
  assert.equal(wallet.stepReached(state), 250);
  assert.deepEqual(state.worth, { '2026-12-01': 90, '2026-12-05': 110, '2026-12-10': 260 });
  const series = wallet.worthSeries(state, '2026-12-12');
  assert.equal(series.length, 12);
  assert.deepEqual([series[0].total, series[4].total, series[8].total, series[11].total], [90, 110, 110, 260]);
  assert.deepEqual(wallet.worthChange(state, '2026-12-12'), { by: 150, since: '2026-12-01' });
  assert.deepEqual(wallet.worthChange(state, '2026-12-12', 3), { by: 150, since: '2026-12-09' });
});

test('the next step, and amounts in another currency', () => {
  assert.deepEqual(wallet.stepFor(0), { from: 0, next: 100, progress: 0 });
  assert.equal(wallet.stepFor(2e6).next, null);
  assert.equal(wallet.amountIn({ currency: 'GBP' }, 1250.5), '1,250.50 GBP');
  assert.equal(wallet.worthSeries({}, '2026-12-12').length, 0);
});

const near = (is, want, why = '') => assert.ok(Math.abs(is - want) < 0.01, `${why} ${is} vs ${want}`);

test('adding or removing an account is not a gain or a loss', () => {
  let state = { accounts: [] };
  const add = (state, id, v, d) =>
    wallet.withWorth({ ...state, accounts: [...state.accounts, { id, kind: 'bank', value: v }] }, d, {
      quiet: true,
      before: wallet.walletTotal(state),
    });
  const set = (state, id, v, d) =>
    wallet.withWorth({ ...state, accounts: state.accounts.map((x) => (x.id === id ? { ...x, value: v } : x)) }, d);
  state = add(state, 'a', 1000, '2026-12-01');
  state = add(state, 'b', 3000, '2026-12-04');
  state = set(state, 'a', 1050, '2026-12-10');
  near(wallet.worthChange(state, '2026-12-10').by, 50);
  assert.equal(wallet.stepReached(state), null);
  state = wallet.withWorth({ ...state, accounts: state.accounts.filter((x) => x.id !== 'b') }, '2026-12-12', {
    quiet: true,
    before: wallet.walletTotal(state),
  });
  near(wallet.worthChange(state, '2026-12-12').by, 50);
  near(
    wallet.worthChange({ accounts: [{ value: 120 }], worth: { '2026-12-01': 100, '2026-12-05': 120 } }, '2026-12-05').by,
    20,
    'older data',
  );
});

test('the only account removed, and another one days later, is not a loss', () => {
  const step = (money, accounts, day) => wallet.withWorth({ ...money, accounts }, day, { quiet: true, before: wallet.walletTotal(money), now: new Date(`${day}T09:00`).getTime() });
  let money = step({ accounts: [] }, [{ id: 'a', kind: 'bank', value: 1000 }], '2026-12-10');
  assert.deepEqual(step(money, [], '2026-12-10').worth, {}, 'added and removed on the same day');
  money = step(money, [], '2026-12-15');
  money = step(money, [{ id: 'b', kind: 'bank', value: 500 }], '2026-12-20');
  const by = (day, key) => wallet.worthRange(money, day, key, new Date(`${day}T18:00`).getTime()).points.map((p) => p.by);
  assert.equal(by('2026-12-20', '1D').at(-1), 0);
  assert.ok(by('2026-12-24', '7D').every((n) => n === 0), 'seven days ago the wallet was empty');
  assert.ok(by('2026-12-24', '30D').every((n) => n === 0), 'nor on the days in between');
});

test('the chart goes back as far as you ask, and says how much changed', () => {
  const worth = {};
  for (let i = 0; i < 400; i += 1) worth[new Date(Date.UTC(2025, 10, 1 + i)).toISOString().slice(0, 10)] = 1000 + i;
  const today = '2026-12-05';
  const money = { accounts: [{ value: 1399 }], worth, told: { '2026-12-03': 100 } };
  const week = wallet.worthRange(money, today, '7D');
  assert.equal(week.points.length, 8);
  assert.equal(week.whole, true);
  near(week.points[0].by, 0);
  near(week.points[4].by, 4, 'before the account came in');
  near(week.points[7].by, 7 - 100, 'the account that came in is not money made');
  const year = wallet.worthRange(money, today, '1Y');
  assert.ok(year.points.length <= 185, 'not more points than can be seen');
  near(year.points[year.points.length - 1].total, 1399, 'always ends today');
  const five = wallet.worthRange(money, today, '5Y');
  assert.deepEqual([five.whole, five.points[0].day], [false, '2025-11-01']);
  assert.equal(wallet.worthRange({ accounts: [], worth: { [today]: 5 } }, today, '30D'), null, 'one day is not a line yet');
  assert.equal(wallet.worthRange({}, today, '1D'), null);
});

test('today starts at what you had last night and keeps each change since', () => {
  const at = (h, m = 0) => new Date(2026, 11, 5, h, m).getTime();
  let money = { accounts: [{ id: 1, value: 500 }], worth: { '2026-12-03': 500 } };
  const set = (value, now) => {
    money = wallet.withWorth({ ...money, accounts: [{ id: 1, value }] }, '2026-12-05', { now });
  };
  set(510, at(9));
  set(512, at(9, 2)); // two accounts that updated one after the other
  set(512, at(11));
  set(490, at(15));
  assert.deepEqual(money.ticks.map(([, total]) => total), [512, 490]);
  const day = wallet.worthRange(money, '2026-12-05', '1D', at(18));
  assert.deepEqual(day.points.map((p) => p.total), [500, 512, 490, 490]);
  near(day.points[3].by, -10);
  near(day.points[3].part, -0.02);
  money = wallet.withWorth(money, '2026-12-09', { now: at(9) + 4 * 864e5 });
  assert.equal(money.ticks.length, 1, 'what is older than two days goes');
});

test('each account keeps what it had, and money put in one from outside is not money it made', () => {
  const days = ['2026-12-01', '2026-12-05', '2026-12-09', '2026-12-10'];
  const bank = { id: 1, kind: 'bank', value: 100 };
  let money = wallet.withWorth({ accounts: [bank] }, days[0], { quiet: true });
  assert.deepEqual(money.accounts[0].past, { [days[0]]: 100 });
  assert.equal(money.accounts[0].told, undefined);
  // Another one that comes in changes nothing in the first.
  const first = money.accounts[0];
  money = wallet.withWorth({ ...money, accounts: [first, { id: 2, kind: 'tangem', value: 50 }] }, days[1], { quiet: true, before: 100 });
  assert.equal(money.accounts[0], first);
  const change = (id, value) => ({ ...money, accounts: money.accounts.map((a) => (a.id === id ? { ...a, value } : a)) });
  money = wallet.withWorth(change(2, 60), days[2]); // it went up
  money = wallet.withWorth(change(2, 90), days[3], { quiet: true, before: 160 }); // and more coins you had all along
  const coins = money.accounts[1];
  assert.deepEqual([coins.past, coins.told], [{ [days[1]]: 50, [days[2]]: 60, [days[3]]: 90 }, { [days[3]]: 30 }]);
  const range = wallet.worthRange(wallet.pastOf(coins), days[3], '30D');
  assert.deepEqual([range.points.length, range.points.at(-1).total, range.points.at(-1).by], [6, 90, 10]);
  // Back to what it was on the same day: the day has the last word.
  money = wallet.withWorth(change(2, 60), days[3]);
  assert.equal(money.accounts[1].past[days[3]], 60);
});

test('each account says how much it moved in the range of the chart, and what part of the total it is', () => {
  const today = '2026-12-26';
  const a = { id: 'a', kind: 'bank', value: 300, past: { '2026-11-16': 200, '2026-12-16': 240, [today]: 300 }, told: {} };
  const b = { id: 'b', kind: 'cash', value: 100, past: { [today]: 100 } };
  const practice = { id: 'c', kind: 't212', value: 5000, demo: true };
  assert.deepEqual(wallet.accountChange(a, today, '30D'), { by: 100, part: 0.5 });
  assert.equal(wallet.accountChange(a, today, '7D').by, 60);
  assert.equal(wallet.accountChange(a, today, '1D').by, 60);
  assert.equal(wallet.accountChange(b, today, '30D'), null, 'new today');
  assert.deepEqual(wallet.shares({ accounts: [a, b, practice] }).map((x) => [x.id, x.part]), [['a', 0.75], ['b', 0.25]]);
  assert.deepEqual(wallet.shares({ accounts: [a, practice] }), [], 'one account is not a split');
  const owed = { id: 'd', kind: 'card', value: -200 };
  assert.deepEqual(wallet.shares({ accounts: [a, b, owed] }).map((x) => x.part), [0.75, 0.25], 'with a debt no account is more than all of it');
  assert.equal(wallet.rangeOf({ prefs: { worthRange: '1Y' } }).key, '1Y');
  assert.equal(wallet.rangeOf({}).key, '30D');
});
