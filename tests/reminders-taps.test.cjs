/** Protects what a tapped notification opens: the right page, once, also when the tap is what opened the app. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource, fakeNotifications } = require('./harness.cjs');

/** The app, opened by a tap on `first` (or by hand: null). */
const openedBy = (first) => {
  let heard = null;
  let cleared = 0;
  const module = {
    ...fakeNotifications().module,
    addNotificationResponseReceivedListener: (f) => {
      heard = f;
    },
    getLastNotificationResponse: () => first,
    clearLastNotificationResponse: () => {
      cleared++;
    },
  };
  const app = createApp({ mocks: { 'expo-notifications': module } });
  app.feature('reminders');
  return { L: app.feature('links'), C: app.feature('remindersConfig'), tap: (x) => heard(x), cleared: () => cleared };
};
const tapOn = (id, date, data) => ({ notification: { date, request: { identifier: id, content: { data } } } });
let phone;
test('a tap that opened the app, and taps while it runs', () => {
  phone = openedBy(tapOn('x', 1, { open: 'weigh', day: '2026-12-23' }));
  assert.equal(phone.L.waitingTab(), 'train');
  assert.equal(phone.cleared(), 1);
  assert.ok(phone.L.justTapped());
  const heard = [];
  phone.tap(tapOn('x', 1, { open: 'weigh' }));
  phone.L.onTap('shell', (x, d) => heard.push('shell ' + x + ' ' + d));
  phone.L.onTap('diary', (x) => heard.push('diary ' + x));
  assert.deepEqual(heard, ['shell weigh 2026-12-23', 'diary weigh']);
  // one while it runs; the same one twice counts once; an old one without data goes nowhere
  phone.tap(tapOn('y', 2, { open: 'review', day: '2026-12-22' }));
  phone.tap(tapOn('y', 2, { open: 'review', day: '2026-12-22' }));
  phone.tap(tapOn('z', 3, { rest: true }));
  phone.tap(tapOn('w', 4, undefined));
  phone.tap(null);
  assert.deepEqual(heard.slice(2), ['shell review 2026-12-22']);
});

test('every notification leads somewhere', () => {
  phone = openedBy(null);
  assert.equal(phone.L.waitingTab(), null);
  assert.ok(!phone.L.justTapped());
  for (const r of phone.C.REMINDERS) assert.ok(phone.L.tabFor(r.open), r.key + ' leads nowhere');
  const source = readSource('src/features/reminders.js');
  const pages = [...source.matchAll(/open: '([a-z]+)'/g)].map((m) => m[1]);
  assert.ok(pages.length >= 8, 'opens ' + pages.length);
  pages.forEach((o) => assert.ok(phone.L.tabFor(o), o));
  assert.equal(
    (source.match(/scheduleNotificationAsync\(/g) || []).length,
    (source.match(/data: \{/g) || []).length,
    'every notification leads somewhere',
  );
  assert.ok(phone.L.openWidgetLink('alterrebirth://widget/scan'));
  assert.ok(!phone.L.openWidgetLink('alterrebirth://spend?amount=3'));
});
