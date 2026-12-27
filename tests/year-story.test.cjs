/** Protects the story of the year: long, short or none, no words missing, and no money, sleep or quits on the picture to share. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { asOf, demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const yearStats = feature('yearStats');
const { balance } = feature('balance');
const { shiftDay } = dates;
const today = '2026-12-26';
setNow(today, '15:00');
const demos = [7, 42, 99].map((seed) => demoPerson(app, today, seed));
setNow(today, '15:00');

test('a whole year, and only a few days of one', () => {
  for (const s of demos) {
    const story = yearStats.yearStory(s, 2026, today);
    assert.ok(story.pages.length >= 6);
    assert.ok(
      !/undefined|NaN|null null|Infinity/.test(JSON.stringify(story.pages.map((p) => [p.say, p.lines]))),
      JSON.stringify(story.pages.map((p) => p.say)),
    );
    assert.equal(yearStats.yearStory(s, 2026, today), story, 'the same one');
    assert.ok(yearStats.yearLine(s, 2026, today).length > 5);
    const lastPage = JSON.stringify(story.pages.at(-1));
    assert.ok(!/€|hours of sleep|Energy drinks/i.test(lastPage), 'the picture to share keeps money, sleep and quits out');
    const day = shiftDay(today, -9);
    const short = {
      ...asOf(s, today, '15:00'),
      program: { ...s.program, startDay: day, judgeFrom: day },
      plan: { ...s.plan, firstStart: day },
    };
    const shortStory = yearStats.yearStory(
      store.migrate({
        ...short,
        completions: Object.fromEntries(Object.entries(short.completions).filter(([d]) => d >= day)),
        sleep: {},
        training: { ...s.training, sessions: {} },
        quits: [],
      }),
      2026,
      today,
    );
    if (shortStory) assert.ok(!/undefined|NaN/.test(JSON.stringify(shortStory.pages.map((p) => p.say))));
    assert.equal(yearStats.yearStory(s, 2025, today), null);
  }
});

test('when the story of the year is offered', () => {
  assert.equal(yearStats.yearToShow(demos[0], '2026-12-25'), null);
  assert.equal(yearStats.yearToShow(demos[0], today), 2026);
  assert.equal(yearStats.yearToShow(demos[0], '2027-01-14'), 2026);
  assert.notEqual(yearStats.yearToShow(demos[0], '2027-01-15'), 2026);
});

test('read in January, it still says which year it means', () => {
  for (const s of demos) {
    for (const person of [s, { ...s, completions: {} }]) {
      const { say, focus } = yearStats.yearStory(person, 2026, '2027-01-08').pages.at(-1);
      assert.ok(!/this year|next year|first of January/i.test(`${say} ${focus.why}`), say);
      assert.match(say, /In 2027: /);
    }
  }
});

test('balance says what pulls the money corner in', () => {
  {
    const s = demos[1];
    const moneyArea = (amount, day) =>
      balance(
        {
          ...s,
          money: {
            ...s.money,
            budget: 300,
            subs: [],
            noSpend: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [shiftDay(today, -n), true])),
            log: [{ id: 'x', day, amount, cat: 'fun' }],
          },
        },
        today,
      ).areas.find((x) => x.key === 'money');
    assert.ok(/^€1\d\d over this month$/.test(moneyArea(400, shiftDay(today, -20)).note));
    assert.equal(moneyArea(400, shiftDay(today, -20)).level, 'low');
    const barelyOver = moneyArea(301, shiftDay(today, -20));
    assert.ok(barelyOver);
    for (const d of demos) for (const x of balance(d, today).areas) assert.ok(x.short.length <= 14, x.short);
  }
});
