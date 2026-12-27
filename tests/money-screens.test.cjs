/** Protects what the pages of Money show and do when you tap: the day's sheet, and the forms of what you have just deleted. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { any, createApp, inRoot, setNow } = require('./harness.cjs');

const today = '2026-12-27';
setNow(today, '15:00');

/** React Native by name, with an Alert that is always told yes. */
const native = { Platform: { OS: 'ios', select: (o) => o.ios ?? o.default }, StyleSheet: { create: (s) => s, flatten: (s) => s, absoluteFill: {}, hairlineWidth: 0.5 }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } };
for (const file of fs.readdirSync(inRoot('src/features')).filter((f) => f.endsWith('.js'))) {
  const names = /import \{([^}]*)\} from 'react-native'/.exec(fs.readFileSync(inRoot(`src/features/${file}`), 'utf8'))?.[1] || '';
  for (const name of names.split(',').map((n) => n.trim().split(' ')[0]).filter(Boolean)) native[name] ??= any;
}
native.Alert = { alert: (title, text, buttons) => buttons.at(-1).onPress() };

/** One page, with a memory of its own: `texts()` is what is written on it and `tap(label)` presses the button with that label. */
function page(file, props, money) {
  const slots = [];
  let at = 0;
  let state;
  const useState = (first) => {
    const i = at;
    at += 1;
    if (!(i in slots)) slots[i] = typeof first === 'function' ? first() : first;
    return [slots[i], (next) => (slots[i] = typeof next === 'function' ? next(slots[i]) : next)];
  };
  const shell = createApp();
  const store = shell.storeWith({ habits: [], completions: {}, quits: [], prefs: {}, money: { ...shell.feature('money').EMPTY_MONEY, ...money } });
  const app = createApp({ mocks: { react: { useState }, 'react-native': native, './store': { useStore: () => ({ ...store.do, state }) }, './now': { useNow: () => new Date() } } });
  const Page = app.feature(file).default;
  const draw = () => {
    at = 0;
    state = store.state;
    const texts = [];
    const buttons = {};
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (typeof node === 'string' || typeof node === 'number') return texts.push(String(node));
      if (!node?.props) return undefined;
      const { type, props: own } = node;
      if (own.accessibilityLabel && own.onPress) buttons[own.accessibilityLabel] = own.onPress;
      if (own.label && own.onPress) buttons[own.label] = own.onPress;
      // A sheet hands its content to a screen of its own: here it is simply written out.
      if (typeof type === 'function' && type !== any && type.name !== 'PageSheet') return walk(type(own));
      walk(own.header);
      return walk(own.children);
    };
    walk({ type: Page, props });
    return { texts: texts.join(''), buttons };
  };
  return { texts: () => draw().texts, tap: (label) => draw().buttons[label](), money: () => store.state.money };
}
const cost = { id: 's', name: 'Music', amount: 12, dayOfMonth: 5, since: '2026-10-01' };

test('cancelling a fixed cost closes its form, so saving it there cannot bring it back', () => {
  const costs = page('FixedCosts', { today }, { subs: [cost, { ...cost, id: 't', name: 'Phone' }] });
  costs.tap('Music, €12, 5 Jan');
  assert.match(costs.texts(), /Save/);
  costs.tap('Cancel Phone');
  assert.match(costs.texts(), /Save/, 'another one leaves it open');
  costs.tap('Cancel Music');
  assert.doesNotMatch(costs.texts(), /Save|Music/);
  assert.equal(costs.money().subs.find((s) => s.id === 's').until, '2026-12-28');
});

test('the sheet of today says what its card says after days with nothing logged', () => {
  const log = [['2026-12-01', 10], ['2026-12-02', 10], [today, 4]].map(([day, amount]) => ({ id: day, day, amount, cat: 'food' }));
  const sheet = page('SpendsSheet', { view: { day: today }, onClose() {} }, { budget: 310, log });
  assert.match(sheet.texts(), /of €10 today has/);
});
