/** Protects the server of the leaderboard (server/worker.js, the real one, on a database in memory) and the phone talking to it: who gets in, what is kept, and what it says when things go wrong. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { pathToFileURL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');
const { createApp, inRoot, setNow } = require('./harness.cjs');

const URL0 = 'https://board.example.workers.dev';
setNow('2026-12-24');
const DAY = 864e5;
const wait = () => new Promise((done) => setImmediate(done));

// ---- D1 as Cloudflare has it: nothing runs before run/first/all, undefined can't be bound, a batch is all or nothing

class D1 {
  constructor() {
    this.sql = new DatabaseSync(':memory:');
    this.broken = null;
    this.count = 0;
    this.log = [];
  }
  async go(sql, args, how) {
    await wait();
    if (this.broken) throw new Error(this.broken);
    this.count++;
    this.log.push(sql);
    const s = this.sql.prepare(sql);
    if (how === 'rows') return s.all(...args).map((r) => ({ ...r }));
    const r = s.run(...args);
    return { changes: Number(r.changes) };
  }
  prepare(sql) {
    const db = this;
    const make = (args) => ({
      bind(...v) {
        for (const x of v)
          if (x === undefined || (typeof x === 'object' && x !== null))
            throw new Error('D1_TYPE_ERROR: Type ' + typeof x + ' not supported');
        return make(v);
      },
      async all() {
        return { success: true, results: await db.go(sql, args, 'rows'), meta: {} };
      },
      async first(col) {
        const r = (await db.go(sql, args, 'rows'))[0] ?? null;
        return r && col ? r[col] : r;
      },
      async run() {
        return { success: true, results: [], meta: await db.go(sql, args) };
      },
    });
    return make([]);
  }
  async batch(list) {
    await wait();
    if (this.broken) throw new Error(this.broken);
    this.sql.exec('BEGIN');
    try {
      const out = [];
      for (const s of list) out.push(await s.run());
      this.sql.exec('COMMIT');
      return out;
    } catch (e) {
      this.sql.exec('ROLLBACK');
      throw e;
    }
  }
  rows(q = 'SELECT * FROM members', ...v) {
    return this.sql
      .prepare(q)
      .all(...v)
      .map((r) => ({ ...r }));
  }
}

// ---- The app, with a Keychain of our own
const chain = {};
let keychain = true;
const { feature: feature } = createApp({
  env: { EXPO_PUBLIC_BOARD_URL: URL0 },
  mocks: {
    'expo-secure-store': {
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 7,
      getItemAsync: async (k) => chain[k] ?? null,
      setItemAsync: async (k, v, o) => {
        if (!keychain) throw new Error('locked');
        assert.equal(o.keychainAccessible, 7);
        chain[k] = v;
      },
      deleteItemAsync: async (k) => {
        delete chain[k];
      },
    },
  },
});

const all = Object.keys(feature('exercises').EXERCISES);
let copies = 0;
const fresh = async () => await import(pathToFileURL(inRoot('server/worker.js')).href + '?' + copies++); // a new isolate: nothing remembered
const LIFTS = { 'Bench press': [80, 5] };
const WEEK = { from: '2026-12-21', days: 2, sets: 30, kg: 9000, by: [10, 10, 30, 30] };
const SCORES = {
  lifts: LIFTS,
  past: { 'Bench press': [null, 88.2, 93.3] },
  week: WEEK,
  weeks: [40, 0, 52],
  records: {
    month: '2026-12',
    by: [0, 1, 3],
    last: [
      ['Bench press', '2026-12-03', 80, 5, 77.5, 5],
      ['Pull-up', '2026-12-02', 0, 9, 0, 8],
    ],
  },
};
const names = (ms) => ms.map((m) => m.name).sort();

let code, worker, ann, other;
const db = new D1();
const env = { DB: db };
const send = (p, o = {}, e = env, w = worker) => w.fetch(new Request(URL0 + p, o), e, { waitUntil() {} });
const ask = async (p, method, body, key, e, w) => {
  const r = await send(
    p,
    {
      method,
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '203.0.113.7',
        ...(key ? { Authorization: 'Bearer ' + key } : {}),
      },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    },
    e,
    w,
  );
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
  const t = await r.text();
  return { status: r.status, text: t, ...(t ? JSON.parse(t) : {}) };
};
const refused = (r, status, error) => assert.deepStrictEqual([r.status, JSON.parse(r.text)], [status, { error }]);

test.before(async () => {
  code = await fresh();
  worker = code.default;
  ann = await ask('/groups', 'POST', { name: 'Ann', scores: SCORES });
  other = await ask('/groups', 'POST', { name: 'Other', scores: SCORES });
});
const realError = console.error;
test('a group: starting one, joining, sending, and nobody sees it from outside', async () => {
  assert.equal(ann.status, 201);
  assert.match(ann.code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.match(ann.id, /^[A-HJ-NP-Z2-9]{10}$/);
  assert.match(ann.key, /^[A-HJ-NP-Z2-9]{40}$/);
  assert.equal(ann.members.length, 1);
  assert.deepStrictEqual(ann.members[0].scores, SCORES);
  assert.deepStrictEqual(Object.keys(ann.members[0]).sort(), ['at', 'id', 'name', 'scores']);
  assert.ok(Math.abs(Date.now() - ann.members[0].at) < 5000);
  const ron = await ask(`/groups/${ann.code}/join`, 'POST', { name: 'Ron', scores: {} });
  assert.equal(ron.status, 201);
  assert.equal(ron.code, ann.code);
  assert.deepStrictEqual(names(ron.members), ['Ann', 'Ron']);
  assert.notEqual(ron.key, ann.key);
  assert.deepStrictEqual(ron.members.find((m) => m.id === ron.id).scores, { lifts: {}, past: {}, week: null, weeks: [], records: null });
  const small = await ask(`/groups/${ann.code.toLowerCase()}/join/`, 'POST', { name: 'Zoë', scores: SCORES });
  assert.equal(small.status, 201);
  assert.equal(small.code, ann.code);
  assert.equal(small.members.length, 3);
  // the wrong code
  assert.notEqual(other.code, ann.code);
  for (const code of ['ABCDEFGH', 'ABC', 'ABCDEFGHJ', 'ABCDEFG0', 'ABCDEFGI', '%20%20', 'constructor', "A'%20OR%201=1"]) {
    if (code === ann.code || code === other.code) continue;
    refused(await ask(`/groups/${code}/join`, 'POST', { name: 'Eve', scores: {} }), 404, 'group');
  }
  // sending: the right key, none, a wrong one, another group's
  const sent = await ask(
    `/groups/${ann.code}/scores`,
    'POST',
    { name: 'Ann B', scores: { ...SCORES, lifts: { 'Bench press': [82.5, 5] } } },
    ann.key,
  );
  assert.equal(sent.status, 200);
  assert.deepStrictEqual(Object.keys(JSON.parse(sent.text)), ['members']);
  assert.deepStrictEqual(names(sent.members), ['Ann B', 'Ron', 'Zoë']);
  assert.deepStrictEqual(sent.members.find((m) => m.id === ann.id).scores.lifts, { 'Bench press': [82.5, 5] });
  assert.equal((await ask(`/groups/${ann.code.toLowerCase()}/scores`, 'POST', { name: 'Ann', scores: SCORES }, ann.key)).status, 200);
  const before = JSON.stringify(db.rows());
  for (const key of [
    undefined,
    'A'.repeat(40),
    other.key,
    ann.key.toLowerCase(),
    ann.key.slice(1),
    ann.id,
    "' OR 1=1 --",
    db.rows()[0].key,
    db.rows()[0].key.slice(0, 40),
  ]) {
    refused(await ask(`/groups/${ann.code}/scores`, 'POST', { name: 'X', scores: SCORES }, key), 401, 'out');
    refused(await ask(`/groups/${ann.code}/me`, 'DELETE', undefined, key), 401, 'out');
  }
  refused(await ask(`/groups/${other.code}/scores`, 'POST', { name: 'X', scores: SCORES }, ann.key), 401, 'out');
  assert.equal(JSON.stringify(db.rows()), before);
  // nobody sees a group without being in it: no answer that isn't yours has a name in it
  for (const p of ['', '/', '/join', '/scores', '/me', '/members'])
    for (const m of ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE']) {
      const r = await send(`/groups/${ann.code}${p}`, { method: m, ...(['GET', 'HEAD'].includes(m) ? {} : { body: '{}' }) });
      const t = await r.text();
      assert.ok(r.status >= 400 && r.status < 500, m + p + r.status);
      assert.ok(!/Ann|Ron|Bench/.test(t));
    }
  assert.equal(JSON.stringify(db.rows()), before);
  // keys: only yours, only once, and never as they are in the database
  for (const k of [ann.key, ron.key, small.key]) {
    assert.ok(!before.includes(k));
    assert.ok(!sent.text.includes(k));
  }
  assert.ok(!ron.text.includes(ann.key) && !small.text.includes(ron.key) && !small.text.includes(ann.key));
  for (const r of db.rows()) {
    assert.match(r.key, /^[0-9a-f]{64}$/);
    assert.ok(!sent.text.includes(r.key));
  }
  assert.deepStrictEqual(Object.keys(db.rows()[0]), ['code', 'id', 'key', 'name', 'scores', 'at']);
  assert.ok(!before.includes('203.0.113.7')); // and no address

  // ---- full: 12, also when many come at once
  for (let i = 4; i <= 9; i++)
    assert.equal((await ask(`/groups/${ann.code}/join`, 'POST', { name: 'M' + i, scores: {} })).members.length, i);
  const rush = await Promise.all(
    Array.from({ length: 8 }, (_, i) => ask(`/groups/${ann.code}/join`, 'POST', { name: 'R' + i, scores: {} })),
  );
  assert.deepStrictEqual(rush.map((r) => r.status).sort(), [201, 201, 201, 409, 409, 409, 409, 409]);
  refused(
    rush.find((r) => r.status === 409),
    409,
    'full',
  );
  assert.equal(db.rows('SELECT * FROM members WHERE code=?', ann.code).length, 12);
  refused(await ask(`/groups/${ann.code}/join`, 'POST', { name: 'Late', scores: {} }), 409, 'full');
  assert.equal((await ask(`/groups/${ann.code}/scores`, 'POST', { name: 'Ann', scores: SCORES }, ann.key)).members.length, 12);
  // leaving makes room, deletes the row, and an empty group is gone
  const bye = await send(`/groups/${ann.code}/me`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + ron.key } });
  assert.equal(bye.status, 204);
  assert.equal(await bye.text(), '');
  assert.equal(db.rows('SELECT * FROM members WHERE id=?', ron.id).length, 0);
  refused(await ask(`/groups/${ann.code}/scores`, 'POST', { name: 'Ron', scores: {} }, ron.key), 401, 'out');
  refused(await ask(`/groups/${ann.code}/me`, 'DELETE', undefined, ron.key), 401, 'out');
  assert.equal((await ask(`/groups/${ann.code}/join`, 'POST', { name: 'Late', scores: {} })).status, 201);
  assert.equal((await ask(`/groups/${other.code}/me`, 'DELETE', undefined, other.key)).status, 204);
  refused(await ask(`/groups/${other.code}/join`, 'POST', { name: 'Eve', scores: {} }), 404, 'group');
});

test('names are cleaned, and an emoji is never cut in half', async () => {
  const named = async (name) => {
    const r = await ask('/groups', 'POST', { name, scores: {} });
    if (r.status !== 201) {
      refused(r, 400, 'name');
      return null;
    }
    return r.members[0].name;
  };
  const family = '👨‍👩‍👧‍👦';
  const kiss = '👩🏽‍❤️‍💋‍👨🏽';
  const pt = '🇵🇹';
  const arm = '💪🏽';
  for (const [from, to] of [
    ['  Ann   Lee ', 'Ann Lee'],
    ['<b>Ann</b>', 'bAnn/b'],
    ['A\u0000n\u0007n\u001b', 'Ann'],
    ['Ann\nLee\t1', 'Ann Lee 1'],
    ['Chloé d’Été', 'Chloé d’Été'],
    ['a\u202Eb\u200Bc\uFEFF', 'abc'],
    ['x'.repeat(50), 'x'.repeat(20)],
    ['a'.repeat(19) + ' b', 'a'.repeat(19)],
    [family, family],
    ['x'.repeat(19) + family + 'y', 'x'.repeat(19) + family],
    ['x'.repeat(19) + pt + pt, 'x'.repeat(19) + pt],
    ['x'.repeat(19) + arm, 'x'.repeat(19) + arm],
    ['x'.repeat(20) + arm, 'x'.repeat(20)],
    [kiss.repeat(25), kiss.repeat(20)],
    ['ok\uD83D', 'ok'],
    ['Z' + '\u0301'.repeat(500) + 'oe', 'oe'],
    ['김철수', '김철수'],
    ['12', '12'],
    ['', null],
    ['   ', null],
    ['<>', null],
    ['\u200D\u200D', null],
    ['\u3164', null],
    ['\u0301', null],
    ['\u0000', null],
    [null, null],
    [undefined, null],
    [5, null],
    [true, null],
    [['Ann'], null],
    [{}, null],
    [{ toString: 1, valueOf: 1 }, null],
  ])
    assert.equal(await named(from), to, JSON.stringify(from));
  assert.equal(await named('🥇'.repeat(30)), '🥇'.repeat(20));
  for (const body of ['null', '5', '"x"', '[]', '{}']) refused(await ask('/groups', 'POST', body), 400, 'name');
  refused(await ask(`/groups/${ann.code}/scores`, 'POST', { scores: SCORES }, ann.key), 400, 'name');
});

test('scores: only what the app sends is kept, everything else is dropped', async () => {
  const keptScores = async (scores) => {
    const r = await ask('/groups', 'POST', typeof scores === 'string' ? `{"name":"A","scores":${scores}}` : { name: 'A', scores });
    assert.equal(r.status, 201);
    return r.members[0].scores;
  };
  const none = { lifts: {}, past: {}, week: null, weeks: [], records: null };
  for (const s of [
    null,
    5,
    '"x"',
    [],
    true,
    { lifts: null, week: null, weeks: null, records: null },
    { lifts: 5, week: 5, weeks: 5, records: 5 },
    { lifts: 'Bench press', week: 'x', weeks: 'x', records: 'x' },
    { lifts: [[80, 5]], week: [], weeks: {}, records: [] },
  ])
    assert.deepStrictEqual(await keptScores(s), none, JSON.stringify(s));
  assert.deepStrictEqual(
    await keptScores({
      ...SCORES,
      weight: 80,
      money: 5,
      lifts: {
        ...LIFTS,
        '<script>': [1, 1],
        '': [1, 1],
        A: [1, 1],
        ' Row': [1, 1],
        '1RM': [1, 1],
        ['x'.repeat(41)]: [1, 1],
        'Row\n': [1, 1],
        'Curl 💪': [1, 1],
        Neg: [-5, 5],
        Neg2: [5, -5],
        Text: ['80', '5'],
        Obj: { kg: 1 },
        Null: null,
        Zero: [80, 0],
        Huge: [1001, 5],
        Many: [10, 201],
        One: [10],
        More: [20, 5, 'secret'],
      },
    }),
    { ...SCORES, lifts: { ...LIFTS, More: [20, 5] } },
  );
  assert.deepStrictEqual(
    await keptScores(
      '{"lifts":{"Inf":[1e999,5],"Inf two":[5,1e999],"Row":[22.25,8],"Plate":[61.255,3],"Pull-up":[0,12]},"records":{"month":"dec","by":[1e999]}}',
    ),
    { ...none, lifts: { Row: [22.25, 8], Plate: [61.26, 3], 'Pull-up': [0, 12] } },
  );
  // directly too, for what JSON can't carry
  assert.deepStrictEqual(
    code.cleanScores({ lifts: { Row: [NaN, 5], Two: [5, NaN] }, week: { ...WEEK, days: NaN, sets: Infinity, kg: -1 }, weeks: [NaN, 5] }),
    { lifts: {}, past: {}, week: { from: '2026-12-21', days: 0, sets: 0, kg: 0, by: [10, 10, 30, 30] }, weeks: [0, 5], records: null },
  );
  assert.deepStrictEqual(code.cleanScores(undefined), none);
  assert.throws(
    () => code.cleanName('\n'),
    (e) => e.status === 400 && e.code === 'name',
  );
  assert.deepStrictEqual((await keptScores({ week: { from: '2026-12-21', days: 8, sets: 1001, kg: 2e6 } })).week, {
    from: '2026-12-21',
    days: 0,
    sets: 0,
    kg: 0,
    by: [],
  });
  for (const from of ['today', '2026-1-1', '2026-12-21x', ['2026-12-21'], 20261221, null])
    assert.equal((await keptScores({ week: { ...WEEK, from } })).week, null);
  {
    const last = [
      ['Row', '2026-12-03', 80, 5, 77, 5],
      [['Row'], '2026-12-03', 80, 5, 77, 5],
      ['Row', ['2026-12-03'], 80, 5, 77, 5],
      ['<b>', '2026-12-03', 80, 5, 77, 5],
      ['Row', 'today', 80, 5, 77, 5],
      ['Row', '2026-12-03', '80', 5, 77, 5],
    ];
    const recordsOf = (x) => keptScores({ records: { month: '2026-12', by: [], last: [], ...x } });
    assert.deepStrictEqual((await recordsOf({ last })).records.last, [last[0]]);
    assert.deepStrictEqual((await recordsOf({ last: Array(9).fill([...last[0], 'secret']) })).records.last, Array(6).fill(last[0]));
    assert.deepStrictEqual((await recordsOf({ last: [null, 5, 'x', []], by: 'x' })).records, { month: '2026-12', by: [], last: [] });
    assert.equal((await recordsOf({ by: Array(50).fill(2) })).records.by.length, 31);
    assert.deepStrictEqual((await recordsOf({ by: [1, -1, 'x'] })).records.by, [1, 0, 0]);
    for (const month of ['x', ['2026-12'], 202612, null]) assert.equal((await recordsOf({ month })).records, null);
    assert.deepStrictEqual((await keptScores({ weeks: Array(20).fill(7) })).weeks, Array(8).fill(7));
  }
  // names that objects already have
  {
    const long = await keptScores({
      lifts: LIFTS,
      past: { 'Bench press': [...Array(20).fill(5000), 60.123, 'x', 90], Squat: [1, 2], __proto__: [1] },
      week: { ...WEEK, by: [1, 2, 3, 4, 5, 6, 7, 8, '9'] },
    });
    assert.deepStrictEqual(long.past, { 'Bench press': [...Array(9).fill(null), 60.1, null, 90] });
    assert.deepStrictEqual(long.week.by, [3, 4, 5, 6, 7, 8, 0]);
    assert.deepStrictEqual((await keptScores({ lifts: { Row: [20, 5] }, past: 'x' })).past, {});
  }
  const proto = await keptScores(
    '{"__proto__":{"lifts":{"Bench press":[1,1]}},"lifts":{"__proto__":[80,5],"constructor":[80,5],"toString":[80,5],"hasOwnProperty":[80,5],"valueOf":[80,5],"prototype thing":[80,5]}}',
  );
  assert.deepStrictEqual(Object.keys(proto.lifts), ['prototype thing']);
  assert.equal({}.lifts, undefined);
  assert.equal(Object.getPrototypeOf(code.cleanScores(JSON.parse('{"lifts":{"__proto__":[1,1]}}')).lifts), Object.prototype);
  // 40 at most
  assert.equal(
    Object.keys((await keptScores({ lifts: Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['Lift ' + i, [10, 5]])) })).lifts)
      .length,
    40,
  );
  // every exercise of the app is let through, and what the app makes comes back the same
  for (let i = 0; i < all.length; i += 40) {
    const lifts = Object.fromEntries(all.slice(i, i + 40).map((n) => [n, [22.25, 8]]));
    assert.deepStrictEqual((await keptScores({ lifts })).lifts, lifts);
  }
});

test('bodies too big or unreadable', async () => {
  refused(await ask('/groups', 'POST', { name: 'A', scores: {}, pad: 'x'.repeat(24001) }), 413, 'big');
  refused(await ask(`/groups/${ann.code}/join`, 'POST', 'x'.repeat(2e6)), 413, 'big');
  for (const b of ['', '{', 'name=A', '{"name":"A"']) refused(await ask('/groups', 'POST', b), 400, 'unreadable');
  assert.ok(
    JSON.stringify({
      name: 'x'.repeat(20),
      scores: {
        ...SCORES,
        lifts: Object.fromEntries(
          all
            .sort((x, y) => y.length - x.length)
            .slice(0, 40)
            .map((n) => [n, [122.25, 12]]),
        ),
      },
    }).length < 6000,
  ); // the most the app can send, far from the limit
});

test('paths, methods and other sites', async () => {
  for (const [p, m] of [
    ['/', 'GET'],
    ['/', 'POST'],
    ['/favicon.ico', 'GET'],
    ['/group', 'POST'],
    ['/Groups', 'POST'],
    ['/groups', 'GET'],
    ['/groups', 'DELETE'],
    ['/groups', 'PUT'],
    [`/groups/${ann.code}`, 'GET'],
    [`/groups/${ann.code}`, 'POST'],
    [`/groups/${ann.code}/join`, 'GET'],
    [`/groups/${ann.code}/scores`, 'GET'],
    [`/groups/${ann.code}/me`, 'GET'],
    [`/groups/${ann.code}/me`, 'POST'],
    [`/groups/${ann.code}/me/x`, 'DELETE'],
    [`/groups/${ann.code}/nope`, 'POST'],
  ])
    refused(await ask(p, m, m === 'GET' ? undefined : '{}', ann.key), 404, 'unknown');
  const slash = await ask('//groups/', 'POST', { name: 'Slash', scores: {} });
  assert.equal(slash.status, 201); // an address pasted with a / at the end
  const before = db.count;
  for (const p of ['/groups', `/groups/${ann.code}/scores`, '/x']) {
    const r = await send(p, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:8081',
        'Access-Control-Request-Method': 'DELETE',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });
    assert.equal(r.status, 204);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
    assert.match(r.headers.get('Access-Control-Allow-Headers'), /Authorization/);
    assert.match(r.headers.get('Access-Control-Allow-Headers'), /Content-Type/);
    assert.match(r.headers.get('Access-Control-Allow-Methods'), /DELETE/);
  }
  assert.equal(db.count, before);
  assert.equal(
    (await send('/groups', { method: 'POST', body: JSON.stringify({ name: 'A', scores: {} }) })).headers.get('Cache-Control'),
    'no-store',
  );
});

test('too many tries', async () => {
  const limited = [];
  const busy = {
    DB: db,
    LIMITER: {
      limit: async (o) => {
        limited.push(o);
        return { success: false };
      },
    },
  };
  const before2 = db.count;
  refused(await ask('/groups', 'POST', { name: 'A', scores: {} }, null, busy), 429, 'busy');
  refused(await ask(`/groups/${ann.code}/scores`, 'POST', { name: 'A', scores: {} }, ann.key, busy), 429, 'busy');
  assert.deepStrictEqual(limited, [{ key: '203.0.113.7' }, { key: '203.0.113.7' }]);
  assert.equal(db.count, before2);
  assert.equal(
    (await ask('/groups', 'POST', { name: 'A', scores: {} }, null, { DB: db, LIMITER: { limit: async () => ({ success: true }) } })).status,
    201,
  );
});

test('90 days of silence', async () => {
  const oldBoard = new D1();
  const oldEnv = { DB: oldBoard };
  const worker2 = (await fresh()).default;
  const group = await ask('/groups', 'POST', { name: 'Here', scores: {} }, null, oldEnv, worker2);
  const quietOne = await ask(`/groups/${group.code}/join`, 'POST', { name: 'Quiet', scores: {} }, null, oldEnv, worker2);
  const alone = await ask('/groups', 'POST', { name: 'Alone', scores: {} }, null, oldEnv, worker2);
  const quiet = (id, days) => oldBoard.sql.prepare('UPDATE members SET at=? WHERE id=?').run(Date.now() - days * DAY, id);
  quiet(quietOne.id, 89.9);
  quiet(alone.id, 89.9);
  await worker2.scheduled({}, oldEnv);
  assert.equal(oldBoard.rows().length, 3);
  // a quiet member doesn't take a place from someone who joins, and an all-quiet group can't be joined
  quiet(quietOne.id, 90.1);
  quiet(alone.id, 90.1);
  const joined = await ask(`/groups/${group.code}/join`, 'POST', { name: 'New', scores: {} }, null, oldEnv, worker2);
  assert.deepStrictEqual(names(joined.members), ['Here', 'New']);
  refused(await ask(`/groups/${alone.code}/join`, 'POST', { name: 'New', scores: {} }, null, oldEnv, worker2), 404, 'group');
  // sending counts as being heard from; the nightly round takes the others, also as the first thing a new isolate does
  quiet(group.id, 90.1);
  quiet(joined.id, 60);
  assert.equal((await ask(`/groups/${group.code}/scores`, 'POST', { name: 'Here', scores: {} }, group.key, oldEnv, worker2)).status, 200);
  quiet(joined.id, 91);
  await (await fresh()).default.scheduled({}, oldEnv);
  assert.deepStrictEqual(names(oldBoard.rows()), ['Here']);
  refused(await ask(`/groups/${group.code}/scores`, 'POST', { name: 'New', scores: {} }, joined.key, oldEnv, worker2), 401, 'out');
  await (await fresh()).default.scheduled({}, { DB: new D1() }); // nothing there yet
});

test('the database fails: it says nothing about why, and works again', async () => {
  let told = 0;
  console.error = () => told++;
  const worker3 = (await fresh()).default;
  const badBoard = new D1();
  const badEnv = { DB: badBoard };
  for (let i = 0; i < 2; i++) {
    badBoard.broken = 'D1_ERROR: no such table: members at secret-host';
    refused(await ask('/groups', 'POST', { name: 'A', scores: {} }, null, badEnv, worker3), 500, 'server');
  }
  badBoard.broken = null;
  const back = await ask('/groups', 'POST', { name: 'A', scores: {} }, null, badEnv, worker3);
  assert.equal(back.status, 201);
  badBoard.broken = 'gone';
  refused(await ask(`/groups/${back.code}/scores`, 'POST', { name: 'A', scores: {} }, back.key, badEnv, worker3), 500, 'server');
  badBoard.broken = null;
  assert.equal((await ask(`/groups/${back.code}/scores`, 'POST', { name: 'A', scores: {} }, back.key, badEnv, worker3)).status, 200);
  assert.equal(told, 3);
  refused(await ask('/groups', 'POST', { name: 'A', scores: {} }, null, {}, (await fresh()).default), 500, 'server');
  console.error = realError;
  // a phone that hangs up while the tables are being made doesn't leave everyone after it waiting
  const worker4 = (await fresh()).default;
  const slow = new D1();
  const make = slow.batch;
  slow.batch = () => new Promise(() => {});
  ask('/groups', 'POST', { name: 'Gone', scores: {} }, null, { DB: slow }, worker4);
  await wait();
  slow.batch = make;
  const next = await Promise.race([
    ask('/groups', 'POST', { name: 'Next', scores: {} }, null, { DB: slow }, worker4),
    new Promise((r) => setTimeout(r, 500, null)),
  ]);
  assert.equal(next?.status, 201, 'stuck behind a request that never ended');
});

test('the app itself, against this server', async () => {
  const boardRules = feature('board');
  const appBoard = new D1();
  const appEnv = { DB: appBoard };
  const appWorker = (await fresh()).default;
  let calls = [];
  let trouble = null;
  globalThis.fetch = async (u, o) => {
    calls.push([u, o]);
    if (trouble) return trouble();
    return appWorker.fetch(new Request(u, o), appEnv);
  };
  const boardApi = feature('boardApi');
  assert.equal(boardApi.boardOnline, true, 'EXPO_PUBLIC_BOARD_URL reached the client');
  const says = (p, code) => assert.rejects(p, (e) => e.code === code && e.constructor.name === 'AccountError' && e.message.length > 10);
  const set = (kg, reps) => ({ kg, reps, done: true });
  const training = {
    sessions: {
      '2026-12-01': {
        exercises: [
          { name: 'Bench press', sets: [set(60, 8)] },
          { name: 'My secret move', sets: [set(10, 10)] },
        ],
      },
      '2026-12-21': {
        exercises: [
          { name: 'Bench press', sets: [set(61.25, 8), set(62.5, 3)] },
          { name: 'Pull-up', sets: [set(0, 9)] },
        ],
      },
    },
  };
  const mine = boardRules.myScores(training, '2026-12-24');
  assert.ok(Object.keys(mine.lifts).length >= 1 && !JSON.stringify(mine).includes('secret'));
  const me = await boardApi.startGroup('Dot 💪🏽', mine);
  assert.deepStrictEqual(Object.keys(me).sort(), ['code', 'id', 'members']);
  assert.deepStrictEqual(me.members[0].scores, mine);
  assert.equal(me.members[0].name, 'Dot 💪🏽');
  assert.ok(calls.every(([u]) => u.startsWith(URL0 + '/groups')));
  const myKey = chain.leaderboard;
  // the name you typed and your scores, and nothing else
  const [, asked] = calls[0];
  assert.deepStrictEqual(Object.keys(asked.headers), ['Content-Type']);
  assert.deepStrictEqual(JSON.parse(asked.body), { name: 'Dot 💪🏽', scores: mine });
  assert.deepStrictEqual(Object.keys(mine).sort(), ['lifts', 'past', 'records', 'week', 'weeks']);
  assert.equal(JSON.parse(myKey).code, me.code);
  // a friend's phone has its own Keychain; the code comes out of the invitation
  delete chain.leaderboard;
  const code = boardRules.readCode(boardRules.invitation(me.code));
  assert.equal(code, me.code);
  const friend = await boardApi.joinGroup(code, 'Ron', { ...mine, lifts: { 'Bench press': [70, 5] }, week: { ...mine.week, sets: 99 } });
  assert.equal(friend.members.length, 2);
  const palKey = chain.leaderboard;
  assert.notEqual(palKey, myKey);
  assert.equal(await boardApi.sendScores({ code, name: 'Ron' }, mine).then((m) => m.length), 2);
  assert.equal(appBoard.rows().length, 2);
  await boardApi.sendScores({ code, name: 'Ron' }, { ...mine, lifts: { 'Bench press': [70, 5] }, week: { ...mine.week, sets: 99 } });
  chain.leaderboard = myKey;
  const seen = await boardApi.sendScores({ code, name: 'Dot' }, mine);
  assert.deepStrictEqual(names(seen), ['Dot', 'Ron']);
  const board = boardRules.withMembers({ code, id: me.id, name: 'Dot', members: me.members }, seen, JSON.stringify(mine), '2026-12-24', 1);
  assert.deepStrictEqual(
    boardRules.weekTable(board, '2026-12-24').map((r) => [r.rank, r.name, r.me]),
    [
      [1, 'Ron', false],
      [2, 'Dot', true],
    ],
  );
  assert.deepStrictEqual(
    boardRules.liftTable(board, 'Bench press').map((r) => r.name),
    ['Ron', 'Dot'],
  );
  assert.equal(boardRules.liftTable(board, 'Bench press')[1].sub, '61.25 kg × 8');
  assert.match(boardRules.boardLine(board, '2026-12-24'), /2nd of 2/);
  // what goes wrong, in the app's words
  await says(boardApi.sendScores({ code: 'ABCDEFGH', name: 'Dot' }, mine), 'out');
  delete chain.leaderboard;
  await says(boardApi.sendScores({ code, name: 'Dot' }, mine), 'out');
  await says(boardApi.joinGroup('ABCDEFGH', 'Eve', mine), 'group');
  await says(boardApi.startGroup('<>', mine), 'name');
  assert.equal(chain.leaderboard, undefined);
  appEnv.LIMITER = { limit: async () => ({ success: false }) };
  await says(boardApi.startGroup('Eve', mine), 'busy');
  delete appEnv.LIMITER;
  console.error = () => {};
  appBoard.broken = 'x';
  await says(boardApi.startGroup('Eve', mine), 'net');
  appBoard.broken = null;
  console.error = realError;
  for (let i = 3; i <= 12; i++) await boardApi.joinGroup(code, 'M' + i, mine);
  await says(boardApi.joinGroup(code, 'Late', mine), 'full');
  // the Keychain says no: nobody is left behind on the server
  const had = appBoard.rows().length;
  keychain = false;
  await says(boardApi.startGroup('Eve', mine), 'net');
  keychain = true;
  assert.equal(appBoard.rows().length, had);
  // Cloudflare's own page when the free requests of the day are over, and no connection
  trouble = () => new Response('<html>error code: 1027</html>', { status: 429 });
  await says(boardApi.startGroup('Eve', mine), 'net');
  // an answer without the group in it is never kept: the tables would break on it
  for (const odd of [null, 5, [], {}, { members: null }, { members: {} }, { members: [null] }, { members: [{ id: 'a', name: 'A' }] }, { members: [{ id: 'a', scores: {} }] }]) {
    trouble = () => new Response(JSON.stringify(odd), { status: 200 });
    await says(boardApi.startGroup('Eve', mine), 'net');
    chain.leaderboard = myKey;
    await says(boardApi.sendScores({ code, name: 'Dot' }, mine), 'net');
    delete chain.leaderboard;
  }
  trouble = () => {
    throw new TypeError('offline');
  };
  await says(boardApi.startGroup('Eve', mine), 'net');
  chain.leaderboard = myKey;
  await says(boardApi.leaveGroup(code), 'net');
  assert.equal(chain.leaderboard, myKey);
  trouble = null;
  // leaving
  await boardApi.leaveGroup(code);
  assert.equal(chain.leaderboard, undefined);
  assert.equal(appBoard.rows('SELECT * FROM members WHERE id=?', me.id).length, 0);
  await boardApi.leaveGroup(code);
  chain.leaderboard = myKey;
  await boardApi.leaveGroup(code);
  assert.equal(chain.leaderboard, undefined); // already out there: fine here too
});
