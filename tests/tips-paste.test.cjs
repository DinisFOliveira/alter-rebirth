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

test('a long one is kept whole, and a hundred lines are too many', () => {
  const [first] = tipsIn(`Name: ${'a'.repeat(900)}\nOther: b`);
  assert.equal(first.text.length, 900);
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

const SKIN = ['Morning', 'Night', 'Going further', 'Leave out'];
/** As short lines: "Name: text @part". */
const short = (text, parts) => tipsIn(text, parts)?.map((t) => `${t.name}${t.text ? `: ${t.text}` : ''}${t.part ? ` @${t.part}` : ''}`) ?? null;

test('numbers, letters, steps and boxes, however they are typed', () => {
  const want = ['Cleanser', 'Moisturizer', 'SPF 50'];
  for (const marks of [['1.', '2.', '3.'], ['1 - ', '2 - ', '3 - '], ['1º ', '2º ', '3º '], ['1️⃣ ', '2️⃣ ', '3️⃣ '], ['#1: ', '#2: ', '#3: '], ['a) ', 'b) ', 'c) '], ['Step 1: ', 'Step 2: ', 'Step 3: '], ['-', '-', '-'], ['- [ ] ', '- [x] ', '- [ ] '], ['>', '>', '>'], ['● ', '● ', '● ']]) {
    assert.deepEqual(short(want.map((w, i) => marks[i] + w).join('\n')), want, marks[0]);
  }
  assert.deepEqual(short('For better skin: 1. Sleep 8 hours 2. Drink water 3. Use SPF'), ['For better skin', 'Sleep 8 hours', 'Drink water', 'Use SPF'].slice(1));
  assert.deepEqual(short('• Sleep • Water • Gym'), ['Sleep', 'Water', 'Gym']);
});

test('a forum post: the first sentence is the name, and the goodbye is left out', () => {
  assert.deepEqual(short("Here's what worked for me:\n\n1. Sleep 8 hours. Nothing else matters if you don't.\n2. Lift 3x a week - compounds first.\n3. Sunscreen every day!! I can't stress this enough.\n\nHope this helps"), ['Sleep 8 hours: Nothing else matters if you don\'t.', 'Lift 3x a week: Compounds first.', "Sunscreen every day: I can't stress this enough."]);
});

test('bold and headings with text under them are names', () => {
  assert.deepEqual(short('**Cleanser**\nA gentle one.\n\n**Moisturizer**\nOn damp skin.'), ['Cleanser: A gentle one.', 'Moisturizer: On damp skin.']);
  const sleep = ['Sleep: 8 hours\nDark room', 'Water: 2 L', 'Creatine'];
  assert.deepEqual(short('### 1. Sleep\n- 8 hours\n- Dark room\n\n### 2. Water\n- 2 L\n\n### Extra\n- Creatine'), sleep);
  assert.deepEqual(short('1. **Sleep**\n- 8 hours\n- Dark room\n2. **Water**\n- 2 L\nExtras:\n- Creatine'), sleep);
  assert.deepEqual(short('* **Tretinoin** (0.025%) - twice a week\n* *SPF* : every morning'), ['Tretinoin (0.025%): Twice a week', 'SPF: Every morning']);
});

test('headings in capitals are names in normal letters', () => {
  assert.deepEqual(short('SLEEP\n8 hours, same time.\n\nVITAMIN D\nIn winter.\n\nSPF 50\nEvery morning.'), ['Sleep: 8 hours, same time.', 'Vitamin D: In winter.', 'SPF 50: Every morning.']);
  assert.deepEqual(short('SKINCARE\n- Cleanser\n\nHAIR\n- Shampoo'), ['Cleanser', 'Shampoo']);
  assert.deepEqual(short('Skin\n- Cleanser\n- SPF\n\nHair\n- Shampoo'), ['Cleanser', 'SPF', 'Shampoo']);
});

test('emojis are bullets, and arrows and hours don’t break a name', () => {
  assert.deepEqual(short('🔥 Sleep 8 hours\n💧 Water: 2 litres\n☀️ SPF'), ['Sleep 8 hours', 'Water: 2 litres', 'SPF']);
  assert.deepEqual(short('🌞 Morning\n- SPF\n🌙 Night\n- Retinol', SKIN), ['SPF @Morning', 'Retinol @Night']);
  assert.deepEqual(short('Protein -> 1.6 g per kg\nCreatine = 5 g\n- Up at 6:30 - no snooze\n- Study: https://example.com'), ['Protein: 1.6 g per kg', 'Creatine: 5 g', 'Up at 6:30: No snooze', 'Study: https://example.com']);
});

test('a list in Portuguese finds the morning and the night', () => {
  const list = 'Rotina da manhã:\n1º Gel de limpeza\n2º Protetor solar: dois dedos\n\nNoite\n1º Retinol: 2x por semana';
  assert.deepEqual(short(list, SKIN), ['Gel de limpeza @Morning', 'Protetor solar: Dois dedos @Morning', 'Retinol: 2x por semana @Night']);
  assert.deepEqual(short(list), ['Gel de limpeza', 'Protetor solar: Dois dedos', 'Retinol: 2x por semana']);
});

test('what a list says not to do never looks like something to do', () => {
  assert.deepEqual(short("Do:\n- Sleep\nDon't:\n- Smoke\n- Never pick your skin", SKIN), ['Sleep', 'Smoke @Leave out', 'Never pick your skin @Leave out']);
  assert.deepEqual(short('Evitar:\n- Açúcar\n- Álcool'), ['❌ Açúcar', '❌ Álcool']);
  assert.deepEqual(short('✅ Sleep\n❌ Smoking\n🚫 No sugar', SKIN), ['Sleep', 'Smoking @Leave out', 'No sugar']);
});

test('a wall of text and a note of your own stay one tip', () => {
  for (const text of ['Basically I slept 8 hours every night, then I started using a cleanser and a moisturizer, and after 3 months my skin cleared: it was mostly the milk. Then I lifted and my jaw came out.', 'Got 8h of sleep.\nFelt great - no coffee needed.', 'Drink more. Water 2.5 l a day', 'Use 2 fingers - face and neck\nthen wait']) assert.equal(tipsIn(text, SKIN), null, text);
});

test('nothing pasted is lost inside another tip, and a line with a dot in it is not a list', () => {
  assert.deepEqual(short('1. Sleep\n2. Water\n\n- Creatine\n- Zinc'), ['Sleep', 'Water', 'Creatine', 'Zinc']);
  assert.deepEqual(short('1. Sleep\n\n- 8 hours\n\n2. Water\n\n- 2 l'), ['Sleep: 8 hours', 'Water: 2 l']);
  assert.equal(short('Eggs • Milk • Bread'), null);
  assert.deepEqual(short('r/Skincare • 3h ago\n- Cleanser\n- SPF'), ['Cleanser', 'SPF']);
  assert.deepEqual(short('My day: • Sleep • Water'), ['Sleep', 'Water']);
  assert.deepEqual(short('- Use approx. 2 fingers of sunscreen\n- Water'), ['Use approx. 2 fingers of sunscreen', 'Water']);
});
