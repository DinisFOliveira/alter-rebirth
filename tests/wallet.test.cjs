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
