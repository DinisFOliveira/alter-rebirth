/** Protects the eight categories of spending: what a place is guessed as, old spends moving once, the boxes of today and the names to use again. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { feature, open, state, store } = app;
const money = feature('money');
const today = '2026-12-25';
setNow(today, '13:05');

const withLog = (log, more = {}) => ({ habits: [], presetsVersion: 6, money: { log, ...more } });
const spend = (day, amount, cat, note, x = {}) => ({ id: `${day}${amount}${note}`, day, amount, cat, ...(note ? { note } : {}), ...x });
test('eight of them, and old ones still have a name', () => {
  assert.deepEqual(
    money.CATEGORIES.map((c) => `${c.emoji} ${c.label}`),
    ['🍔 Food', '🍻 Going out', '👕 Clothes', '🏋️ Supplements', '🚗 Transport', '🎮 Fun', '💈 Self-care', '📦 Other'],
  );
  assert.equal(money.catInfo('gym').label, 'Supplements');
  assert.equal(money.catInfo('subs').label, 'Subscriptions');
  assert.equal(money.catInfo('gone').label, 'Other');
});

test('haircuts and pharmacies leave Other, once', () => {
  {
    // moved
    const before = withLog([
      spend('2026-11-20', 14, 'other', 'Haircut'),
      spend('2026-11-21', 6, 'other', 'Farmácia Central'),
      spend('2026-11-22', 9, 'other', 'Batteries'),
      spend('2026-11-23', 20, 'other', 'Estimate', { est: true }),
      spend('2026-11-24', 33, 'gym', 'Prozis'),
    ]);
    const moved = store.migrate(before);
    assert.deepEqual(
      moved.money.log.map((x) => x.cat),
      ['care', 'care', 'other', 'other', 'gym'],
    );
    assert.equal(moved.money.care, true);
    assert.equal(money.guessCat(moved, 'haircut'), 'care');
    // Once: what you put back in Other yourself stays there.
    const back = {
      ...moved,
      money: { ...moved.money, log: moved.money.log.map((x) => (x.note === 'Haircut' ? { ...x, cat: 'other' } : x)) },
    };
    assert.equal(store.migrate(back).money.log[0].cat, 'other');
    assert.equal(money.guessCat(back, 'Haircut'), 'other');
    assert.equal(store.migrate({ habits: [], presetsVersion: 6 }).money.log.length, 0);
  }
});

test('what a place is guessed as', () => {
  const nobody = { money: { ...money.EMPTY_MONEY } };
  for (const [place, cat] of Object.entries({
    MyProtein: 'gym',
    'Creatina 500g': 'gym',
    Solinca: 'care',
    'Fitness Hut': 'care',
    'Barbearia do Zé': 'care',
    Farmácia: 'care',
    Wells: 'care',
    Galp: 'transport',
    Continente: 'food',
    'Bar do Rio': 'out',
    Zara: 'clothes',
    FNAC: 'fun',
    IKEA: 'other',
    'Uber Eats': 'food',
    Uber: 'transport',
  }))
    assert.equal(money.guessCat(nobody, place), cat, place);
});

test('the boxes of today and the names to use again', () => {
  {
    open(store.makeDefaultState());
    const coffee = open().addSpend(today, 1.1, 'out', { note: 'Coffee' });
    open().addSpend(today, 1.35, 'out', { note: 'Coffee' });
    open().addSpend('2026-12-24', 14, 'care', { note: 'Haircut' });
    const shopping = open().addSpend(today, 12, 'food', { note: 'Pingo Doce', src: 'pay' });
    assert.deepEqual(
      money.loggedOn(state(), today).map((x) => x.amount),
      [12, 1.35, 1.1],
      'the last one first, two coffees are two boxes',
    );
    assert.deepEqual(
      money.usualNames(state(), today).map((x) => x.note),
      ['Coffee', 'Pingo Doce', 'Haircut'],
      'one Coffee, whatever it cost',
    );
    assert.ok(!('amount' in money.usualNames(state(), today)[0]));
    open().updateSpend(coffee, { amount: 1.2, cat: 'food', day: today, note: 'coffee ' });
    assert.equal(money.usualNames(state(), today).filter((x) => /coffee/i.test(x.note)).length, 1);
    open().deleteSpend(shopping);
    assert.equal(money.loggedOn(state(), today).length, 2);
    assert.equal(money.loggedOn(state(), '2026-12-23').length, 0);
    assert.ok(
      !money.usualNames(
        {
          money: {
            log: [
              spend(today, 5, 'other', 'Estimate', { est: true }),
              spend(today, 129, 'fun', 'Headphones', { wish: 'w' }),
              spend('2026-10-01', 5, 'out', 'Old'),
            ],
          },
        },
        today,
      ).length,
    );
  }
});
