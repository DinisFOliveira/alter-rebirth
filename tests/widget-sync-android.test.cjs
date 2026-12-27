/** Protects the way from the app to Android's habits widget: what you ticked is on it also when you leave the app at once. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, hasFile } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
if (!hasFile('src/features/WidgetSync.android.js')) return void test.skip('no Android widget on this branch');

test('leaving the app right after a tick still puts it on the widget, once', async () => {
  const state = demoPerson(createApp());
  const written = [];
  const listeners = [];
  const timers = [];
  const app = createApp({
    mocks: {
      expo: { requireOptionalNativeModule: () => ({}) },
      'react-native': { AppState: { currentState: 'active', addEventListener: (name, run) => (listeners.push(run), { remove() {} }) } },
      react: { useEffect: (run) => void run() },
      './health': { onAppFront: () => () => {}, useHealth: () => ({ counts: null }) },
      './store': { useStore: () => ({ state, applyTaps() {} }) },
      './now': { useNow: () => new Date() },
      './water': { withWater: () => null },
      './homeWidget': { widgetShown: () => null },
      './habitIcons': { HABIT_ICONS: {}, VERSION: 1, iconIn: () => null },
      './widgetData': { habitDays: () => [{ day: '2026-12-25', habits: [] }] },
      './widgetShare': { cheer() {}, sharedPicture: async () => '' },
      './widgetTicks': { readTaps: () => [], tapsTimeline: () => [], withTaps: () => ({}) },
      '../widgets/HabitsWidget': { default: { updateSnapshot: (props) => written.push(props) } },
    },
    // Android stops the timers of an app that isn't in front: these only run when the test says so.
    globals: { setTimeout: (run) => timers.push(run), clearTimeout() {} },
  });
  app.feature('WidgetSync.android').default();
  const settle = () => new Promise((done) => setImmediate(done));
  await settle();
  assert.equal(written.length, 0, 'it waits a little for the next change');
  listeners.forEach((run) => run('background'));
  await settle();
  assert.equal(written.length, 1);
  timers.forEach((run) => run());
  await settle();
  assert.equal(written.length, 1, 'not written again when you come back');
});
