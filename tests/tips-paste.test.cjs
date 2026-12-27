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
  assert.equal(tipsIn(Array.from({ length: 120 }, (_, i) => `Tip ${i}: do it`).join('\n')), null);
});

test('a list without names takes them from what each line says first', () => {
  assert.deepEqual(tipsIn('- drink water\n- Use sunscreen every single morning, even in winter and when it is cloudy outside.\n✅ Sleep 8 hours.'), [
    { name: 'Drink water', text: '' },
    { name: 'Use sunscreen every single morning', text: 'Even in winter and when it is cloudy outside.' },
    { name: 'Sleep 8 hours', text: '' },
  ]);
  const long = 'Wash your pillowcase at least once a week and turn it around every other night';
  const [, last] = tipsIn(`1. Ice\n2. ${long}`);
  assert.equal(last.text, long);
  assert.ok(last.name.length <= 60 && last.name.endsWith('…') && long.startsWith(last.name.slice(0, -1)));
});

test('titles put what is under them in its part of the page, and what is further in goes with the line above', () => {
  const parts = ['Morning', 'Night', 'Leave out'];
  const text = '# My routine\nAM routine:\n- Cleanser\n  - gentle one\n  - lukewarm water\n- SPF: two fingers\n\nPM\n- Retinoid: twice a week\n\nExtras:\n- Lip balm';
  assert.deepEqual(tipsIn(text, parts), [
    { name: 'Cleanser', text: 'gentle one\nlukewarm water', part: 'Morning' },
    { name: 'SPF', text: 'Two fingers', part: 'Morning' },
    { name: 'Retinoid', text: 'Twice a week', part: 'Night' },
    { name: 'Lip balm', text: '' },
  ]);
  assert.deepEqual(
    tipsIn('AM\ncleanser\nspf\nPM\ncleanser\nretinol', parts).map((t) => `${t.part} ${t.name}`),
    ['Morning Cleanser', 'Morning Spf', 'Night Cleanser', 'Night Retinol']
  );
  // A page without those parts keeps the list and drops the titles.
  assert.deepEqual(tipsIn('AM:\n- Water\n- Creatine').map((t) => t.name), ['Water', 'Creatine']);
});

test('a name on a line of its own, and what it is on the next', () => {
  assert.deepEqual(tipsIn('Cleanser:\ngentle, twice a day\nMoisturizer:\n  - on damp skin\n  - right after'), [
    { name: 'Cleanser', text: 'Gentle, twice a day' },
    { name: 'Moisturizer', text: 'On damp skin\nright after' },
  ]);
});

test('the line over a list is its title, and more than one is a text', () => {
  assert.deepEqual(tipsIn('My guide\n\n1. Skin\nWash twice a day. Use SPF.\n2. Hair\nCut every 4 weeks'), [
    { name: 'Skin', text: 'Wash twice a day. Use SPF.' },
    { name: 'Hair', text: 'Cut every 4 weeks' },
  ]);
  assert.equal(tipsIn('I tried this\nand it went well\n- once\n- twice'), null);
});
