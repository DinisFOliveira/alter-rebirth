/**
 * Talks to the leaderboard's server (see /server). There is no account: joining a group gives this iPhone a key, kept in
 * its Keychain like the ones in accountKey.js. What is sent is what `myScores` in board.js makes, and nothing more.
 */
import { AccountError, askService, keyStore, readJson } from './accountKey';
import { PHONE } from './phone';

/** Where the server is. Empty when there is none, and then only development shows the leaderboard. */
const SERVER = process.env.EXPO_PUBLIC_BOARD_URL || 'https://alter-rebirth-leaderboard.krackeyy.workers.dev';
export const boardOnline = !!SERVER;
export const boardServer = SERVER;

const NAME = 'The leaderboard';
const store = keyStore('leaderboard');

const PROBLEMS = {
  group: ['group', 'No group has that code. Check it with your friend.'],
  full: ['full', 'That group is full.'],
  out: ['out', 'You aren’t in this group any more. Join again with the code.'],
  busy: ['busy', 'Too many tries. Wait a minute.'],
  name: ['name', 'Write a name your friends know you by.'],
};

async function ask(path, method, body, key) {
  if (!SERVER) throw new AccountError('net', 'The leaderboard isn’t online yet.');
  const headers = { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) };
  const res = await askService(`${SERVER}/groups${path}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) }, NAME);
  if (res.status === 204) return null;
  const data = await readJson(res, NAME);
  if (res.ok) return data;
  throw new AccountError(...(PROBLEMS[data?.error] || ['net', 'The leaderboard had a problem. Try again later.']));
}

/** The answer, when it has the group in it. Anything else stops here: kept, it would break the tables every time the app opens. */
function withGroup(data) {
  if (Array.isArray(data?.members) && data.members.every((m) => m?.id && m.name && typeof m.name === 'string' && m.scores)) return data;
  throw new AccountError('net', `${NAME} sent something the app couldn’t read. Try again later.`);
}

async function enter(path, name, scores) {
  const { code, id, key, members } = withGroup(await ask(path, 'POST', { name, scores }));
  try {
    await store.save({ code, key });
  } catch {
    await ask(`/${code}/me`, 'DELETE', null, key).catch(() => {});
    throw new AccountError('net', `The ${PHONE} couldn’t keep the key of the group. Try again.`);
  }
  return { code, id, members };
}

/** A new group: { code, id, members }. Throws an AccountError, like the others here. */
export const startGroup = (name, scores) => enter('', name, scores);
export const joinGroup = (code, name, scores) => enter(`/${code}/join`, name, scores);

/** The key of the group you are in, for the iPhone to ask with while the app is closed. Null when there is none. */
export const groupKey = async (code) => {
  const saved = await store.read();
  return saved?.code === code ? saved.key : null;
};

/** Sends your scores and returns everyone's. */
export async function sendScores({ code, name }, scores) {
  const saved = await store.read();
  if (saved?.code !== code) throw new AccountError('out', PROBLEMS.out[1]);
  return withGroup(await ask(`/${code}/scores`, 'POST', { name, scores }, saved.key)).members;
}

/** Takes you, and all you sent, off the server. */
export async function leaveGroup(code) {
  const saved = await store.read();
  if (saved?.code === code) {
    await ask(`/${code}/me`, 'DELETE', null, saved.key).catch((e) => {
      if (e.code !== 'out') throw e;
    });
  }
  await store.forget();
}

/** Erasing the app: the key goes even when the server can't be reached. Then your name goes after 90 days. */
export const dropGroup = (code) => leaveGroup(code).catch(() => store.forget());
