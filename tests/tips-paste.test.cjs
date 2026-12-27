/** Protects pasting a list of tips: what is a list becomes one tip a line, and what you write yourself is left alone. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const { tipsIn } = createApp().feature('tipsPaste');

test('a list becomes one tip a line, however it is marked', () => {
  const want = [
    { name: 'Cleanser', text: 'Gentle, twice a day' },
    { name: 'Moisturizer', text: 'Right after, on damp skin' },
    { name: 'SPF 50', text: 'Every morning: two fingers' },
  ];
  assert.deepEqual(tipsIn('cleanser: gentle, twice a day\nMoisturizer: right after, on damp skin\nSPF 50: every morning: two fingers'), want);
  assert.deepEqual(tipsIn('- **Cleanser** - gentle, twice a day\n\n- **Moisturizer** – right after, on damp skin\r\n• SPF 50 — every morning: two fingers\n'), want);
  assert.deepEqual(tipsIn('1. Cleanser: gentle, twice a day\n2) Moisturizer: right after, on damp skin\n3. SPF 50: every morning: two fingers'), want);
});

test('a line without a name goes on with the one before', () => {
  assert.deepEqual(tipsIn('Sleep: 8 hours\nEven on weekends.\nWater: 2 litres'), [
    { name: 'Sleep', text: '8 hours\nEven on weekends.' },
    { name: 'Water', text: '2 litres' },
  ]);
});

test('what isn’t a list stays one tip', () => {
  for (const text of ['', null, 'Gentle, twice a day.', 'Morning: cleanser', 'I tried it. It works: use less.\nSecond line', 'Wash at 22:30\nand sleep', 'One\nTwo\nThree']) assert.equal(tipsIn(text), null, String(text));
});

test('long ones are cut like the ones you type', () => {
  const [first] = tipsIn(`Name: ${'a'.repeat(900)}\nOther: b`);
  assert.equal(first.text.length, 600);
  assert.equal(tipsIn(Array.from({ length: 60 }, (_, i) => `Tip ${i}: do it`).join('\n')), null);
});
