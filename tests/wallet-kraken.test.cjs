/** Protects the Kraken connection (with a made-up Kraken): signatures, names, prices, the few questions it asks, and that a key able to move money is refused. */
const assert = require('node:assert/strict');
const test = require('node:test');
const nodeCrypto = require('node:crypto');
const { bestTime, createApp, readSource } = require('./harness.cjs');

const chain = {};
let asked = [];
let reply = () => {
  throw new Error('no');
};
const mocks = {
  'expo-secure-store': {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 7,
    getItemAsync: async (k) => chain[k] ?? null,
    setItemAsync: async (k, v, o) => {
      assert.equal(o.keychainAccessible, 7);
      chain[k] = v;
    },
    deleteItemAsync: async (k) => {
      delete chain[k];
    },
  },
};
globalThis.fetch = async (u, o = {}) => {
  asked.push([u, o]);
  const r = reply(u, o);
  if (r instanceof Error) throw r;
  return { ok: (r.status || 200) < 400, status: r.status || 200, json: async () => r.body };
};
const { feature: feature } = createApp({ mocks });
const sha2 = feature('sha2');
const data = feature('krakenData');
const kraken = feature('kraken');

const prices = { XXBTZEUR: { c: ['50000.0'] }, SOLEUR: { c: ['60'] }, ZEURZUSD: { c: ['1.25'] }, KARUSD: { c: ['0.5'] } };
const secret = nodeCrypto.randomBytes(64).toString('base64');
let rights;
let balance;
const good = (u, o) => {
  const p = new URL(u).pathname;
  if (p.startsWith('/0/private/')) {
    assert.equal(o.method, 'POST');
    assert.equal(o.headers['API-Key'], 'ID123');
    const n = /^nonce=(\d+)$/.exec(o.body)[1];
    const s = nodeCrypto
      .createHmac('sha512', Buffer.from(secret, 'base64'))
      .update(
        Buffer.concat([
          Buffer.from(p),
          nodeCrypto
            .createHash('sha256')
            .update(n + o.body)
            .digest(),
        ]),
      )
      .digest('base64');
    if (o.headers['API-Sign'] !== s) return { body: { error: ['EAPI:Invalid signature'] } };
    return { body: { error: [], result: p.endsWith('GetApiKeyInfo') ? { permissions: rights } : balance } };
  }
  assert.ok(!o.headers);
  const q = new URL(u).searchParams;
  if (q.get('pair')?.includes('KAR')) return { body: { error: ['EQuery:Unknown asset pair'] } };
  return { body: { error: [], result: prices } };
};
test('the hashes and signatures equal the ones of Node and of Kraken', () => {
  for (let n = 0; n < 300; n += n < 20 || n % 64 > 50 ? 1 : 7) {
    const m = nodeCrypto.randomBytes(n);
    const k = nodeCrypto.randomBytes(n % 200);
    const hex = (x) => Buffer.from(x).toString('hex');
    assert.equal(hex(sha2.sha256(m)), nodeCrypto.createHash('sha256').update(m).digest('hex'), '256 ' + n);
    assert.equal(hex(sha2.sha512(m)), nodeCrypto.createHash('sha512').update(m).digest('hex'), '512 ' + n);
    assert.equal(hex(sha2.hmacSha512(k, m)), nodeCrypto.createHmac('sha512', k).update(m).digest('hex'), 'hmac ' + n);
  }
  assert.ok(bestTime(() => sha2.hmacSha512(nodeCrypto.randomBytes(64), nodeCrypto.randomBytes(60))) < 50);
  // the example in Kraken's own documentation (a published made-up key)
  assert.equal(
    kraken.signed(
      '/0/private/AddOrder',
      '1616492376594',
      'nonce=1616492376594&ordertype=limit&pair=XBTUSD&price=37500&type=buy&volume=1.25',
      'kQH5HW/8p1uGOVjbgWA7FunAmGO8lsSUXNsu3eow76sz84Q18fWxnyRzBHCd3pd5nE9qa99HAZtuZuj6F1huXg==',
    ),
    '4/dpxb3iT4tp/ZCVEwSnEsLxx0bqyhLpdfOpc6fn7OR8+UClSV5n9E6aSS8MPtnRfp32bAb0nmbRn6H8ndwLUQ==',
  );
});

test('the many names Kraken gives the same coin', () => {
  for (const [n, b] of Object.entries({
    XXBT: 'XBT',
    'XBT.F': 'XBT',
    'XBT.M': 'XBT',
    ZEUR: 'EUR',
    'EUR.HOLD': 'EUR',
    'EUR.M': 'EUR',
    XETH: 'ETH',
    'ETH2.S': 'ETH',
    ETH2: 'ETH',
    'SOL03.S': 'SOL',
    'SOL.S': 'SOL',
    'DOT28.S': 'DOT',
    'ADA.S': 'ADA',
    'ETH.F': 'ETH',
    ZETA: 'ZETA',
    XION: 'XION',
    ZORA: 'ZORA',
    'USDC.M': 'USDC',
    'USDT0.TEMPO': 'USDT0',
    B2: 'B2',
    XXDG: 'XDG',
    'FLOWH.S': 'FLOW',
  }))
    assert.equal(data.assetOf(n).base, b, n);
  assert.ok(data.assetOf('TSLAx.T').stock);
  assert.ok(data.assetOf('TSLAx').stock);
  assert.ok(!data.assetOf('XBT').stock);
});

test('prices in euros', () => {
  const T = { ZEURZUSD: { c: ['1.25'] }, ZGBPZUSD: { c: ['1.3'] }, EURGBP: { c: ['0.85'] }, XXBTZEUR: { c: ['50000'] } };
  assert.equal(data.priceOf({ base: 'XBT' }, T), 50000);
  assert.ok(Math.abs(data.priceOf({ base: 'USD' }, T) - 1 / Number(T.ZEURZUSD.c[0])) < 1e-9);
  assert.ok(data.priceOf({ base: 'GBP' }, T) > 1);
  assert.equal(data.priceOf({ base: 'EUR' }, T), 1);
  assert.equal(data.priceOf({ base: 'NOPE' }, T), null);
});

test('a balance becomes euros', () => {
  const held = data.heldAt({
    XXBT: '0.0100000000',
    'XBT.F': '0.0100000000',
    ZEUR: '100.5000',
    'SOL03.S': '2',
    'SOL.F': '1.5',
    KFEE: '900',
    XXRP: '0.0000000000',
    KAR: '10',
    NOPE: '3',
    ZUSD: '0.001',
  });
  assert.deepStrictEqual(data.pairsFor(held).sort(), ['EURUSD', 'KAREUR', 'NOPEEUR', 'SOLEUR', 'XBTEUR']);
  const account = data.readKraken(held, prices);
  assert.equal(account.value, 1000 + 210 + 100.5 + 4);
  assert.deepStrictEqual(
    account.positions.map((p) => [p.name, p.symbol, p.value]),
    [
      ['Bitcoin', 'BTC', 1000],
      ['Solana', 'SOL', 210],
      ['Euros', 'EUR', 100.5],
      ['KAR', 'KAR', 4],
      ['NOPE', 'NOPE', null],
    ],
  );
  assert.equal(account.positions[0].coin, 'btc');
  assert.deepStrictEqual(data.readKraken([], {}), { value: 0, positions: [] });
});

test('which rights of a key could move money', () => {
  assert.ok(!data.canMove(['query-funds']));
  assert.ok(!data.canMove(['query-funds', 'query-open-trades', 'query-closed-trades', 'query-ledger', 'export-data']));
  for (const p of [
    'add-funds',
    'withdraw-funds',
    'create-order',
    'modify-trades',
    'close-trades',
    'cancel-orders',
    'earn-funds',
    'deposit-funds',
    'transfer',
  ])
    assert.ok(data.canMove(['query-funds', p]), p);
  assert.ok(!data.canMove(undefined));
});

test('connecting asks little, signs it and keeps the key only in the keychain', async () => {
  rights = ['query-funds'];
  balance = { XXBT: '0.02', ZEUR: '10' };

  reply = good;
  let connected = await kraken.connectKraken({ id: ' ID123\n', secret: secret.slice(0, 40) + '\n' + secret.slice(40) + ' ' });
  assert.equal(connected.value, 1010);
  assert.ok(!JSON.stringify(connected).includes(secret));
  assert.deepStrictEqual(JSON.parse(chain.kraken), { id: 'ID123', secret });
  const nonces = asked.filter((x) => x[1].body).map((x) => +x[1].body.slice(6));
  assert.ok(nonces.every((n, i) => !i || n > nonces[i - 1]));
  assert.deepStrictEqual([...new Set(asked.map((x) => new URL(x[0]).pathname))].sort(), [
    '/0/private/Balance',
    '/0/private/GetApiKeyInfo',
    '/0/public/Ticker',
  ]);
  assert.ok(
    asked.every((x) => x[0].startsWith('https://api.kraken.com/') && !x[0].includes(secret) && !JSON.stringify(x[1]).includes(secret)),
  );
});

test('refreshing, also with something not sold for euros', async () => {
  balance = { XXBT: '0.02', KAR: '10' };
  asked = [];
  const [r1, r2] = await Promise.all([kraken.refreshKraken(), kraken.refreshKraken()]);
  assert.equal(r1, r2);
  assert.equal(r1.value, 1004);
  assert.equal(asked.length, 3);
});

test('a key that could move money is not kept', async () => {
  await kraken.forgetKraken();
  assert.equal(chain.kraken, undefined);
  rights = ['query-funds', 'withdraw-funds'];
  await assert.rejects(kraken.connectKraken({ id: 'ID123', secret }), (e) => e.code === 'rights');
  assert.equal(chain.kraken, undefined);
  rights = ['query-funds'];
  await assert.rejects(kraken.refreshKraken(), (e) => e.code === 'none');
});

test('everything that can go wrong says what', async () => {
  for (const [e, code] of [
    ['EAPI:Invalid key', 'key'],
    ['EGeneral:Permission denied', 'scope'],
    ['EAPI:Invalid nonce', 'busy'],
    ['EAPI:Rate limit exceeded', 'busy'],
    ['EGeneral:Temporary lockout', 'busy'],
    ['EService:Unavailable', 'net'],
  ]) {
    reply = (u, o) => (u.includes('GetApiKeyInfo') && code !== 'key' ? good(u, o) : { body: { error: [e] } });
    await assert.rejects(kraken.connectKraken({ id: 'ID123', secret }), (x) => x.code === code && x.message.length > 20, e);
  }
  reply = () => new Error('offline');
  await assert.rejects(kraken.connectKraken({ id: 'ID123', secret }), (x) => x.code === 'net');
  reply = () => ({ status: 502, body: {} });
  await assert.rejects(kraken.connectKraken({ id: 'ID123', secret }), (x) => x.code === 'net');
  reply = good;
  await assert.rejects(kraken.connectKraken({ id: 'ID123', secret: 'not base64 é' }), (x) => x.code === 'key');
  await assert.rejects(kraken.connectKraken({ id: 'ID123', secret: '@@@@' }), (x) => x.code === 'key');
  await assert.rejects(kraken.connectKraken({ id: '', secret }), (x) => x.code === 'key');
  assert.equal(chain.kraken, undefined);
});

test('nothing in the code can ask for more', () => {
  const src = ['kraken', 'krakenData'].map((n) => readSource(`src/features/${n}.js`)).join('');
  assert.ok(!/AddOrder|Withdraw(?!al)|WalletTransfer|EditOrder|Earn\//.test(src));
  assert.deepStrictEqual([...src.matchAll(/askOwn\(key, '(\w+)'\)/g)].map((x) => x[1]).sort(), ['Balance', 'GetApiKeyInfo']);
});

test('which keys can move money, and the names Kraken gives its coins and stocks', () => {
  const { assetOf, canMove } = createApp().feature('krakenData');
  assert.ok(canMove(['query-funds', 'add-funds']));
  assert.ok(!canMove(['query-funds', 'query-ledger', 'export-data', 'create-ws-token', 'access-websockets-api']));
  for (const [name, base, stock] of [
    ['BRK.Bx', 'BRK.Bx', true],
    ['BRK.Bx.T', 'BRK.Bx', true],
    ['TSLAx.T', 'TSLAx', true],
    ['XBT.F', 'XBT', false],
    ['SOL03.S', 'SOL', false],
    ['XXBT', 'XBT', false],
    ['ETH2.S', 'ETH', false],
    ['DOT', 'DOT', false],
  ])
    assert.deepEqual(assetOf(name), { base, stock }, name);
});
