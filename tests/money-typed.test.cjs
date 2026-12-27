/** Protects amounts as people type them (12,5 or 1.250,50) and the link that logs a spend from Shortcuts. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { parseEuros } = feature('money');
const spendLink = feature('spendLink');

test('amounts typed in any style', () => {
  assert.deepEqual(
    ['12', '12,5', '12.50', '1.250', '1,250', '1.250,50', '1,250.50', '€1 250,50', '-30', '-1.250,5', '.5', '5.', '1.234.567'].map((t) =>
      parseEuros(t, -1e7),
    ),
    [12, 12.5, 12.5, 1250, 1250, 1250.5, 1250.5, 1250.5, -30, -1250.5, 0.5, 5, 1234567],
  );
  assert.equal(parseEuros('', 0), null);
  assert.deepEqual(
    ['abc', '--3', '3-', '.', ',', '1e5'].map((t) => parseEuros(t)),
    Array(6).fill(undefined),
  );
  assert.equal(parseEuros('-3'), undefined);
  assert.equal(parseEuros('500', 0, 100), undefined);
  assert.deepEqual(['€4.50', '4,50 €', '1.234,56', '1,234.56', '0.0', '-3', '', 'abc', 'EUR 12', '99999'].map(spendLink.parseAmount), [
    4.5,
    4.5,
    1234.56,
    1234.56,
    null,
    null,
    null,
    null,
    12,
    null,
  ]);
});

test('what a spend link says', () => {
  assert.equal(spendLink.readSpendLink('alterrebirth://today'), null);
  assert.deepEqual(spendLink.readSpendLink('alterrebirth://spend?amount=%E2%82%AC4.50&place=Caf%C3%A9+Central'), {
    amount: 4.5,
    place: 'Café Central',
    foreign: false,
  });
  assert.equal(spendLink.readSpendLink('alterrebirth://spend?amount=$12.00&place=X').foreign, true);
  assert.equal(spendLink.readSpendLink('alterrebirth://spend').amount, null);
  assert.equal(
    spendLink.readSpendLink('alterrebirth:///spend?amount=AMOUNT&place=PLACE').amount,
    null,
    'the words of the recipe, not filled in',
  );
});

test('the same link twice in a moment is one spend', () => {
  const heard = [];
  assert.equal(spendLink.openSpendLink('alterrebirth://spend?amount=3&place=A', 1e6), true);
  const stopListening = spendLink.onSpendLink((s) => heard.push(s));
  assert.equal(heard.length, 1);
  spendLink.openSpendLink('alterrebirth://spend?amount=3&place=A', 1e6 + 5000);
  assert.equal(heard.length, 1);
  spendLink.openSpendLink('alterrebirth://spend?amount=3&place=A', 1e6 + 30000);
  assert.equal(heard.length, 2);
  stopListening();
});
