/**
 * The leaderboard's server: groups of friends who compare their training. A Cloudflare Worker with a D1 database;
 * how to put it online is in README.md.
 *
 * There are no accounts. A group is a code, and whoever has it can join. Each member gets a key only their phone knows,
 * which is needed to see the group and to change or delete what they sent. The database keeps a hash of it.
 *
 *   POST   /groups                 { name, scores }          a new group
 *   POST   /groups/CODE/join       { name, scores }          → { code, id, key, members }
 *   POST   /groups/CODE/scores     { name, scores } + key    → { members }
 *   DELETE /groups/CODE/me         + key                     you and what you sent are gone
 */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // none that look like another
const CODE = /^[A-HJ-NP-Z2-9]{8}$/;
const MOST_MEMBERS = 12;
const MOST_LIFTS = 40;
const BIGGEST = 24000; // characters in a request
const QUIET_MS = 90 * 24 * 60 * 60 * 1000; // nobody heard from you in this long: you leave the group

class Refused extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  // The key in the request is what protects a group, not where the request comes from.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, DELETE',
};
const answer = (body, status = 200) => new Response(body ? JSON.stringify(body) : null, { status, headers: HEADERS });

// 32 letters, so every byte gives one without favouring any.
const random = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => LETTERS[b % 32]).join('');
const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---------- What may be kept ----------

/** A number from 0 to `most`, kept to 1/`per`, or null. */
const number = (v, most, per = 1) => (typeof v === 'number' && v >= 0 && v <= most ? Math.round(v * per) / per : null);

/** A short list of them. What isn't a number becomes null. */
const numbers = (list, longest, most, per) => (Array.isArray(list) ? list.slice(-longest) : []).map((v) => number(v, most, per));

/** Letters, numbers and signs people use in a name, 1 to 20 of them as people count: a family emoji is one. */
export function cleanName(name) {
  // U+200D is what holds a family emoji together. Everything else that can't be seen goes.
  const clean = (typeof name === 'string' ? name : '').replace(/\s/g, ' ').replace(/(?!\u200D)[\p{C}<>]/gu, '').replace(/ +/g, ' ').trim();
  // The longest emoji takes 15. More than that is a pile of accents that would cover the rows around it.
  const letters = [...new Intl.Segmenter().segment(clean)].map((s) => s.segment).filter((s) => s.length < 16);
  const cut = letters.slice(0, 20).join('').trim();
  if (!/[^\p{DI}\p{M} ]/u.test(cut)) throw new Refused(400, 'name');
  return cut;
}

const LIFT = /^[A-Za-z][A-Za-z0-9 ()'’&/-]{1,39}$/;
const DAY = /^\d{4}-\d\d-\d\d$/;

/** Only the numbers the leaderboard shows, whatever else was sent. */
export function cleanScores(s) {
  const lifts = {};
  for (const [name, set] of Object.entries(s?.lifts && typeof s.lifts === 'object' ? s.lifts : {})) {
    if (Object.keys(lifts).length >= MOST_LIFTS) break;
    const kg = number(set?.[0], 1000, 100);
    const reps = number(set?.[1], 200);
    if (LIFT.test(name) && !(name in {}) && kg != null && reps > 0) lifts[name] = [kg, reps];
  }
  // The way there: the best at the end of each week, for the lifts above.
  const past = {};
  for (const name of Object.keys(lifts)) {
    const line = numbers(s.past && Object.hasOwn(s.past, name) ? s.past[name] : null, 12, 1500, 10);
    if (line.some((v) => v != null)) past[name] = line;
  }
  const w = s?.week;
  const week = typeof w?.from === 'string' && DAY.test(w.from) ? { from: w.from, days: number(w.days, 7) ?? 0, sets: number(w.sets, 1000) ?? 0, kg: number(w.kg, 1e6) ?? 0, by: numbers(w.by, 7, 1000).map((v) => v ?? 0) } : null;
  const weeks = numbers(s?.weeks, 8, 1000).map((v) => v ?? 0);
  const m = s?.records;
  // The latest: [exercise, day, kg, reps, and the set it beat: kg, reps].
  const last = (Array.isArray(m?.last) ? m.last.slice(0, 6) : []).flatMap((x) => {
    const set = [number(x?.[2], 1000, 100), number(x?.[3], 200), number(x?.[4], 1000, 100), number(x?.[5], 200)];
    return typeof x?.[0] === 'string' && LIFT.test(x[0]) && typeof x[1] === 'string' && DAY.test(x[1]) && !set.includes(null) ? [[x[0], x[1], ...set]] : [];
  });
  const records = typeof m?.month === 'string' && /^\d{4}-\d\d$/.test(m.month) ? { month: m.month, by: numbers(m.by, 31, 1000).map((v) => v ?? 0), last } : null;
  return { lifts, past, week, weeks, records };
}

// ---------- The database ----------

// Only whether it is ready, never the promise: when the phone that started one hangs up, everyone after it would wait for ever.
let ready = false;
async function open(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS members (code TEXT NOT NULL, id TEXT NOT NULL, key TEXT NOT NULL, name TEXT NOT NULL, scores TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (code, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS members_at ON members (at)'),
  ]);
  ready = true;
}

const forgetQuiet = (db, now) => db.prepare('DELETE FROM members WHERE at < ?').bind(now - QUIET_MS).run();

async function membersOf(db, code) {
  const { results } = await db.prepare('SELECT id, name, scores, at FROM members WHERE code = ? ORDER BY id').bind(code).all();
  return results.map((m) => ({ id: m.id, name: m.name, at: m.at, scores: JSON.parse(m.scores) }));
}

async function add(db, code, { name, scores }, now) {
  const id = random(10);
  const key = random(40);
  // Counted and added in one go, so that two who join at once can't both get the last place.
  const { meta } = await db
    .prepare('INSERT INTO members (code, id, key, name, scores, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM members WHERE code = ?1) < ?7')
    .bind(code, id, await hash(key), name, scores, now, MOST_MEMBERS)
    .run();
  if (!meta.changes) throw new Refused(409, 'full');
  return answer({ code, id, key, members: await membersOf(db, code) }, 201);
}

/** The member whose key this is. */
async function memberFor(db, code, request) {
  const key = /^Bearer (\S{40})$/.exec(request.headers.get('Authorization') || '')?.[1];
  const me = key && (await db.prepare('SELECT id FROM members WHERE code = ? AND key = ?').bind(code, await hash(key)).first());
  if (!me) throw new Refused(401, 'out');
  return me.id;
}

async function read(request) {
  const text = await request.text();
  if (text.length > BIGGEST) throw new Refused(413, 'big');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Refused(400, 'unreadable');
  }
  return { name: cleanName(body?.name), scores: JSON.stringify(cleanScores(body?.scores)) };
}

async function handle(request, env, now) {
  const [root, raw, action, more] = new URL(request.url).pathname.split('/').filter(Boolean);
  if (root !== 'groups' || more != null) throw new Refused(404, 'unknown');
  const who = request.headers.get('CF-Connecting-IP') || 'nobody';
  if (env.LIMITER && !(await env.LIMITER.limit({ key: who })).success) throw new Refused(429, 'busy');
  const db = env.DB;
  await open(db);

  if (raw == null) {
    if (request.method !== 'POST') throw new Refused(404, 'unknown');
    return add(db, random(8), await read(request), now);
  }
  const code = raw.toUpperCase();
  if (!CODE.test(code)) throw new Refused(404, 'group');

  if (action === 'join' && request.method === 'POST') {
    const me = await read(request);
    await forgetQuiet(db, now); // first, as they would still take a place
    if (!(await db.prepare('SELECT id FROM members WHERE code = ?').bind(code).first())) throw new Refused(404, 'group');
    return add(db, code, me, now);
  }
  if (action === 'scores' && request.method === 'POST') {
    const id = await memberFor(db, code, request);
    const me = await read(request);
    await db.prepare('UPDATE members SET name = ?, scores = ?, at = ? WHERE code = ? AND id = ?').bind(me.name, me.scores, now, code, id).run();
    return answer({ members: await membersOf(db, code) });
  }
  if (action === 'me' && request.method === 'DELETE') {
    const id = await memberFor(db, code, request);
    await db.prepare('DELETE FROM members WHERE code = ? AND id = ?').bind(code, id).run();
    return answer(null, 204);
  }
  throw new Refused(404, 'unknown');
}

const worker = {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return answer(null, 204);
    try {
      return await handle(request, env, Date.now());
    } catch (e) {
      if (e instanceof Refused) return answer({ error: e.code }, e.status);
      console.error(e);
      return answer({ error: 'server' }, 500);
    }
  },
  /** Once a day (see wrangler.jsonc), also when nobody uses the leaderboard any more. */
  async scheduled(event, env) {
    await open(env.DB);
    await forgetQuiet(env.DB, Date.now());
  },
};
export default worker;
