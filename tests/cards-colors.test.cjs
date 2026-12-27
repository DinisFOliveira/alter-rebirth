/** Protects the monthly cards, the colours of each level (always readable), the sky and the savings jar. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, bestTime } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const cards = feature('cardRules');
const theme = feature('theme');
const alter = feature('alter');
const { shiftDay } = dates;
const today = '2026-12-23';
setNow(today);
const full = fullState(app);
const ago = (n) => shiftDay(today, -n);
const habits = full.habits;

const date = (m, n) => '2026-' + String(m).padStart(2, '0') + '-' + String(n).padStart(2, '0');
const withPerfect = (perfectOf, extra = {}) => {
  const card = {};
  for (const [m, last, whole] of perfectOf) for (let i = 1; i <= last; i++) card[date(m, i)] = i <= whole ? ['a', 'b'] : ['a'];
  return store.migrate({
    ...full,
    habits: habits,
    archivedHabits: [],
    completions: card,
    journal: {},
    training: { sessions: {} },
    nutrition: { ...full.nutrition, diary: {} },
    focus: {},
    focusTime: {},
    vacations: [],
    badDays: {},
    program: {
      ...full.program,
      startDay: date(perfectOf[0][0], 1),
      judgeFrom: date(perfectOf[0][0], 1),
      planCore: false,
      coreIds: ['a', 'b'],
      coreHistory: [{ from: date(perfectOf[0][0], 1), ids: ['a', 'b'] }],
      xpRules: [{ from: '2026-01-01', key: 'fair' }],
    },
    ...extra,
  });
};
const luminance = (x) => {
  const card = [1, 3, 5].map((i) => {
    const v = parseInt(x.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * card[0] + 0.7152 * card[1] + 0.0722 * card[2];
};
const contrast = (x, y) => {
  const p = luminance(x);
  const q = luminance(y);
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
};
test('one card for each finished month, rarer with more perfect days', () => {
  {
    const person = withPerfect([
      [8, 31, 31],
      [9, 30, 22],
      [10, 31, 15],
      [11, 30, 3],
      [12, 22, 22],
    ]);
    const given = cards.monthCards(person, '2026-12-23');
    assert.deepEqual(
      given.map((c) => [c.month, c.tier.key, c.perfect, c.counted, c.no]),
      [
        ['2026-08', 'legendary', 31, 31, 1],
        ['2026-09', 'epic', 22, 30, 2],
        ['2026-10', 'rare', 15, 31, 3],
        ['2026-11', 'common', 3, 30, 4],
      ],
    );
    assert.equal(cards.monthCards(person, '2026-12-24'), given, 'kept for the month');
    assert.equal(cards.monthCards(person, '2027-01-01').length, 5);
    // a card shows the level of the time, not today's
    const progression = feature('progression');
    assert.equal(given[0].level, progression.progression(person, '2026-08-31').level);
    assert.equal(given[0].stage, alter.stageIndexFor(given[0].level));
    // the banner: the first ten days, until it is turned over
    assert.equal(cards.newCard(person, '2026-12-01').month, '2026-11');
    assert.equal(cards.newCard(person, '2026-12-10').month, '2026-11');
    assert.equal(cards.newCard(person, '2026-12-11'), null);
    assert.equal(cards.newCard({ ...person, prefs: { ...person.prefs, cardSeen: '2026-11' } }, '2026-12-02'), null);
    assert.equal(cards.newCard({ ...person, prefs: { ...person.prefs, cardSeen: '2026-10' } }, '2026-12-02').month, '2026-11');
  }
});

test('a month begun halfway, days away, and nobody new gets one', () => {
  {
    const person = withPerfect([
      [10, 31, 31],
      [12, 20, 20],
    ]);
    person.program.startDay = '2026-10-20';
    const card = cards.monthCards(person, '2026-12-23');
    assert.deepEqual(
      card.map((x) => [x.month, x.perfect, x.counted]),
      [['2026-10', 12, 12]],
    );
    assert.equal(cards.newCard(person, '2026-12-02'), null);
  }
  {
    const person = withPerfect([[11, 30, 20]], { vacations: [{ from: date(11, 21), to: date(11, 30) }] });
    const card = cards.monthCards(person, '2026-12-23')[0];
    assert.deepEqual([card.perfect, card.counted, card.tier.key], [20, 20, 'legendary']);
  }
  assert.deepEqual(cards.monthCards(store.migrate(store.makeDefaultState()), dates.dayKey()), []);
});

test('what a card says', () => {
  {
    const month = { counted: 30, perfect: 1, workouts: 1, records: 1, focus: 90, reviews: 1, food: 0, ticks: 40 };
    assert.deepEqual(cards.cardLines(month), ['1 of 30 days perfect', '1 workout · 1 record', '2 hours of focus', '1 day reviewed']);
    assert.deepEqual(cards.cardLines({ ...month, workouts: 0, focus: 10, reviews: 0, ticks: 1 }), [
      '1 of 30 days perfect',
      '1 habit ticked',
    ]);
  }
});

test('two years of cards are quick', () => {
  {
    const card = {};
    for (let i = 0; i < 730; i++) card[ago(i)] = ['a', 'b', 'c'];
    const person = store.migrate({ ...full, completions: card, program: { ...full.program, startDay: ago(729), judgeFrom: ago(729) } });
    assert.ok(cards.monthCards(person, today).length >= 23);
    const ms = bestTime(() => cards.monthCards({ ...person }, today), 3);
    assert.ok(ms < 1000, 'cards took ' + ms + ' ms');
  }
});

test('text and buttons can be read in the colours of every level', () => {
  for (const look of ['default', 'minimal', 'themed', 'mythic']) {
    assert.equal(theme.accentsOf(look).length, alter.stages(look).length);
    for (const [i, card] of theme.accentsOf(look).entries()) {
      assert.ok(contrast('#FFFFFF', card.fill) >= 4.5, 'fill ' + i);
      for (const bg of [theme.colors.bg, theme.colors.card, theme.colors.cardAlt]) assert.ok(contrast(card.text, bg) >= 4.5, 'text ' + i);
      assert.ok(contrast(card.fill, theme.colors.card) >= 3, 'edge ' + look + i);
    }
  }
  assert.equal(theme.accentsOf('themed'), theme.accentsOf('mythic'));
  assert.notEqual(theme.accentsOf('themed')[7].text, theme.accentsOf('default')[7].text);
});

test('styles follow the colour and are not made again for nothing', () => {
  {
    let made = 0;
    const person = theme.accentStyles(() => {
      made++;
      return { x: { color: theme.colors.accentText }, y: { backgroundColor: theme.colors.accent } };
    });
    theme.setAccent(0);
    assert.equal(person.x.color, '#5CA8FF');
    assert.equal(person.y.backgroundColor, '#2F6FE4');
    assert.equal(made, 1);
    theme.setAccent(1);
    assert.ok(person.x);
    assert.equal(made, 1, 'same blue');
    theme.setAccent(6);
    assert.equal(person.x.color, theme.accentsOf('default')[6].text);
    assert.equal(made, 2);
    theme.setAccent(6, 'themed');
    assert.equal(person.x.color, theme.accentsOf('themed')[6].text);
    assert.equal(made, 3);
    theme.setAccent(99);
    assert.equal(person.x.color, '#5CA8FF');
    theme.setAccent(undefined);
    assert.equal(theme.colors.accent, '#2F6FE4');
  }
});

test('the sky never goes back', () => {
  {
    const scenery = feature('Scenery');
    let last = -1;
    const names = [];
    for (let n = 0; n <= 400; n++) {
      const x = scenery.sceneFor(n);
      assert.ok(x.from >= last);
      if (x.from > last) names.push(x.from);
      last = x.from;
      if (x.next != null) assert.equal(scenery.sceneFor(n + x.next).name, x.nextName);
      assert.ok(contrast('#FFFFFF', x.sky[0]) >= 7);
    }
    assert.deepEqual(names, [0, 1, 3, 7, 14, 30]);
  }
});

test('the coins in the jar', () => {
  const jar = feature('SavingsJar');
  assert.deepEqual(
    [
      [0, 100],
      [1, 100000],
      [50, 100],
      [99.99, 100],
      [100, 100],
      [130, 100],
      [5, 0],
      [-3, 10],
    ].map(([x, y]) => jar.coinsFor(x, y)),
    [0, 1, 17, 34, 35, 35, 0, 0],
  );
});
