/** Protects the icons of the habits: every ready-made one has its own, no two on a list look the same, and each picture is credited. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const presets = feature('habitPresets');
const icons = feature('habitIcons');
const { iconFor, HABIT_ICONS } = icons;
const { namedIcons } = feature('habitIconMatch');

test('every ready-made habit and every emoji you can pick has an icon', () => {
  const none = [];
  for (const g of presets.HABIT_GROUPS)
    for (const [name, emoji] of g.habits) {
      const i = iconFor({ name, emoji });
      if (!i || !HABIT_ICONS[i]) none.push(name + ' ' + emoji);
    }
  assert.deepEqual(none, []);
  const shown = icons.HABIT_EMOJIS.map((emoji) => iconFor({ name: 'mine', emoji }));
  assert.ok(shown.every((i) => HABIT_ICONS[i]), icons.HABIT_EMOJIS.filter((e, at) => !HABIT_ICONS[shown[at]]).join(' '));
  assert.equal(new Set(shown).size, shown.length, 'each one looks different on the widget');
  assert.equal(shown.length % 4, 0, 'full columns');
  assert.equal(iconFor({ name: 'Creatine', emoji: presets.presetFor('Creatine')[1] }), 'creatine');
  assert.equal(iconFor({ name: 'Creatine', emoji: '📚' }), 'books', 'your own emoji wins');
  assert.equal(iconFor({ name: 'x', emoji: '🦄' }), '');
  assert.equal(iconFor({}), '');
  assert.equal(iconFor({ name: 'Skincare', emoji: '🧴' }, 'pm'), 'sunset');
});

test('the tables name only icons that exist', () => {
  for (const m of readSource('src/features/habitIconMatch.js').matchAll(/(?:\/, |: )'([\w -]+)'/g))
    for (const i of m[1].split(' ')) assert.ok(HABIT_ICONS[i], i);
});

test('no two habits of a list look the same', () => {
  const parts = (n) => (n === presets.SKINCARE ? { parts: 'skincare' } : {});
  let made = 0;
  const nextId = () => 'mk' + String((made += 1)).padStart(6, '0');
  const all = presets.HABIT_GROUPS.flatMap((g) => g.habits).map(([name, emoji, stat]) => ({
    id: nextId(),
    name,
    emoji,
    stat,
    ...parts(name),
  }));
  const allDifferent = (l) => {
    const v = Object.entries(icons.iconsOf(l)).map(([k, i]) => i || l.find((h) => h.id === k).emoji);
    assert.equal(new Set(v).size, v.length, v.filter((x, i) => v.indexOf(x) !== i).join());
    assert.equal(v.length, l.length + 2 * l.filter((h) => h.parts).length);
  };
  allDifferent(all);
  const first = icons.iconsOf(all);
  for (const h of all) assert.equal(first[h.id], iconFor(h), h.name + ' keeps its own');
  const ownHabits = [
    'Call home',
    'Padel',
    'Gym',
    'Ler',
    'Estudar',
    'Boxe',
    'Water',
    'Water 2',
    'Nothing',
    'Nope',
    'Nada',
    'x',
    'y',
    'z',
  ].map((name, i) => ({ id: nextId(), name, emoji: i > 10 ? '🦄' : '💪', stat: ['body', 'mind', 'spirit', 'discipline'][i % 4] }));
  allDifferent(ownHabits);
  allDifferent([...all, ...ownHabits]);
  const chosen = icons.iconsOf(ownHabits);
  assert.equal(chosen[ownHabits[0].id], 'biceps', 'the oldest keeps it');
  assert.equal(chosen[ownHabits[1].id], 'tennis', 'by its name');
  assert.equal(chosen[ownHabits[11].id], '', 'an emoji shows once');
  assert.ok(chosen[ownHabits[12].id]);
  // the order of the list doesn't matter, nor what else about a habit changes
  for (let k = 0; k < 20; k++) {
    const s = [...ownHabits]
      .map((h) => [Math.sin(k * 97 + h.id.charCodeAt(7) * 31 + h.name.length), { ...h, when: 'evening' }])
      .sort((x, y) => x[0] - y[0])
      .map((x) => x[1]);
    assert.deepEqual(icons.iconsOf(s), chosen);
  }
  // a habit added later never takes the first choice of an older one
  const more = [...all.slice(0, 20), { id: nextId(), name: 'Bench', emoji: '🏋️', stat: 'body' }];
  for (const h of all.slice(0, 20)) assert.equal(icons.iconsOf(more)[h.id], first[h.id], h.name);
  assert.equal(icons.iconIn(ownHabits, { name: 'Shower', emoji: '🚿' }), 'shower', 'a suggestion');
});

test('the emoji follows the name while you type it', () => {
  const { emojiFor } = icons;
  for (const [name, emoji] of [['Driving licence', '🚗'], ['Carta de condução', '🚗'], ['Learn piano', '🎹'], ['Violino', '🎻'], ['Bateria', '🥁'], ['Practice guitar', '🎸'], ['Motorbike lessons', '🏍️'], ['Bike', '🚴'], ['Xadrez', '♟️'], ['Dance class', '💃'], ['Save for the trip', '💰'], ['Something', undefined]])
    assert.equal(emojiFor(name), emoji, name);
});

test('suggestions, names in Portuguese and ticks', () => {
  assert.equal(icons.iconIn(undefined, { name: 'Shower', emoji: '🚿' }), 'shower');
  assert.equal(namedIcons('Beber Água')[0], 'drop');
  assert.equal(iconFor({ name: 'Save money', emoji: '✅' }), 'piggy');
  assert.equal(iconFor({ name: 'Import', emoji: '✅' }), 'check');
});

test('every picture has its credit', () => {
  const credits = readSource('assets/habits/CREDITS.md');
  for (const k in HABIT_ICONS) assert.ok(new RegExp('[ ,:]' + k + '( \\(|,|\\n|$)', 'm').test(credits), k + ' has no credit');
});
