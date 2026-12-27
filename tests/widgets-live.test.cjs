/** Protects the countdown on the Lock Screen and in the Dynamic Island: what it shows, how it ends, and that there is only ever one. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, hasFile, setNow } = require('./harness.cjs');
if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const { drawActivity, widgetOf } = require('./widget-engine.cjs');

const MIN = 60000;
const now = setNow('2026-12-25', '18:00').getTime();
const { liveTimer } = createApp().feature('widgetData');
const person = { habits: [{ id: 'r', name: 'Read' }], habitTimers: {} };
const rest = { from: now, endsAt: now + 90000, next: { name: 'Bench press', set: 2, of: 3 } };
const focus = { mode: 'focus', startedAt: now, endsAt: now + 50 * MIN };

test('a rest, a focus block or a habit: one countdown at a time', () => {
  assert.equal(liveTimer(person, null), null);
  const shown = liveTimer(person, rest);
  assert.deepEqual([shown.line, shown.to], ['Bench press · set 2 of 3', now + 90000]);
  assert.equal(liveTimer({ ...person, reminders: { off: { timer: true } } }, rest), null, 'turned off');
  assert.equal(liveTimer({ ...person, timer: focus }, null).line, '50 min, one thing at a time');
  assert.equal(liveTimer({ ...person, timer: focus }, rest).title, 'Rest', 'the rest comes first');
  assert.equal(liveTimer({ ...person, timer: { ...focus, mode: 'break' } }, null).title, 'Break');

  const reading = { r: { day: 'x', total: 20 * MIN, left: 0, endsAt: now + 10 * MIN } };
  const habit = liveTimer({ ...person, habitTimers: reading }, null);
  assert.deepEqual([habit.title, habit.line, habit.from, habit.to], ['Read', '20 min', now - 10 * MIN, now + 10 * MIN]);
  assert.equal(liveTimer({ ...person, habitTimers: { gone: { endsAt: now + 5, total: 9 } } }, null), null, 'the habit was deleted');
  for (const props of [shown, habit]) assert.ok(Object.values(props).every((value) => value != null && !Number.isNaN(value)));
});

test('every widget travels to iOS as text, and the countdown draws in each of its places', () => {
  for (const name of ['AlterWidget', 'HabitsWidget', 'MoneyWidget', 'StreakWidget', 'TimerActivity', 'TodayWidget'])
    assert.equal(typeof widgetOf(name).layout, 'string', name);
  const { layout } = widgetOf('TimerActivity');
  for (const isStale of [false, true]) {
    const places = drawActivity(layout, liveTimer(person, rest), { isStale });
    assert.deepEqual(Object.keys(places).sort(), [
      'banner',
      'compactLeading',
      'compactTrailing',
      'expandedBottom',
      'expandedCenter',
      'expandedLeading',
      'expandedTrailing',
      'minimal',
    ]);
    const drawn = JSON.stringify(places);
    assert.ok(!/undefined|NaN/.test(drawn));
    assert.equal(/timerInterval/.test(drawn), !isStale, 'it stops counting when the time is up');
    assert.equal(/Next set/.test(drawn), isStale);
    assert.equal(/"Rest"/.test(drawn), !isStale);
  }
});

test('starting, moving and ending it', async () => {
  const log = [];
  let running = [];
  const start = () => {
    const activity = {
      end: async (how) => {
        running = running.filter((other) => other !== activity);
        log.push(`end ${how}`);
      },
      update: async (props, until) => log.push(`update ${props.title} ${+until === props.to}`),
    };
    return activity;
  };
  const module = {
    getInstances: () => [...running],
    start: (props, url, until) => {
      running.push(start());
      log.push(`start ${props.title} ${+until === props.to}`);
    },
  };
  let effect = null;
  let state = person;
  const { feature, file } = createApp({
    mocks: {
      react: { useEffect: (run) => (effect = run), useSyncExternalStore: (subscribe, get) => get() },
      './store': { useStore: () => ({ state }) },
      'expo-widgets': { createLiveActivity: () => module },
    },
  });
  const LiveTimer = file('src/features/LiveTimer.ios.js').default;
  const { setLiveRest } = feature('liveRest');
  let clean = null;
  const render = async () => {
    clean?.();
    LiveTimer();
    clean = effect();
    await new Promise((done) => setTimeout(done, 20));
    return log.splice(0);
  };

  assert.deepEqual(await render(), []);
  setLiveRest(rest);
  assert.deepEqual(await render(), ['start Rest true']);
  setLiveRest({ ...rest, endsAt: now + MIN });
  assert.deepEqual(await render(), ['update Rest true']);
  setLiveRest(null);
  state = { ...person, timer: focus };
  assert.deepEqual(await render(), ['update Focus true'], 'the same one goes on with the focus block');
  state = person;
  assert.deepEqual(await render(), ['end immediate']);
  setLiveRest({ ...rest, endsAt: now - 11 * MIN });
  assert.deepEqual(await render(), [], 'too old to show');
  clean?.();
});
