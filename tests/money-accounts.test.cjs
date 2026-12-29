/** Protects the account each spend leaves: what the account has follows the spends, never twice, and never against what you typed. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const pay = feature('payFrom');
const { EMPTY_MONEY } = feature('money');
const apps = feature('accountApps');
const wallet = feature('wallet');

const TODAY = '2026-12-29';
const at = (h, m = 0, day = 29) => new Date(2026, 11, day, h, m).getTime();
const now = (h, m) => setNow(new Date(2026, 11, 29, h, m || 0).getTime());
const bank = { id: 'b', name: 'My bank', kind: 'bank', value: 500, at: at(10) };
const card = { id: 'r', name: 'Revolut', kind: 'card', app: 'revolut', value: 100, at: at(10) };
const person = (more = {}) => app.storeWith({ habits: [], completions: {}, quits: [], prefs: {}, money: { ...EMPTY_MONEY, accounts: [bank, card], worth: { '2026-12-01': 600 }, ...more } });
const has = (s, id) => s.state.money.accounts.find((a) => a.id === id).value;

test('a spend leaves its account, and changing or deleting it puts things right', () => {
  now(12);
  const s = person();
  const id = s.do.addSpend(TODAY, 12.5, 'food', { note: 'Lunch', acc: 'r' });
  assert.equal(has(s, 'r'), 87.5);
  assert.equal(s.state.money.worth[TODAY], 587.5, 'the chart follows');
  s.do.updateSpend(id, { note: 'Late lunch' });
  assert.equal(has(s, 'r'), 87.5, 'a name moves no money');
  s.do.updateSpend(id, { amount: 20 });
  assert.equal(has(s, 'r'), 80);
  s.do.updateSpend(id, { acc: 'b' });
  assert.deepEqual([has(s, 'r'), has(s, 'b')], [100, 480]);
  s.do.updateSpend(id, { acc: undefined });
  assert.deepEqual([has(s, 'r'), has(s, 'b')], [100, 500]);
  s.do.updateSpend(id, { acc: 'r' });
  s.do.deleteSpend(id);
  assert.deepEqual([has(s, 'r'), has(s, 'b'), s.state.money.log.length], [100, 500, 0]);
  assert.equal(s.state.money.accounts[1].at, at(10), 'nobody typed it anew');
});

test('what you typed already had what came before it', () => {
  now(12);
  const s = person();
  s.do.addSpend('2026-12-28', 30, 'food', { acc: 'r' });
  assert.equal(has(s, 'r'), 100, 'yesterday, and the number is from today');
  const id = s.do.addSpend(TODAY, 30, 'food', { acc: 'r' });
  assert.equal(has(s, 'r'), 70);
  now(13);
  s.do.updateAccount('r', { value: 65 });
  s.do.deleteSpend(id);
  assert.equal(has(s, 'r'), 65, 'typed after it: that is what it has');
});

test('money received goes in, and a payment heard late counts by its own hour', () => {
  now(12);
  const s = person();
  const id = s.do.addGot({ day: TODAY, amount: 15, note: 'Ana', acc: 'r', back: true });
  assert.equal(has(s, 'r'), 115);
  s.do.updateGot(id, { amount: 10 });
  assert.equal(has(s, 'r'), 110);
  s.do.deleteGot(id);
  assert.equal(has(s, 'r'), 100);
  const { withEntries } = pay;
  const money = withEntries(s.state.money, 'log', [
    { id: 'early', day: TODAY, amount: 5, cat: 'food', acc: 'r', at: at(9) },
    { id: 'late', day: TODAY, amount: 7, cat: 'food', acc: 'r', at: at(11) },
  ]);
  assert.equal(money.accounts[1].value, 93, 'only the one after you typed it');
  assert.equal(withEntries(money, 'log', [{ id: 'late', day: TODAY, amount: 7, acc: 'r', at: at(11) }]).accounts[1].value, 93, 'once');
});

test('an account that updates itself is never touched, and one that is gone leaves the spends', () => {
  now(12);
  const s = person({ accounts: [{ id: 't', name: 'Trading 212', kind: 't212', value: 50, at: at(10) }, card], ways: [{ app: 'mbway', acc: 'r' }], cards: { 'revolut visa': 'r', visa: 't' } });
  s.do.addSpend(TODAY, 10, 'food', { acc: 't' });
  assert.equal(has(s, 't'), 50);
  const id = s.do.addSpend(TODAY, 10, 'food', { acc: 'r' });
  s.do.deleteAccount('r');
  assert.equal(s.state.money.log.length, 2);
  assert.deepEqual(s.state.money.ways, [{ app: 'mbway', acc: null }]);
  assert.deepEqual(s.state.money.cards, { visa: 't' });
  s.do.deleteSpend(id);
  assert.equal(s.state.money.accounts.length, 1);
});

test('the card says which account it was', () => {
  const money = { ...EMPTY_MONEY, accounts: [bank, card, { id: 'k', name: 'Kraken', kind: 'kraken', value: 9 }] };
  assert.equal(pay.accountForCard(money, 'Revolut Visa'), 'r', 'by its name');
  assert.equal(pay.accountForCard(money, 'Cartão Débito'), null, 'nobody knows yet');
  assert.equal(pay.accountForCard(money, ''), null);
  const told = pay.withCard(pay.withCard(money, 'Cartão  Débito', 'b'), '', 'r');
  assert.equal(pay.accountForCard(told, 'cartao debito'), 'b');
  assert.equal(pay.accountForCard(told, undefined), 'r');
  assert.equal(pay.accountForCard(pay.withCard(told, 'Cartão Débito', null), 'Cartão Débito'), null);
  assert.deepEqual(pay.payable(money).map((a) => a.id), ['b', 'r'], 'no coins');
});

test('a spend you type starts with the account of the last one, or of the last with that name', () => {
  const log = [
    { id: '1', day: TODAY, amount: 3, cat: 'food', note: 'Café', acc: 'r' },
    { id: '2', day: TODAY, amount: 3, cat: 'food', acc: 'b' },
    { id: '3', day: TODAY, amount: 3, cat: 'food', note: 'Shop', acc: 'r', src: 'pay' },
  ];
  const money = { ...EMPTY_MONEY, accounts: [bank, card], log };
  assert.equal(pay.usualAccount(money), 'b', 'Apple Pay ones say nothing about cash');
  assert.equal(pay.usualAccount(money, 'cafe'), 'r');
  assert.equal(pay.usualAccount({ ...money, log: [...log, { id: '4', day: TODAY, amount: 1, cat: 'food' }] }), null, 'none, like the last');
  assert.equal(pay.usualAccount({ ...money, accounts: [] }), null);
});

test('a wish bought and taken back gives the money back too', () => {
  now(12);
  const s = person({ wishes: [{ id: 'w', name: 'Shoes', price: 60, added: '2026-11-01', done: null, doneDay: null }] });
  s.do.resolveWish('w', 'bought', TODAY);
  s.do.updateSpend(s.state.money.log[0].id, { acc: 'r' });
  assert.equal(has(s, 'r'), 40);
  s.do.reopenWish('w');
  assert.deepEqual([has(s, 'r'), s.state.money.log.length, s.state.money.wishes[0].done], [100, 0, null]);
});

test('apps by country: every one can be added, once, and the clock picks the country', () => {
  assert.equal(apps.homeCountry('Europe/Lisbon'), 'pt');
  assert.equal(apps.homeCountry('Atlantic/Azores'), 'pt');
  assert.equal(apps.homeCountry('Europe/Rome'), 'it');
  assert.equal(apps.homeCountry('America/New_York'), 'pt');
  const kinds = wallet.ACCOUNT_KINDS.map((k) => k.key);
  for (const c of [...apps.COUNTRIES, { key: 'all', apps: apps.EVERYWHERE }]) {
    assert.equal(new Set(c.apps.map((a) => a.key)).size, c.apps.length, c.key);
    for (const a of c.apps) assert.ok(a.linked ? !a.kind : kinds.includes(a.kind), `${c.key} ${a.key}`);
  }
  assert.equal(apps.COUNTRIES[0].apps[0].name, 'MB WAY');
  assert.equal(wallet.accountInfo(card).color, apps.appInfo('revolut').color);
  assert.equal(wallet.accountInfo(bank).color, wallet.kindInfo('bank').color);
});
