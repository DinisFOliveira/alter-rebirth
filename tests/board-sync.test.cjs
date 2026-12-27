/** Protects keeping the leaderboard in step (BoardSync.js): what goes out, when, and that the latest workout always gets there. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const MINUTE = 60 * 1000;
const START = new Date(2026, 11, 24, 18).getTime();
const settle = () => new Promise((done) => setImmediate(done));

/** Enough of React for one component: state, refs and effects that stay from one drawing to the next. */
function stage() {
  let kept = [];
  let at = 0;
  let waiting = [];
  let draw = () => {};
  const next = (make) => (kept[at++] ??= make());
  const react = {
    useState: (first) => {
      const cell = next(() => ({ value: typeof first === 'function' ? first() : first }));
      return [
        cell.value,
        (value) => {
          cell.value = value;
          draw();
        },
      ];
    },
    useRef: (value) => next(() => ({ current: value })),
    useEffect: (run, deps) => {
      const cell = next(() => ({}));
      if (cell.deps && deps?.every((d, i) => Object.is(d, cell.deps[i]))) return;
      waiting.push(() => {
        cell.stop?.();
        cell.stop = run();
        cell.deps = deps;
      });
    },
  };
  /** Draws until nothing changes any more. */
  const show = (component) => {
    kept = [];
    waiting = [];
    let again = false;
    let busy = false;
    draw = () => {
      again = true;
      if (busy) return;
      busy = true;
      while (again) {
        again = false;
        at = 0;
        component();
        const effects = waiting;
        waiting = [];
        effects.forEach((run) => run());
      }
      busy = false;
    };
    draw();
  };
  return { react, show, redraw: () => draw() };
}

/** Someone in a group, with a server that answers when the test says so. `since`: how long ago it last did. `done`: sets it doesn't know about yet. */
function phone({ since = MINUTE, done = 0 } = {}) {
  setNow(START);
  const { react, show, redraw } = stage();
  const listeners = new Set();
  const AppState = { currentState: 'active', addEventListener: (_, f) => (listeners.add(f), { remove: () => listeners.delete(f) }) };
  const requests = [];
  let state;
  const app = createApp({
    mocks: {
      react,
      'react-native': { AppState, Platform: { OS: 'ios' } },
      expo: { requireOptionalNativeModule: () => null },
      './Party': { celebrate() {} },
      './now': { useNow: () => new Date() },
      './boardApi': { boardServer: 'https://board.example', groupKey: async () => null, sendScores: (_, scores) => new Promise((yes, no) => requests.push({ sets: scores.week.sets, scores, yes, no })) },
      './store': {
        useStore: () => ({
          state,
          syncBoard: (code, members, sent) => {
            state = { ...state, board: app.feature('board').withMembers(state.board, members, sent, '2026-12-24', Date.now()) };
            redraw();
          },
        }),
      },
    },
  });
  const board = app.feature('board');
  const workout = (sets) => ({ finished: true, exercises: [{ name: 'Bench press', sets: Array.from({ length: sets }, () => ({ kg: 60, reps: 8, done: true })) }] });
  const training = (sets) => ({ sessions: sets ? { '2026-12-24': workout(sets) } : {} });
  const everyone = (scores) => [{ id: 'me', name: 'Ann', at: 1, scores }, { id: 'x', name: 'Bob', at: 1, scores: { lifts: {} } }];
  const first = board.myScores(training(0), '2026-12-24');
  state = { training: training(done), board: { code: 'ABCD2345', id: 'me', name: 'Ann', members: everyone(first), sent: JSON.stringify(first), at: START - since, news: null } };
  const { type: Sync } = app.feature('BoardSync').default();
  show(() => Sync({ state, today: '2026-12-24' }));
  return {
    asked: () => requests.map((r) => r.sets),
    /** Your sets this week as the group has them. */
    mine: () => state.board.members[0].scores.week.sets,
    train: (sets) => {
      state = { ...state, training: training(sets) };
      redraw();
    },
    answer: async (i) => {
      requests[i].yes(everyone(requests[i].scores));
      await settle();
    },
    fail: async (i) => {
      requests[i].no(Object.assign(new Error('offline'), { code: 'net' }));
      await settle();
    },
    /** Out of the app, and back that many minutes later. */
    back: (minutes) => {
      for (const s of ['background', 'active']) {
        AppState.currentState = s;
        [...listeners].forEach((f) => f(s));
        if (s === 'background') setNow(Date.now() + minutes * MINUTE);
      }
    },
  };
}

test('a finished workout goes out at once, and once', async () => {
  const one = phone();
  assert.deepStrictEqual(one.asked(), []);
  one.train(5);
  assert.deepStrictEqual(one.asked(), [5]);
  await one.answer(0);
  assert.equal(one.mine(), 5);
  one.back(5);
  assert.deepStrictEqual(one.asked(), [5], 'fresh');
  one.back(16);
  assert.deepStrictEqual(one.asked(), [5, 5]);
});

test('a workout finished without internet goes out when you come back to the app', async () => {
  const one = phone();
  one.train(5);
  await one.fail(0);
  one.back(20);
  assert.deepStrictEqual(one.asked(), [5, 5], 'the workout, not what was sent before it');
  await one.answer(1);
  assert.equal(one.mine(), 5);
});

test('opening the app with old numbers and a new workout asks once', () => {
  assert.deepStrictEqual(phone({ since: 20 * MINUTE, done: 4 }).asked(), [4]);
  assert.deepStrictEqual(phone({ done: 4 }).asked(), [4]);
  assert.deepStrictEqual(phone({ since: 20 * MINUTE }).asked(), [0]);
});

test('a workout corrected with quick taps ends with the last of them, whatever the order of the answers', async () => {
  const one = phone();
  for (const sets of [5, 6, 7, 8]) one.train(sets);
  assert.deepStrictEqual(one.asked(), [5], 'one at a time');
  await one.answer(0);
  assert.deepStrictEqual(one.asked(), [5, 8]);
  await one.answer(1);
  assert.equal(one.mine(), 8);
  assert.deepStrictEqual(one.asked(), [5, 8]);
});
