/** Protects the card on heavy days: every line is true, it is quiet when it would not be, and it hardly ever repeats itself. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { asOf, people } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const { shiftDay } = dates;
const hardDays = feature('hardDays');
const wellbeing = feature('wellbeing');
const today = '2026-12-25';

const withMoods = (moods) => ({
  journal: Object.fromEntries(
    moods.map((m, i) => [shiftDay(today, i - moods.length + 1), m ? { mood: m, reviewed: true } : null]).filter((x) => x[1]),
  ),
  completions: {},
  habits: [],
  training: { sessions: {} },
  program: { startDay: '2026-01-01', coreIds: [] },
});
test('60 days of made-up people: it comes when it should', () => {
  const seen = { hard: [0, 0, 0, 0, 0], demo: [0, 0, 0, 0, 0], fresh: [0, 0, 0, 0, 0] };
  const said = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const users = people(app, { seed });
    for (const who of Object.keys(seen)) {
      let last = '';
      const span = who === 'fresh' ? 29 : 60;
      for (let i = span; i >= 0; i--) {
        const d = shiftDay(today, -i);
        setNow(d, '22:59');
        const then = asOf(users[who], d, '23:30');
        seen[who][0]++;
        if (wellbeing.lowMoodDays(then, d) < 3) continue;
        seen[who][1]++;
        const before = hardDays.beenHere(then, d);
        const good = hardDays.goodThing(then, d);
        if (before) {
          seen[who][2]++;
          said.add(before);
        }
        if (good) {
          seen[who][3]++;
          said.add(good.replace(/record on .*\./, 'record on …'));
          if (good === last) seen[who][4]++;
        }
        last = good;
      }
    }
  }
  const [, cards, lastTime, goodThings, repeated] = seen.hard;
  assert.ok(cards > 50 && lastTime > 10 && goodThings > cards / 2, `${seen.hard}`);
  assert.ok(repeated <= cards / 20, 'the same as the day before');
  assert.ok(seen.demo[1] < cards / 4, 'rare for someone who is fine');
});

test('"last time" only when it would be true', () => {
  assert.ok(hardDays.beenHere(withMoods([2, 1, 2, 2, 2, 4, 4, 2, 2, 1]), today)?.includes('5 days'), 'before: 5 days, now 3 → says it');
  assert.ok(
    hardDays.beenHere(withMoods([2, 1, 2, 4, 4, 2, 2, 1]), today) === null,
    'before: 3 days, now 3 → quiet, it would no longer be true',
  );
  assert.ok(hardDays.beenHere(withMoods([...Array(20).fill(2), 4, 2, 2, 2]), today) === null, 'before: 20 days → quiet');
  assert.ok(hardDays.beenHere(withMoods([4, 4, 2, 2, 2]), today) === null, 'never before → quiet');
  assert.ok(
    hardDays.beenHere(withMoods([2, 0, 0, 1, 2, 2, 4, 2, 2, 2]), today)?.includes('6 days'),
    'two evenings without a review don’t end a stretch',
  );
  assert.ok(
    hardDays.goodThing(withMoods([2, 2, 2]), today)?.includes('evenings') && hardDays.goodThing(withMoods([2]), today) === null,
    'nothing but reviews: says that; nothing at all: says nothing',
  );
});
