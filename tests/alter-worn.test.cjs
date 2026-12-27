/** Protects wearing an alter you have unlocked: only unlocked ones, kept after a relapse, and shown everywhere. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { wornStage } = feature('alter');

test('which one is worn', () => {
  assert.equal(wornStage({}, 4), 4);
  assert.equal(wornStage({ prefs: { alterStage: null }, bestStage: 7 }, 7), 7, 'none equipped: the one of the level');
  assert.equal(wornStage({ prefs: { alterStage: 0 }, bestStage: 7 }, 7), 0, 'the first can be worn');
  assert.equal(wornStage({ prefs: { alterStage: 3 }, bestStage: 7 }, 7), 3);
  assert.equal(wornStage({ prefs: { alterStage: 7 }, bestStage: 7 }, 5), 7, 'after a relapse it stays unlocked');
  assert.equal(wornStage({ prefs: { alterStage: 9 }, bestStage: 7 }, 7), 7, 'a locked one is never worn');
  assert.equal(wornStage({ prefs: { alterStage: '3' } }, 7), 7);
  assert.equal(wornStage({ prefs: { alterStage: -1 } }, 2), 2);
});

test('every page shows the one you wear', () => {
  for (const f of [
    'src/features/AlterCover.js',
    'src/features/screens/AlterScreen.js',
    'src/features/screens/TodayScreen.js',
    'src/features/FocusSheet.js',
    'src/app/index.tsx',
  ])
    assert.ok(/wornStage\(state,/.test(readSource(f)), f + ' shows the one you wear');
});
