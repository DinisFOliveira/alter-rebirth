/** Protects the log of spends: old gym fees move to their own category without losing a cent, and spending exactly what is left is never "over". */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature } = app;
const money = feature('money');

test('gym fees logged under supplements move to self-care, the total stays', () => {
  const yesterday = '2026-12-24';
  assert.equal(money.catInfo('gym').label, 'Supplements');
  const spend = (cat, note, x = {}) => ({ id: note, day: yesterday, amount: 10, cat, note, ...x });
  const before = {
    ...money.EMPTY_MONEY,
    care: undefined,
    log: [
      spend('gym', 'Solinca'),
      spend('gym', 'Ginásio'),
      spend('gym', 'Fitness Hut'),
      spend('gym', 'Gym'),
      spend('gym', 'Gym fee'),
      spend('gym', 'Gym gloves'),
      spend('gym', 'Prozis'),
      spend('gym', 'Farmácia'),
      spend('gym', undefined),
      spend('other', 'Farmácia'),
      spend('other', 'Gym'),
      spend('food', 'Solinca'),
      spend('gym', 'Solinca', { est: true }),
    ],
  };
  const after = money.withCare(before);
  assert.deepEqual(
    after.log.map((x) => x.cat),
    ['care', 'care', 'care', 'care', 'care', 'gym', 'gym', 'gym', 'gym', 'care', 'care', 'food', 'gym'],
  );
  const total = (l) => l.reduce((s, x) => s + x.amount, 0);
  assert.equal(total(after.log), total(before.log));
  assert.equal(money.guessCat({ money: { ...after, log: after.log.slice(0, 10) } }, 'Solinca'), 'care');
});

test('spending exactly what is shown, in two goes, is never "€0 over"', () => {
  const base = demoPerson(app);
  let checked = 0;
  for (const budget of [25, 31.7, 100, 333.33, 520, 619.9])
    for (const day of ['2026-12-31', '2026-12-17', '2026-12-05']) {
      setNow(day, '15:00');
      const withLog = (log) => ({ ...base, money: { ...base.money, budget: budget, noSpend: {}, subs: [], goals: [], log } });
      const left = money.daySummary(withLog([]), day).left;
      if (left == null || left < 0.02) continue;
      const cents = Math.round(left * 100);
      const first = Math.floor(cents / 3);
      const summary = money.daySummary(
        withLog([first, cents - first].map((c, k) => ({ id: 'q' + k, day: day, amount: c / 100, cat: 'food' }))),
        day,
      );
      if (summary.left < 0) assert.notEqual(money.eur(-summary.left), '€0', budget + ' ' + day + ' ' + summary.left);
      assert.equal(summary.left, Math.round(summary.left * 100) / 100);
      checked++;
    }
  assert.ok(checked > 8);
});
