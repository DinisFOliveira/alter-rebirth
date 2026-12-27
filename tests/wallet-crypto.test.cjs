/** Protects crypto wallets read by address: addresses, secrets that must never be typed, amounts, sums and answers that come by halves. Every address here is a published one. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

// The app waits 700 ms before it asks again; here it doesn't, and a time limit still running doesn't hold the test.
const quick = (fn, ms, ...more) => (ms === 700 ? setTimeout(fn, 1, ...more) : setTimeout(fn, ms, ...more).unref());
const { feature } = createApp({ globals: { setTimeout: quick } });
const data = feature('cryptoData');
const crypto = feature('crypto');
const wallet = feature('wallet');

// The USDC contract, the first Bitcoin address, examples from the Bitcoin wiki, exchanges and the XRP genesis account.
const EVM = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const BTC = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const B2 = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';
const SOL = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const XRP = 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh';
const TRX = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const LTC = 'LM2WMpR1Rp6j3Sa59cMXMs1SPzj9eXpGc1';

let account;
const calls = [];
test('which network an address is of', () => {
  for (const [x, news] of [
    [EVM, 'evm'],
    [BTC, 'btc'],
    [B2, 'btc'],
    [B2.toUpperCase(), 'btc'],
    ['3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', 'btc'],
    ['bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297', 'btc'],
    [SOL, 'sol'],
    [XRP, 'xrp'],
    [TRX, 'trx'],
    [LTC, 'ltc'],
    ['bitcoin:' + B2 + '?amount=0.1', 'btc'],
    ['ethereum:' + EVM + '@1', 'evm'],
    ['  ' + EVM.slice(0, 20) + '\n' + EVM.slice(20) + ' ', 'evm'],
  ]) {
    assert.equal(data.readAddress(x)?.net, news, x);
    assert.equal(data.looksSecret(x), false, x);
  }
  assert.equal(data.readAddress('  '), null);
  for (const x of [
    'hello',
    '0x123',
    'xpub6CUGRUonZSQ4TWtTMmzXdrXDtypWKiKrhko4egpiMZbpiaQL2jkwSB1icqYh2cfDfVxdx4df189oLKnC5fSwqPfgyP3hooxujYzAu3fDVmz',
    'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
    'addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x',
  ])
    assert.ok(data.readAddress(x).error, x);
});

test('a seed phrase or a private key is recognised, so it is never kept', () => {
  for (const x of [
    'abandon abandon abandon',
    'abandon ability able about above absent absorb abstract absurd abuse access accident',
    '1. abandon 2. ability 3. able',
    'abandon,ability,able,about',
    'abandon\nability\nable',
    'e'.repeat(64),
    '0x' + 'aB'.repeat(32),
    '5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ',
    'xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi',
  ])
    assert.equal(data.looksSecret(x), true, x);
});

test('amounts, read and written', () => {
  for (const [t, news] of [
    ['0,05', 0.05],
    ['0.05', 0.05],
    ['1.250,5', 1250.5],
    ['1,250.5', 1250.5],
    ['12', 12],
    ['1 000', 1000],
    ['0', null],
    ['', null],
    ['abc', null],
    ['-1', null],
    ['1e5', null],
    ['.5', 0.5],
  ])
    assert.equal(data.parseAmount(t), news, t);
  for (const [news, t] of [
    [0, '0'],
    [0.05, '0.05'],
    [1250.5, '1,250.5'],
    [0.00001234, '0.00001234'],
    [1, '1'],
    [1234567.891, '1,234,567.89'],
    [0.99999, '0.99999'],
    [4e-10, '0'],
  ])
    assert.equal(data.amountText(news), t, String(news));
});

test('a wallet adds up its addresses and the coins typed by hand', () => {
  account = { id: 'w', name: 'Tangem', kind: 'tangem', prices: {}, sources: [] };
  account = data.withSource(
    account,
    { id: '1', net: 'evm', address: EVM, held: { ethereum: { eth: 1, usdc: 10 }, base: { eth: 0.5, usdc: 0 } } },
    { eth: 1000, usdc: 0.9 },
  );
  assert.equal(account.value, 1509);
  assert.deepEqual(
    data.holdings(account).map((h) => [h.coin, h.amount]),
    [
      ['eth', 1.5],
      ['usdc', 10],
    ],
  );
  account = data.withSource(account, { id: '2', coin: 'ada', amount: 100 }, { ada: 0.1 });
  assert.equal(account.value, 1519);
  account = data.withSource(account, { id: '3', coin: 'ada', amount: 200 }, { ada: 0.1 });
  assert.equal(account.sources.length, 2);
  assert.equal(account.sources[1].id, '2');
  assert.equal(account.value, 1529);
  account = data.withSource(account, { id: '4', net: 'evm', address: EVM.toLowerCase(), held: { ethereum: { eth: 1 } } }, {});
  assert.equal(account.sources.length, 2);
  assert.equal(account.value, 1020);
  account = data.withChecked(account, { held: { 1: { base: { eth: 1 } }, gone: { x: { btc: 9 } } }, prices: { eth: 2000 } });
  assert.equal(account.value, 4020);
  assert.equal(data.holdings(account)[0].amount, 2);
  assert.equal(data.withoutSource(account, '1').value, 20);
  assert.equal(data.holdings({ sources: [{ id: 'x', coin: 'kas', amount: 5 }] })[0].price, null);
  assert.deepEqual(data.holdings({}), []);
  assert.equal(wallet.staleDays({ kind: 'tangem', at: 1 }, '2026-12-23'), null);
  assert.ok(wallet.staleDays({ kind: 'crypto', at: 1 }, '2026-12-23') > 0);
});

test('what the networks answer, all of it or only some', async () => {
  let down = () => false;
  let flaky = 0;
  globalThis.fetch = async (url, o = {}) => {
    calls.push([url, o.method || 'GET', o.body || '']);
    if (flaky-- > 0 || down(url)) throw new Error('offline');
    const json = (v) => ({ ok: true, status: 200, json: async () => v });
    if (/Ticker/.test(url))
      return json({ error: [], result: { XXBTZEUR: { c: ['40000', '1'] }, XETHZEUR: { c: ['1000', '1'] }, USDCEUR: { c: ['0.9', '1'] } } });
    if (/mempool/.test(url))
      return json({ chain_stats: { funded_txo_sum: 3e8, spent_txo_sum: 1e8 }, mempool_stats: { funded_txo_sum: 5e7, spent_txo_sum: 0 } });
    if (/publicnode/.test(url))
      return json(
        JSON.parse(o.body)
          .map((c) => ({ id: c.id, result: c.id === 0 ? '0xde0b6b3a7640000' : '0x' + (5e6).toString(16).padStart(64, '0') }))
          .reverse(),
      );
    throw new Error('unexpected ' + url);
  };
  let found = await crypto.checkAddress('btc', BTC);
  assert.deepEqual(found.held, { bitcoin: { btc: 2.5 } });
  flaky = 1;
  found = await crypto.checkAddress('btc', BTC);
  assert.deepEqual(found.missed, []);
  found = await crypto.checkAddress('evm', EVM);
  assert.equal(Object.keys(found.held).length, 6);
  assert.deepEqual(found.held.ethereum, { eth: 1, usdc: 5, usdt: 5 });
  assert.equal(found.held.polygon.pol, 1);
  down = (u) => /base|bsc/.test(u);
  found = await crypto.checkAddress('evm', EVM);
  assert.deepEqual(found.missed.sort(), ['base', 'bnb']);
  assert.ok(!('base' in found.held));
  let held = {
    ...account,
    prices: {},
    sources: [
      { id: '1', net: 'evm', address: EVM, held: { base: { eth: 7 } } },
      { id: 'b', net: 'btc', address: BTC, held: { bitcoin: { btc: 1 } } },
    ],
  };
  let news = await crypto.checkWallet(held);
  let after = data.withChecked(held, news);
  assert.equal(data.heldIn(after.sources[0]).eth, 3 + 7);
  assert.deepEqual(news.missed.sort(), ['base', 'bnb']);
  assert.equal(data.heldIn(after.sources[1]).btc, 2.5);
  down = (u) => /mempool/.test(u);
  news = await crypto.checkWallet(held);
  assert.deepEqual(news.missed, ['bitcoin']);
  assert.equal(data.heldIn(data.withChecked(held, news).sources[1]).btc, 1);
  down = (u) => /kraken/.test(u);
  news = await crypto.checkWallet({ ...held, prices: { btc: 30000 } });
  assert.deepEqual(news.missed, ['the prices']);
  assert.equal(data.withChecked({ ...held, prices: { btc: 30000 } }, news).prices.btc, 30000);
  down = () => true;
  await assert.rejects(crypto.checkWallet(held), /connection/);
  await assert.rejects(crypto.checkAddress('btc', BTC), /connection/);
  await assert.rejects(crypto.checkPrices(['btc']), /connection/);
  assert.deepEqual(await crypto.checkPrices([]), {});
  down = () => false;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ chain_stats: {} }) });
  await assert.rejects(crypto.checkAddress('btc', BTC), /connection/);
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => [{ id: 0, error: { code: 1 } }] });
  await assert.rejects(crypto.checkAddress('evm', EVM), /connection/);
});

test('it only asks questions, and tells an address only to its own network', () => {
  assert.ok(
    calls.every(
      ([u, m, b]) =>
        /^https:\/\//.test(u) &&
        !/send|sign|raw/i.test(b) &&
        (m === 'GET' || [].concat(JSON.parse(b)).every((c) => ['eth_getBalance', 'eth_call'].includes(c.method))),
    ),
  );
  assert.ok(calls.filter(([u]) => /kraken/.test(u)).every(([u]) => !u.includes(BTC) && !u.includes(EVM)));
});
