/** Protects the Trading 212 connection (with a made-up Trading 212): it only reads, the key stays in the keychain, and every failure says why. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const HERE = { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6 };
/** The app with a keychain of its own; `chain` is what it holds and `broken.on` makes it refuse to keep anything. */
const connect = () => {
  const chain = {};
  const broken = { on: false };
  const keychain = {
    ...HERE,
    getItemAsync: async (key) => chain[key] ?? null,
    setItemAsync: async (key, value) => {
      if (broken.on) throw new Error('errSecInteractionNotAllowed');
      chain[key] = value;
    },
    deleteItemAsync: async (key) => {
      delete chain[key];
    },
  };
  const { feature } = createApp({ mocks: { 'expo-secure-store': keychain } });
  return { trading: feature('t212'), wallet: feature('wallet'), chain, broken };
};

test('connecting, what it asks and what can go wrong', async () => {
  const { trading: trading, chain: chain } = connect();
  const calls = [];
  let mode = 'ok';
  globalThis.fetch = async (u, o) => {
    calls.push([u, o.headers.Authorization, o.method]);
    if (mode === 'net') throw new TypeError('x');
    if (typeof mode === 'number') return { status: mode, ok: false };
    if (u.endsWith('positions') && mode === 'nopos') return { status: 403, ok: false };
    return {
      status: 200,
      ok: true,
      json: async () =>
        u.endsWith('summary')
          ? {
              cash: { availableToTrade: 10.5, inPies: 2, reservedForOrders: 0 },
              currency: 'EUR',
              id: 1,
              investments: { currentValue: 187.4, totalCost: 180, unrealizedProfitLoss: 7.4, realizedProfitLoss: 0 },
              totalValue: 199.9,
            }
          : [
              {
                quantity: 1,
                instrument: { name: 'Small', ticker: 'SM_US_EQ' },
                walletImpact: { currentValue: 20, unrealizedProfitLoss: -1 },
              },
              {
                quantity: 2,
                instrument: { name: 'Big ETF', ticker: 'BIG_EQ' },
                walletImpact: { currentValue: 167.4, unrealizedProfitLoss: 8.4 },
              },
            ],
    };
  };
  const fail = async (md, code) => {
    mode = md;
    await assert.rejects(trading.refreshT212(), (x) => x.code === code);
  };
  await fail('ok', 'none');
  mode = 401;
  await assert.rejects(trading.connectT212({ id: 'A', secret: 'B' }), (x) => x.code === 'key');
  assert.deepEqual(chain, {});
  mode = 'ok';
  const account = await trading.connectT212({ id: ' A ', secret: 'B ' });
  assert.equal(account.value, 199.9);
  assert.equal(account.cash, 12.5);
  assert.deepEqual(
    account.positions.map((p) => [p.name, p.ticker]),
    [
      ['Big ETF', 'BIG'],
      ['Small', 'SM'],
    ],
  );
  assert.equal(calls.at(-1)[1], 'Basic ' + Buffer.from('A:B').toString('base64'));
  assert.ok(
    calls.every((c) => c[2] === undefined && /^https:\/\/live\.trading212\.com\/api\/v0\/equity\/(account\/summary|positions)$/.test(c[0])),
  );
  mode = 'nopos';
  assert.deepEqual((await trading.refreshT212()).positions, []);
  await fail(403, 'scope');
  await fail(429, 'busy');
  await fail(500, 'net');
  await fail('net', 'net');
  mode = 'ok';
  const before = calls.length;
  await Promise.all([trading.refreshT212(), trading.refreshT212()]);
  assert.equal(calls.length - before, 2);
  await trading.connectT212({ id: 'old', secret: '', demo: true });
  assert.equal(calls.at(-1)[1], 'old');
  assert.ok(calls.at(-1)[0].startsWith('https://demo.'));
  await trading.forgetT212();
  assert.deepEqual(chain, {});
});

test('what it has when the positions can not be read, and demo accounts apart', async () => {
  const { trading: trading, wallet: wallet, broken } = connect();
  const calls = [];
  let positions = 200;
  globalThis.fetch = async (url, o) => {
    calls.push([url, o.method || 'GET']);
    const ok = /summary/.test(url) || positions === 200;
    return {
      ok,
      status: ok ? 200 : positions,
      json: async () =>
        /summary/.test(url)
          ? {
              currency: 'EUR',
              cash: { availableToTrade: 10, inPies: 0, reservedForOrders: 0 },
              investments: { currentValue: 90, totalCost: 80, unrealizedProfitLoss: 10 },
            }
          : [
              {
                instrument: { name: 'World ETF', ticker: 'VWCE_EQ' },
                quantity: 1,
                walletImpact: { currentValue: 90, unrealizedProfitLoss: 10 },
              },
            ],
    };
  };
  let account = await trading.connectT212({ id: ' k ', secret: 's', demo: false });
  assert.equal(account.value, 100);
  assert.equal(account.demo, false);
  assert.equal(account.positions.length, 1);
  positions = 429;
  let next = await trading.refreshT212();
  assert.ok(!('positions' in next));
  assert.equal({ ...account, ...next }.positions.length, 1);
  assert.equal(next.value, 100);
  positions = 403;
  assert.deepEqual((await trading.refreshT212()).positions, []);
  positions = 200;
  account = await trading.connectT212({ id: 'k', secret: 's', demo: true });
  assert.equal(account.demo, true);
  assert.ok(calls.at(-1)[0].startsWith('https://demo.'));
  assert.equal((await trading.refreshT212()).demo, true);
  assert.equal(wallet.walletTotal({ accounts: [{ value: 50 }, { ...account }] }), 50);
  assert.equal(wallet.counts({ value: 1 }), true);
  assert.equal(wallet.counts({ currency: 'GBP' }), false);
  broken.on = true;
  await assert.rejects(
    trading.connectT212({ id: 'k', secret: 's', demo: false }),
    (e) => e.code === 'net' && /couldn’t keep it/.test(e.message),
  );
  assert.ok(calls.every(([, m]) => m === 'GET'));
});
