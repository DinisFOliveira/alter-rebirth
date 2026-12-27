/** Protects Android's back key in a sheet with steps: it takes the same step as the arrow, and closes the sheet only from the first one. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { any, createApp } = require('./harness.cjs');

/** The phone with one sheet on screen. back() says what the key did: 'step', or 'close' when nobody in the sheet took it. */
function phone(os) {
  const listeners = [];
  const at = { front: true, steps: 0 };
  const native = {
    Platform: { OS: os, select: (o) => o[os] ?? o.default },
    StyleSheet: { create: (s) => s, hairlineWidth: 1 },
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: (name, run) => (listeners.push(run), { remove() {} }) },
  };
  const app = createApp({
    mocks: {
      'react-native': native,
      'expo-router': { useNavigation: () => ({ isFocused: () => at.front }), useRouter: () => any },
      react: { useEffect: (run) => void run(), useLayoutEffect() {} },
    },
  });
  const back = () => {
    const before = at.steps;
    const taken = [...listeners].reverse().some((run) => run());
    return at.steps > before ? 'step' : taken ? 'nothing' : 'close';
  };
  return { at, back, listeners, title: (props) => app.feature('sheets').SheetTitle({ children: 'Food', ...props }) };
}

test('on a second step, back goes to the first one instead of closing the sheet', () => {
  const p = phone('android');
  p.title({ onBack: () => (p.at.steps += 1) });
  assert.equal(p.back(), 'step');
  // Another sheet came up over this one: the key is that one's.
  p.at.front = false;
  assert.equal(p.back(), 'close');
});

test('on the first step it closes the sheet, and an iPhone has no such key', () => {
  const first = phone('android');
  first.title({});
  assert.equal(first.back(), 'close');
  const iphone = phone('ios');
  iphone.title({ onBack: () => (iphone.at.steps += 1) });
  assert.equal(iphone.listeners.length, 0);
});
