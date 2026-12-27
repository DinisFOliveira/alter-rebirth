/** Protects blurred money: Face ID shows it, here while you stay and on the widget for two minutes. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, needs, readSource } = require('./harness.cjs');

const make = ({ os = 'ios', go = false, level = 3, answer = { success: true }, state = 'active', boom = false } = {}) => {
  const phone = {
    asked: 0,
    subs: new Set(),
    app: {
      currentState: state,
      addEventListener: (_, f) => {
        phone.subs.add(f);
        return { remove: () => phone.subs.delete(f) };
      },
    },
    to(s) {
      phone.app.currentState = s;
      [...phone.subs].forEach((f) => f(s));
    },
    snap: null,
  };
  let now = 1e12;
  phone.tick = (ms) => {
    now += ms;
  };
  const clock = new Proxy(Date, { get: (t, k) => (k === 'now' ? () => now : t[k]) });
  const mocks = {
    'react-native': { AppState: phone.app, Platform: { OS: os } },
    expo: { isRunningInExpoGo: () => go },
    'expo-local-authentication': {
      SecurityLevel: { NONE: 0 },
      getEnrolledLevelAsync: async () => level,
      authenticateAsync: async (o) => {
        phone.asked += 1;
        phone.said = o;
        if (boom) throw new Error('x');
        return answer;
      },
    },
  };
  const react = {
    useSyncExternalStore: (sub, get) => {
      phone.sub = sub;
      return get();
    },
  };
  phone.lock = createApp({ mocks, react, globals: { Date: clock } }).feature('moneyLock');
  phone.shown = () => phone.lock.useMoneyShown();
  phone.now = () => now;
  return phone;
};

let phone;
test('Face ID shows it while you stay, and two minutes after you leave', async () => {
  phone = make();
  assert.equal(phone.shown(), 0);
  assert.equal(await phone.lock.showMoney(), true);
  assert.equal(phone.asked, 1);
  assert.equal(phone.shown(), phone.now() + 120000);
  assert.ok(phone.said.promptMessage && !phone.said.disableDeviceFallback, 'the passcode works too');
  // Face ID itself makes the app inactive and active again: that hides nothing. Nor does staying for long.
  phone.to('inactive');
  phone.to('active');
  assert.ok(phone.shown());
  phone.tick(10 * 60000);
  assert.ok(phone.shown());
  // away and back after the two minutes: blurred
  phone.to('background');
  phone.to('active');
  assert.equal(phone.shown(), 0);
  // back within them: still shown; the eye hides at once
  await phone.lock.showMoney();
  phone.to('background');
  phone.tick(60000);
  phone.to('active');
  assert.ok(phone.shown());
  phone.lock.hideMoney();
  assert.equal(phone.shown(), 0);
});

test('a no keeps it blurred, and it can be asked again', async () => {
  for (const o of [{ answer: { success: false, error: 'user_cancel' } }, { boom: true }]) {
    phone = make(o);
    assert.equal(await phone.lock.showMoney(), false);
    assert.equal(phone.shown(), 0);
    await phone.lock.showMoney();
    assert.equal(phone.asked, 2);
  }
});

test('it asks once, on screen, and only where there is something to ask with', async () => {
  phone = make();
  await Promise.all([phone.lock.showMoney(), phone.lock.showMoney()]);
  assert.equal(phone.asked, 1);
  // the app still arriving from the widget's tap: waits until it is on screen
  phone = make({ state: 'inactive' });
  const answer = phone.lock.showMoney();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(phone.asked, 0);
  phone.to('active');
  assert.equal(await answer, true);
  assert.equal(phone.asked, 1);
  // nothing to ask with
  for (const o of [{ os: 'web' }, { go: true }, { level: 0 }]) {
    phone = make(o);
    assert.equal(await phone.lock.showMoney(), true);
    assert.equal(phone.asked, 0);
  }
  // whoever listens hears it
  phone = make();
  phone.shown();
  let heard = 0;
  const stop = phone.sub(() => {
    heard += 1;
  });
  await phone.lock.showMoney();
  phone.lock.hideMoney();
  phone.lock.hideMoney();
  assert.equal(heard, 2);
  stop();
});

test("the widget's tap leads to Money, and iOS is told why Face ID is asked", needs('src/widgets/MoneyWidget.tsx'), () => {
  const links = readSource('src/features/links.js');
  assert.ok(/\['unblur', 'money'\]/.test(links));
  assert.ok(/action === 'unblur'/.test(readSource('src/app/index.tsx')));
  const app = JSON.parse(readSource('app.json')).expo;
  assert.ok(
    app.plugins.some((x) => Array.isArray(x) && x[0] === 'expo-local-authentication' && x[1].faceIDPermission),
    'iOS closes an app that asks for Face ID without saying why',
  );
  const widget = readSource('src/widgets/MoneyWidget.tsx');
  assert.ok(widget.includes('alterrebirth://widget/unblur'));
});

test('the widget goes back to blurred after two minutes, also over midnight', needs('src/features/WidgetSync.ios.js'), () => {
  const widgetSync = readSource('src/features/WidgetSync.ios.js');
  const body = /const blurs = new Date[\s\S]*?\}\)\)\);\n/.exec(widgetSync)[0];
  const timeline = (now, until) => {
    let out;
    new Function('now', 'days', 'shownUntil', 'MoneyWidget', 'walletProps', 'state', 'dayKey', body)(
      now,
      [1, 2].map((n) => new Date(2026, 11, 25 + n)),
      until,
      {
        updateTimeline: (x) => {
          out = x;
        },
      },
      (s, d, shown) => ({ d, shown }),
      {},
      (d) => d.getDate(),
    );
    return out;
  };
  const afternoon = new Date(2026, 11, 25, 16, 0);
  const beforeMidnight = new Date(2026, 11, 25, 23, 59, 30);
  assert.deepEqual(
    timeline(afternoon, 0).map((e) => [+e.date, e.props.shown]),
    [
      [+afternoon, false],
      [+new Date(2026, 11, 26), false],
      [+new Date(2026, 11, 27), false],
    ],
  );
  assert.deepEqual(
    timeline(afternoon, +afternoon + 120000).map((e) => [+e.date, e.props.shown]),
    [
      [+afternoon, true],
      [+afternoon + 120000, false],
      [+new Date(2026, 11, 26), false],
      [+new Date(2026, 11, 27), false],
    ],
  );
  assert.deepEqual(
    timeline(beforeMidnight, +beforeMidnight + 120000).map((e) => [e.props.d, e.props.shown]),
    [
      [25, true],
      [26, true],
      [26, false],
      [27, false],
    ],
    'over midnight',
  );
  assert.deepEqual(
    timeline(afternoon, +afternoon - 1).map((e) => e.props.shown),
    [false, false, false],
  );
});
