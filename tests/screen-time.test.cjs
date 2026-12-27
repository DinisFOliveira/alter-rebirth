/** Protects screen time: the day against the limit, the habit that ticks itself, and that a new limit never judges the days gone by. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, hasFile, setNow } = require('./harness.cjs');
if (!hasFile('src/features/screenTime.js')) return void test.skip('screen time is not on this branch');

const { feature, store } = createApp();
const screenTime = feature('screenTime');
const { withScreen, EMPTY_SCREEN, SCREEN_HABIT, screenStatus } = screenTime;
setNow('2026-12-24', '12:00');

const today = '2026-12-24';
const noon = new Date(2026, 11, 24, 12, 0);
const night = new Date(2026, 11, 24, 21, 30);
const habit = { id: 'low', name: 'Low screen time' };
const stateWith = (screen = {}, x = {}) => ({
  habits: [habit],
  completions: {},
  prefs: {},
  money: { log: [], noSpend: {} },
  ...x,
  screen: { ...screenTime.EMPTY_SCREEN, limit: 30, ...screen },
});
const put = (s, p) => ({ ...s, ...p });
const minutes = (o) => ({
  days: Object.fromEntries(Object.entries(o).map(([d, m]) => [d, { TikTok: m * 60 }])),
  heard: { TikTok: noon.getTime() },
});
let status;
let state;
test('older data gets the defaults, what is saved stays', () => {
  {
    const old = { ...store.makeDefaultState(), habits: [] };
    delete old.screen;
    assert.deepEqual(store.migrate(old).screen, screenTime.EMPTY_SCREEN);
    assert.equal(store.migrate({ ...old, screen: { limit: 30 } }).screen.limit, 30);
    assert.deepEqual(store.migrate({ ...old, screen: { limit: 30, days: null } }).screen.days, {});
  }
});

test('nothing yet', () => {
  status = screenTime.screenStatus(stateWith(), today);
  assert.equal(status.on, false);
  assert.equal(status.used, 0);
  assert.equal(status.over, false);
  assert.equal(screenTime.screenLine(stateWith(), today), null);
  assert.deepEqual(screenTime.withScreen(stateWith(), { days: {}, heard: {} }, noon), {}, 'nothing new changes nothing');
});

test('minutes come in and only go up, and the habit follows them', () => {
  state = stateWith();
  state = put(state, screenTime.withScreen(state, minutes({ '2026-12-23': 12, [today]: 20 }), noon));
  assert.equal(state.screen.days[today].TikTok, 20);
  assert.deepEqual(screenTime.withScreen(state, minutes({ '2026-12-23': 12, [today]: 20 }), noon), {}, 'the same report again');
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 5 }), noon));
  assert.equal(state.screen.days[today].TikTok, 20, 'after a reinstall');
  assert.equal(state.completions['2026-12-23'], undefined, 'the first day is never judged');
  assert.equal(state.completions[today], undefined, 'not at noon');
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 20 }), night));
  assert.deepEqual(state.completions[today], ['low'], 'in the evening');
  const byHand = put(state, { completions: { ...state.completions, [today]: [] } });
  assert.deepEqual(
    put(byHand, screenTime.withScreen(byHand, minutes({ [today]: 21 }), night)).completions[today],
    [],
    'what you untick stays unticked',
  );
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 32 }), night));
  assert.deepEqual(state.completions[today], ['low'], 'stopping at the warning is keeping it');
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 40 }), night));
  assert.deepEqual(state.completions[today], [], 'over: taken back');
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 40 }), night));
  assert.deepEqual(state.completions[today], []);
  status = screenTime.screenStatus(state, today);
  assert.equal(status.over, true);
  assert.equal(status.left, 0);
  assert.match(screenTime.screenLine(state, today), /^40 min of scrolling, 10 over/);
});

test('a silent day after a heard one counts, many of them do not', () => {
  state = stateWith({ days: { '2026-12-18': { TikTok: 10 }, '2026-12-23': { TikTok: 9 } } });
  state = put(state, screenTime.withScreen(state, minutes({ [today]: 1 }), noon));
  assert.deepEqual(
    Object.keys(state.completions).sort(),
    ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'],
    'heard again after a silence: it worked all along',
  );
  state = stateWith({
    days: { '2026-12-10': { TikTok: 9 }, '2026-12-19': { TikTok: 9 } },
    heard: { TikTok: new Date(2026, 11, 19, 12).getTime() },
  });
  state = put(state, screenTime.withScreen(state, { days: {}, heard: {} }, night));
  assert.deepEqual(
    Object.keys(state.completions).sort(),
    ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
    'three silent days, then not sure',
  );
  assert.equal(screenTime.screenStatus(state, today).silent, true);
  state = stateWith({ days: { '2026-12-20': { TikTok: 9 }, '2026-12-23': { TikTok: 90 } } });
  state = put(state, screenTime.withScreen(state, minutes({}), noon));
  assert.ok(!state.completions['2026-12-23']);
  assert.deepEqual(
    screenTime.withScreen({ ...stateWith(), habits: [] }, minutes({ [today]: 3 }), night).completions,
    {},
    'without the habit',
  );
});

test('what the alter says at the limit', () => {
  for (let level = 1; level <= 10; level++)
    for (const guide of ['support', 'coach', undefined]) {
      const orders = screenTime.screenOrders(stateWith({}, { prefs: { guide }, alterName: 'Nova' }), level, today);
      assert.equal(orders.title, 'Nova');
      for (const t of [orders.reached, ...orders.again]) {
        assert.ok(!/\{limit\}|undefined/.test(t), t);
        assert.ok(t.length <= 80, t + ' ' + t.length);
        assert.ok(!/[–—;]/.test(t));
      }
      assert.match(orders.reached, /\{app\}/);
      assert.match(orders.reached, /30/);
      assert.equal(orders.most, guide === 'coach' ? 8 : 2);
    }
  assert.equal(
    screenTime.screenOrders(stateWith({}, { prefs: { guide: 'coach' }, badDays: { [today]: true } }), 5, today).most,
    2,
    'a rough day: no pushing',
  );
  assert.equal(screenTime.ago(0, 30e3), '1 min ago');
  assert.equal(screenTime.ago(0, 29e3), 'just now');
  assert.equal(screenTime.ago(0, 12 * 6e4), '12 min ago');
  assert.equal(screenTime.ago(0, 3 * 36e5), '3 h ago');
  assert.equal(screenTime.ago(0, 24 * 36e5), '1 day ago');
});

const day = (n) => `2026-12-${String(n).padStart(2, '0')}`;
const at = (d, h = 22) => new Date(2026, 11, d, h);
const minutesOf = (o) => Object.fromEntries(Object.entries(o).map(([d, m]) => [day(d), { TikTok: m * 60 }]));
const after = (s, days, now) => ({ ...s, ...withScreen(s, { days: minutesOf(days), heard: { TikTok: now.getTime() } }, now) });
const withLimit = (s, limit, d) => ({ ...s, screen: { ...s.screen, limit, limits: { ...s.screen.limits, [day(d)]: limit } } });
const start = { habits: [{ id: 'x', name: SCREEN_HABIT }], completions: {}, badDays: {}, screen: { ...EMPTY_SCREEN } };
const done = (s, d) => !!s.completions[day(d)]?.includes('x');
test('a new limit counts from today', () => {
  let counted = start;
  const used = { 10: 5, 11: 50, 12: 90, 13: 40 };
  for (const d of [10, 11, 12, 13]) counted = after(counted, Object.fromEntries(Object.entries(used).filter(([k]) => k <= d)), at(d));
  assert.deepEqual(
    [11, 12, 13].map((d) => done(counted, d)),
    [true, false, true],
  );
  const lowered = after(withLimit(counted, 30, 14), { ...used, 14: 10 }, at(14));
  assert.deepEqual(
    [11, 12, 13, 14].map((d) => done(lowered, d)),
    [true, false, true, true],
    'lower: what you had stays',
  );
  const raised = after(withLimit(counted, 120, 14), { ...used, 14: 100 }, at(14));
  assert.deepEqual(
    [11, 12, 13, 14].map((d) => done(raised, d)),
    [true, false, true, true],
    'higher: a day you failed stays failed',
  );
  // lowered on the day itself, and over it: that day loses its tick
  let changed = withLimit(counted, 30, 13);
  changed = after(changed, used, at(13, 23));
  assert.equal(done(changed, 13), false);
  assert.equal(screenStatus(changed, day(13)).over, true);
  changed = after(changed, used, at(14));
  assert.equal(done(changed, 13), false);
  // days without the app open are judged by the limit there was
  let later = after(counted, { ...used, 14: 50, 15: 70 }, at(16));
  assert.deepEqual(
    [14, 15].map((d) => done(later, d)),
    [true, false],
  );
  later = after(withLimit(later, 90, 16), { ...used, 14: 50, 15: 70, 16: 1 }, at(16));
  assert.equal(done(later, 15), false);
  assert.deepEqual(withScreen(later, { days: {}, heard: {} }, at(16)), {}, 'nothing new, nothing written');
  assert.ok(Object.keys(after(later, {}, at(30)).screen.limits).length <= 8);
});

test('the made-up person has three weeks of it, most of them kept', () => {
  for (let i = 0; i < 30; i++) {
    const demo = feature('demo').demoState(store.migrate, 't', night, i * 77);
    const status = screenStatus(demo, today);
    assert.ok(status.on && !status.silent && status.apps.length === 2);
    const days = Object.keys(demo.screen.days);
    assert.equal(days.length, 21);
    assert.ok(days.filter((day) => !screenStatus(demo, day).over).length >= 8);
  }
});
