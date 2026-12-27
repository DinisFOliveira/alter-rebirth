/** Protects what the app asks servers for by itself: only while it is on screen, and not when the data is still fresh. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { readSource } = require('./harness.cjs');

test('it asks when the app is on screen and the data is old', () => {
  let source = readSource('src/features/useLive.js')
    .replace(/^import .*$/gm, '')
    .replace('export function', 'function');
  const liveData = (state, at) => {
    let asked = 0;
    let cb;
    const AppState = {
      currentState: state,
      addEventListener: (_, f) => {
        cb = f;
        return { remove() {} };
      },
    };
    const effects = [];
    new Function('useState', 'useEffect', 'useRef', 'AppState', source + ';return useLive')(
      (v) => [v, () => {}],
      (f) => effects.push(f),
      (v) => ({ current: v }),
      AppState,
    )(at, 1000, async () => {
      asked++;
    });
    effects.forEach((f) => f());
    return {
      asked: () => asked,
      go: (s) => {
        AppState.currentState = s;
        cb && cb(s);
      },
    };
  };
  const fiveSecondsAgo = Date.now() - 5000;
  let live = liveData('active', fiveSecondsAgo);
  assert.equal(live.asked(), 1);
  live = liveData('background', fiveSecondsAgo);
  assert.equal(live.asked(), 0, 'asleep');
  live.go('inactive');
  assert.equal(live.asked(), 0);
  live.go('active');
  assert.equal(live.asked(), 1, 'back');
  live = liveData('active', Date.now());
  assert.equal(live.asked(), 0, 'fresh');
  live = liveData('active', Date.now() + 864e5);
  assert.equal(live.asked(), 1, 'answered while the clock was a day ahead');
  live = liveData('active', null);
  assert.equal(live.asked(), 0);
});
