/** Protects the money widget: every cent adds up, what is old says so, hidden amounts never reach it, and iOS can draw it at every size. */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const { createApp, setNow, hasFile, inRoot } = require('./harness.cjs');

if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const { draw, eachView, widgetOf, wordsOf } = require('./widget-engine.cjs');
const app = createApp();
const { feature, store } = app;
const widgetData = feature('widgetData');
const money = feature('money');
const wallet = feature('wallet');
const today = '2026-12-25';
setNow(today, '13:05');

const timeAt = (y, m, d, h, min) => new Date(y, m - 1, d, h, min).getTime();
const now = timeAt(2026, 12, 25, 9, 12);
const account = (kind, value, when = now, x = {}) => ({
  id: `${kind}-${value}`,
  name: x.name || wallet.kindInfo(kind).label,
  kind,
  value,
  at: when,
  ...x,
});
const plainOnly = (v, p = 'props') => {
  assert.ok(v !== null && v !== undefined, p);
  if (typeof v === 'number') assert.ok(Number.isFinite(v), p);
  if (typeof v === 'object') for (const [k, x] of Object.entries(v)) plainOnly(x, `${p}.${k}`);
};
const person = (accounts, more = {}, prefs = {}) => ({
  money: { ...money.EMPTY_MONEY, accounts, worth: { '2026-11-25': 1000, [today]: wallet.walletTotal({ accounts }) }, ...more },
  prefs,
});
const sixAccounts = [
  account('bank', 1820.4),
  account('t212', 2410.18),
  account('kraken', 268.4),
  account('tangem', 512.77),
  account('card', 97.82),
  account('cash', 40, timeAt(2026, 12, 3, 20, 0)),
];
const nineAccounts = [
  ...sixAccounts,
  account('savings', 2650, timeAt(2026, 11, 30, 8, 0)),
  account('broker', 1322.18),
  account('crypto', 80.05),
];
const cents = (s) => Math.round(Number(s.replace(/[€,]/g, '')) * 100);
const demo = feature('demo').demoState(store.migrate, 1, new Date(), 7);
{
  const shown = widgetData.walletProps(demo, today);
  plainOnly(shown);
  assert.equal(shown.rows.length, 5);
}
assert.ok(widgetData.moneyProps(demo, today).title, 'the watch still has its safe to spend');
test('what the app hands over: names, sums, ages', () => {
  {
    const shown = widgetData.walletProps(person(sixAccounts), today);
    plainOnly(shown);
    assert.deepEqual(
      shown.rows.map((r) => r.name),
      ['Trading 212', 'Bank account', 'Tangem', 'Kraken', 'Digital card', 'Cash'],
    );
    assert.equal(shown.total + shown.cents, '€5,149.57');
    assert.equal(
      shown.rows.reduce((n, r) => n + cents(r.amount), 0),
      cents(shown.total + shown.cents),
    );
    shown.rows.forEach((_, i) =>
      assert.equal(
        cents(shown.rest[i]),
        shown.rows.slice(i).reduce((n, r) => n + cents(r.amount), 0),
      ),
    );
    assert.ok(Math.abs(shown.rows.reduce((n, r) => n + r.part, 0) - 1) < 1e-9);
    assert.equal(shown.asOf, '09:12');
    assert.deepEqual(
      shown.rows.map((r) => r.age),
      ['', '', '', '', '', '3 Dec'],
    );
    assert.equal(shown.rows[5].old, true);
    // Midnight passes without opening the app, and then nobody opens it for a month.
    assert.equal(widgetData.walletProps(person(sixAccounts), '2026-12-26').asOf, 'yesterday');
    assert.equal(widgetData.walletProps(person(sixAccounts), '2026-12-27').asOf, '25 Dec');
    assert.match(shown.change, /^↑ €4,149\.57 since 25 Nov$/);
    assert.equal(shown.up, true);
    // Money that was there all along isn't money made.
    assert.equal(widgetData.walletProps(person(sixAccounts, { told: { [today]: 4149.57 } }), today).change, '');
    assert.match(widgetData.walletProps(person([account('bank', 900)]), today).change, /^↓ €100 since/);
    assert.equal(
      widgetData.walletProps(person(sixAccounts, { worth: { [today]: 5149.57 } }), today).change,
      '',
      'the first day there is nothing to compare',
    );
  }
});

test('hidden amounts never reach the widget', () => {
  {
    const shown = widgetData.walletProps(person(sixAccounts, {}, { hideMoney: true }), today);
    plainOnly(shown);
    assert.ok(!/\d{2},|€/.test(JSON.stringify(shown)), 'no amount goes to the widget when they are hidden');
    assert.equal(shown.change, '');
    if ('hidden' in shown) assert.equal(shown.hidden, true);
    assert.equal(
      widgetData.walletProps(person(sixAccounts, {}, { hideMoney: true }), today, true).total.startsWith('€'),
      true,
      'shown with Face ID',
    );
    assert.equal(shown.rows[0].part > 0, true);
  }
});

test('other currencies, made-up accounts and nothing at all', () => {
  {
    const shown = widgetData.walletProps(
      person([
        account('t212', 5000, now, { demo: true }),
        account('bank', 100),
        account('broker', 1250.4, now, { currency: 'GBP', name: 'London' }),
      ]),
      today,
    );
    assert.deepEqual(
      shown.rows.map((r) => [r.name, r.amount, r.part]),
      [
        ['Bank account', '€100', 1],
        ['London', '1,250.40 GBP', 0],
      ],
    );
    assert.equal(shown.total, '€100');
    assert.equal(shown.cents, '');
    for (const s of [
      { money: { ...money.EMPTY_MONEY } },
      person([]),
      store.makeDefaultState(),
      person([account('t212', 5000, now, { demo: true })]),
    ]) {
      const shown = widgetData.walletProps(s, today);
      plainOnly(shown);
      assert.equal(shown.rows.length, 0);
      assert.equal(shown.asOf, '');
    }
    plainOnly(widgetData.walletProps(person([account('bank', 0), account('cash', 0)]), today));
    plainOnly(widgetData.walletProps(person([account('bank', undefined, undefined)]), today));
    plainOnly(widgetData.walletProps(person([account('card', -20), account('bank', 50)]), today));
  }
});

test('iOS can draw it at every size, and the rows add up', () => {
  const widget = widgetOf('MoneyWidget');
  assert.equal(widget.name, 'MoneyWidget', 'the same kind, so a widget already on the Home Screen becomes this one');
  assert.equal(typeof widget.layout, 'string');
  const swift = fs.readFileSync(inRoot('node_modules/expo-widgets/ios/Widgets/ViewRenderer.swift'), 'utf8');
  const cases = {
    empty: widget.props,
    one: widgetData.walletProps(person([account('bank', 1820.4)]), today),
    four: widgetData.walletProps(person(sixAccounts.slice(0, 4)), today),
    six: widgetData.walletProps(person(sixAccounts), today),
    nine: widgetData.walletProps(person(nineAccounts), '2026-12-26'),
    twelve: widgetData.walletProps(
      person([
        ...nineAccounts,
        account('cash', 12, now, { name: 'Coins' }),
        account('card', 33.1, now, { name: 'Other card' }),
        account('bank', 5, now, { name: 'Old bank' }),
      ]),
      today,
    ),
    hidden: widgetData.walletProps(person(sixAccounts, {}, { hideMoney: true }), today),
    old: widgetData.moneyProps(demo, today),
    nothing: {},
  };
  for (const [name, props] of Object.entries(cases))
    for (const family of ['systemLarge', 'systemMedium', 'systemSmall'])
      for (const mode of ['fullColor', 'accented']) {
        const tree = draw(widget.layout, props, { widgetFamily: family, widgetRenderingMode: mode });
        eachView(tree, ({ type }) => assert.ok(swift.includes(`case "${type}"`), `iOS can draw ${type}`));
        const words = wordsOf(tree);
        assert.ok(words.length, name);
        assert.ok(!words.some((x) => /undefined|null|NaN|\[object/.test(x)), `${name} ${words}`);
        let bars = 0;
        eachView(tree, (n) => {
          if (n.type === 'CapsuleView') bars += 1;
        });
        assert.equal(
          bars,
          mode === 'fullColor' && (props.rows || []).filter((r) => r.part > 0).length > 1 ? 1 : 0,
          `${name} ${family} ${mode} bar`,
        );
        const room = { systemLarge: 8, systemMedium: 4, systemSmall: 3 }[family];
        const rows = props.rows || [];
        if (rows.length > room) {
          assert.ok(words.includes(`${rows.length - room + 1} others`));
          if (name !== 'hidden') {
            const got = words.slice(-1)[0];
            const seen = rows.slice(0, room - 1).reduce((n, r) => n + cents(r.amount), 0);
            const off = Math.abs(seen + cents(got) - cents(props.total + props.cents));
            assert.ok(family === 'systemSmall' ? off < 100 : off === 0, `${name} ${family} adds up`);
          }
        } else if (rows.length) assert.ok(!words.some((x) => /others/.test(x)));
        if (!rows.length) assert.ok(words.includes('Tap to add an account'));
      }
});

test('the middle one has no cents, there is no room; the big one does', () => {
  const { layout } = widgetOf('MoneyWidget');
  const props = widgetData.walletProps(person([account('bank', 1820.4)]), today);
  assert.equal(props.cents, '.40');
  const cents = (widgetFamily) => wordsOf(draw(layout, props, { widgetFamily })).includes('.40');
  assert.deepEqual([cents('systemLarge'), cents('systemMedium')], [true, false]);
});
