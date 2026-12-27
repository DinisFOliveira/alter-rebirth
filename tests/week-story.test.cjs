/** Protects the story of the week, the nights and the moods: kind words, true numbers, no story out of nothing, and links only when they are clear. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, bestTime } = require('./harness.cjs');
const { fullState, eightyDays } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const weekStats = feature('weekStats');
const sleepStats = feature('sleepStats');
const moodStats = feature('moodStats');
const insights = feature('insights');
const review = feature('review');
const progression = feature('progression');
const { shiftDay } = dates;
const today = '2026-12-20';
setNow('2026-12-23');
const full = fullState(app);

const ago = (i, t = today) => shiftDay(t, -i);
const timeAt = (y, m, d, h) => new Date(y, m - 1, d, h);
const page = (st, k) => st.pages.find((p) => p.key === k);
const BLAME = /\b(fail|failed|lazy|bad|only did|missed your|should have|worst|wrong|shame)\b/i;
const reads = (st) => {
  assert.ok(st.pages.length >= 2);
  assert.equal(st.pages.at(-1).key, 'end');
  assert.equal(new Set(st.pages.map((p) => p.key)).size, st.pages.length);
  const words = JSON.stringify(st.pages.map(({ habit, ...p }) => p));
  assert.ok(!/NaN|undefined|Infinity|—/.test(words), words.match(/.{40}(NaN|undefined|Infinity|—).{20}/)?.[0]);
  for (const perfect of st.pages) {
    assert.ok(perfect.say && !/\.\./.test(perfect.say) && !BLAME.test(perfect.say), perfect.say);
    assert.ok(perfect.title);
  }
  const f = page(st, 'end').focus;
  assert.ok(f.title && f.why && f.icon, JSON.stringify(f));
};
const empty = {
  ...full,
  habits: [{ id: 'a', name: 'Read', emoji: '📖', stat: 'mind', xp: 10 }],
  archivedHabits: [],
  completions: {},
  journal: {},
  sleep: {},
  focus: {},
  focusTime: {},
  vacations: [],
  badDays: {},
  social: { ...full.social, log: [] },
  training: { ...full.training, sessions: {} },
  body: { ...full.body, food: {}, weights: {} },
  program: { ...full.program, startDay: ago(30), judgeFrom: ago(30), coreIds: ['a'], coreHistory: [{ from: ago(30), ids: ['a'] }] },
};
const oneDay = {
  ...empty,
  completions: { [today]: ['a'] },
  program: { ...empty.program, startDay: today, judgeFrom: today, coreHistory: [{ from: today, ids: ['a'] }] },
};
const person = eightyDays(full);
const every = (ids, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [ago(i), ids]));
const twoHabits = {
  ...empty,
  habits: [
    { id: 'a', name: 'Read', emoji: '📖', stat: 'mind', xp: 10 },
    { id: 'b', name: 'Stretch', emoji: '🤸', stat: 'body', xp: 10 },
  ],
  program: { ...empty.program, coreIds: ['a', 'b'], coreHistory: [{ from: ago(30), ids: ['a', 'b'] }] },
};
const nights = (bed, wake, n = 7) => Object.fromEntries(Array.from({ length: n }, (_, i) => [ago(i), { bed, wake }]));
test('ranges of days, and what weighs as much', () => {
  assert.equal(weekStats.rangeText('2026-12-14', '2026-12-20'), '14 to 20 December');
  assert.equal(weekStats.rangeText('2026-12-28', '2027-01-03'), '28 Dec to 3 Jan');
  assert.equal(weekStats.rangeText('2026-12-14', '2026-12-14'), '14 December');
  assert.equal(weekStats.asHeavyAs(10), null);
  assert.match(weekStats.asHeavyAs(72), /a washing machine/);
  assert.match(weekStats.asHeavyAs(24000), /2 city buses/);
  assert.match(weekStats.asHeavyAs(61000), /2 humpback whales/);
});

test('nothing recorded: no story', () => {
  assert.equal(weekStats.weekStory(empty, today), null);
  assert.equal(weekStats.storyEnd(empty, today, timeAt(2026, 12, 20, 19)), null);
});

test('the story of one day', () => {
  const story = weekStats.weekStory(oneDay, today);
  reads(story);
  assert.equal(story.from, today);
  assert.equal(page(story, 'lights').big, '1');
  assert.equal(page(story, 'lights').title, 'perfect day');
  assert.equal(page(story, 'lights').lights.filter((l) => l.kind === 'none').length, 6);
  assert.ok(!page(story, 'sleep') && !page(story, 'train') && !page(story, 'habit'));
});

test('weigh-ins and nights from before the app, brought in from Health, are not a week with it', () => {
  // Started on a Friday, with a month of both in Health.
  const days = [ago(2), ago(1), today];
  const month = (value) => Object.fromEntries(Array.from({ length: 30 }, (_, i) => [ago(i), value]));
  const started = {
    ...oneDay,
    completions: Object.fromEntries(days.map((d) => [d, ['a']])),
    program: { ...oneDay.program, startDay: days[0], judgeFrom: days[0], coreHistory: [{ from: days[0], ids: ['a'] }] },
    body: { ...oneDay.body, weights: month(80) },
    sleep: month({ bed: '23:30', wake: '07:30', from: 'health' }),
  };
  const story = weekStats.weekStory(started, today);
  reads(story);
  assert.equal(page(story, 'lights').of, 'of 3');
  assert.equal(page(story, 'lights').text, 'Each one is a light that stays on.');
  assert.deepEqual(insights.weekToReview({ ...started, prefs: {} }, today, timeAt(2026, 12, 20, 19)).up, {});
  assert.equal(weekStats.storyEnd(started, days[0], timeAt(2026, 12, 18, 12)), days[0], 'not the week before it');
});

test('which week it tells, for many made-up people', () => {
  assert.equal(weekStats.storyEnd(person, today, timeAt(2026, 12, 20, 17)), ago(7));
  assert.equal(weekStats.storyEnd(person, today, timeAt(2026, 12, 20, 18)), today);
  assert.equal(weekStats.storyEnd(person, '2026-12-16', timeAt(2026, 12, 16, 21)), '2026-12-13');
  assert.equal(weekStats.storyEnd(oneDay, today, timeAt(2026, 12, 20, 9)), today);
  // a week with everything, always the same object, no answer about money or food in the picture you share
  for (const seed of [7, 11, 23, 42, 99])
    for (const hard of [false, true])
      for (let i = 0; i < 9; i++) {
        const st = eightyDays(full, { seed, hard });
        const w = weekStats.weekStory(st, ago(i * 7));
        if (w) reads(w);
      }
  const story = weekStats.weekStory(person, today);
  assert.equal(weekStats.weekStory(person, today), story);
  assert.ok(page(story, 'train') && page(story, 'sleep') && page(story, 'habit') && page(story, 'moment'));
  assert.ok(!(page(story, 'money') && page(story, 'food')));
  assert.ok(page(story, 'end').lines.every((l) => !/€|kcal|protein|kg against/i.test(l)));
  const lights = weekStats.weekLights(person, today);
  assert.equal(lights.length, 7);
  assert.equal(lights.filter((l) => l.kind === 'perfect').length, insights.weekSummary(person, today).perfect);
  assert.equal(
    +page(story, 'end').big.replace(/\D/g, ''),
    lights.reduce((n, l) => n + (progression.progression(person, today).earned[l.day] || 0), 0),
  );
  assert.ok(
    weekStats
      .weekLights(person, '2026-12-16')
      .slice(3)
      .every((l) => l.kind === 'none'),
  );
});

test('a perfect week, a hard one, and a week away', () => {
  const perfect = weekStats.weekStory({ ...empty, completions: every(['a'], 7) }, today);
  reads(perfect);
  assert.equal(page(perfect, 'lights').big, '7');
  assert.match(page(perfect, 'lights').text, /perfect week/);
  assert.equal(page(perfect, 'end').title === 'What a week' || /level/.test(page(perfect, 'end').title), true);
  const hardWeek = {
    ...empty,
    habits: [...empty.habits, { id: 'z', name: 'Walk', emoji: '🚶', stat: 'body', xp: 10 }],
    completions: { [ago(2)]: ['z'], [ago(4)]: ['z'] },
  };
  const hardStory = weekStats.weekStory(hardWeek, today);
  reads(hardStory);
  assert.equal(page(hardStory, 'lights').big, '2');
  assert.equal(page(hardStory, 'end').focus.key, 'one');
  assert.match(page(hardStory, 'end').focus.title, /One perfect day/);
  const quiet = weekStats.weekStory({ ...empty, journal: { [ago(1)]: { reviewed: true, mood: 2 } } }, today);
  reads(quiet);
  assert.equal(page(quiet, 'lights').title, 'A quiet week');
  const away = { ...empty, completions: { [ago(6)]: ['a'] }, vacations: [{ from: ago(5), to: today }] };
  const awayStory = weekStats.weekStory(away, today);
  reads(awayStory);
  assert.equal(page(awayStory, 'lights').lights.filter((l) => l.kind === 'away').length, 6);
  assert.equal(page(awayStory, 'end').focus.key, 'back');
});

test('the one thing to focus on next', () => {
  const mix = { ...every(['a', 'b'], 7), [ago(1)]: ['a'], [ago(3)]: ['a'], [ago(5)]: ['a'] };
  assert.equal(page(weekStats.weekStory({ ...twoHabits, completions: mix }, today), 'end').focus.title, 'Stretch first');

  const short = page(
    weekStats.weekStory(
      {
        ...twoHabits,
        completions: every(['a', 'b'], 7),
        sleep: nights('00:30', '06:00'),
        reminders: { ...full.reminders, schedule: { bed: '23:30', wake: '07:00' } },
      },
      today,
    ),
    'end',
  ).focus;
  assert.equal(short.title, 'In bed by 23:30');
  assert.equal(
    page(
      weekStats.weekStory(
        {
          ...twoHabits,
          completions: every(['a', 'b'], 7),
          sleep: nights('00:30', '06:00'),
          reminders: { ...full.reminders, schedule: undefined },
        },
        today,
      ),
      'end',
    ).focus.title,
    'In bed by 00:00',
  );
  assert.equal(page(weekStats.weekStory({ ...twoHabits, completions: every(['a', 'b'], 7) }, today), 'end').focus.key, 'again');
});

test('money only shows when it went well', () => {
  const money = (log, budget) => ({ ...twoHabits, completions: every(['a'], 7), money: { ...full.money, budget, log, noSpend: {} } });
  const buys = (amount) => Array.from({ length: 7 }, (_, i) => ({ id: 'm' + i, day: ago(i), amount, cat: 'food' }));
  assert.ok(!page(weekStats.weekStory(money(buys(2), 0), today), 'money'));
  assert.ok(!page(weekStats.weekStory(money(buys(90), 300), today), 'money'));
  const moneyPage = page(weekStats.weekStory(money(buys(2), 300), today), 'money');
  assert.ok(moneyPage && /kept/.test(moneyPage.title));
  assert.equal(moneyPage.coins.length, 7);
  assert.ok(moneyPage.coins.every((c) => c.value >= 0 && c.value <= 1));
  reads(weekStats.weekStory(eightyDays(full, { today: '2027-01-03' }), '2027-01-03'));
  assert.equal(weekStats.weekStory(eightyDays(full, { today: '2027-01-03' }), '2027-01-03').range, '28 Dec to 3 Jan');
  assert.ok(!/^$/.test(weekStats.weekLine(person, today)) && weekStats.weekLine(person, today).length < 40);
});

test('nights: across midnight, by day, too few', () => {
  const nights14 = sleepStats.sleepLook(
    { ...empty, sleep: nights('23:30', '07:00', 14), reminders: { schedule: { bed: '23:30', wake: '07:00' } } },
    today,
  );
  assert.equal(nights14.logged, 14);
  assert.equal(nights14.avg, 450);
  assert.equal(nights14.drift, 0);
  assert.equal(nights14.word, 'Like clockwork');
  assert.deepEqual(nights14.usual, { bed: '23:30', wake: '07:00' });
  assert.ok(nights14.nights.every((x) => x.to - x.from === 450 && x.from >= nights14.axis.lo && x.to <= nights14.axis.hi));
  assert.equal(nights14.band.from, nights14.nights[0].from);
  assert.ok(nights14.axis.ticks.some((t) => t.label === '00:00'));
  const overMidnight = sleepStats.sleepLook(
    {
      sleep: {
        [today]: { bed: '00:30', wake: '08:00' },
        [ago(1)]: { bed: '23:30', wake: '07:00' },
        [ago(2)]: { bed: '00:00', wake: '07:30' },
      },
    },
    today,
  );
  assert.equal(overMidnight.usual.bed, '00:00');
  assert.ok(overMidnight.drift <= 30);
  assert.equal(overMidnight.band, null);
  const nightShift = sleepStats.sleepLook({ sleep: nights('08:00', '15:30', 10) }, today);
  assert.ok(
    nightShift.nights.filter((x) => x.mins).every((x) => x.from >= nightShift.axis.lo && x.to <= nightShift.axis.hi && x.to > x.from),
  );
  assert.equal(nightShift.avg, 450);
  const late = sleepStats.sleepLook({ sleep: { ...nights('23:30', '07:00', 8), [ago(3)]: { bed: '05:00', wake: '11:00' } } }, today);
  assert.ok(late.axis.hi - late.axis.lo <= 15 * 60);
  assert.equal(late.nights.at(-4).from - late.nights.at(-1).from, 330);
  assert.equal(sleepStats.sleepLook({}, today).logged, 0);
  assert.equal(sleepStats.sleepLook({ sleep: { [today]: { bed: '23:00' } } }, today).logged, 0);
  assert.equal(sleepStats.sleepLook({ sleep: nights('23:00', '07:00', 2) }, today).logged, 2);
});

test('moods: a link only when it is clear', () => {
  assert.equal(moodStats.moodLook(empty, today).count, 0);
  assert.equal(moodStats.moodLook(empty, today).avg, null);
  assert.equal(moodStats.moodLink(empty, today), null);
  assert.equal(moodStats.moodLink({ journal: {} }, today), null);
  const moods = (f, k = 40) => Object.fromEntries(Array.from({ length: k }, (_, i) => [ago(i), { reviewed: true, mood: f(i), energy: 3 }]));
  const sleepWhen = (f) =>
    Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => [ago(i), f(i) ? { bed: '23:00', wake: '07:00' } : { bed: '01:00', wake: '06:30' }]),
    );
  const clear = {
    ...empty,
    journal: moods((i) => (i % 2 ? 3 : 4) + (i % 6 === 0 ? 1 : 0) - (i % 10 === 1 ? 1 : 0)),
    sleep: sleepWhen((i) => i % 2 === 0),
  };
  const link = moodStats.moodLink(clear, today);
  assert.equal(link.key, 'sleep');
  assert.match(link.text, /^After 7 h or more of sleep, your mood is \d\.\d\. After less, \d\.\d\.$/);
  assert.equal(link.rows.length, 2);
  assert.ok(link.rows[0].mood > link.rows[1].mood);
  assert.equal(link.rows[0].days, 20);
  assert.equal(moodStats.moodLink({ ...clear, sleep: sleepWhen((i) => i % 2 === 1) }, today), null);
  assert.equal(moodStats.moodLink({ ...clear, journal: moods(() => 4) }, today), null);
  assert.equal(moodStats.moodLink({ ...clear, journal: moods((i) => (i % 2 ? 3 : 5), 8) }, today), null);
  let lucky = 0;
  for (let count = 1; count <= 60; count++) {
    let q = count * 7919;
    const random = () => {
      q = (q * 16807) % 2147483647;
      return q / 2147483647;
    };
    if (moodStats.moodLink({ ...clear, journal: moods(() => 1 + Math.floor(random() * 5)) }, today)) lucky++;
  }
  assert.ok(lucky <= 4, 'links found in noise: ' + lucky);
  const month = moodStats.moodLook(clear, today);
  assert.equal(month.days.length, 30);
  assert.equal(month.count, 30);
  assert.ok(month.days.every((d) => d.line >= 1 && d.line <= 5));
  assert.equal(moodStats.moodLook({ journal: { [today]: { mood: 9 } } }, today).count, 0);
});

test('wins found by themselves', () => {
  assert.deepEqual(insights.foundWins(empty, today), []);
  assert.deepEqual(insights.foundWins(oneDay, today), ['promise']);
  const keys = review.WINS.map((x) => x.key);
  for (let i = 0; i < 30; i++) assert.ok(insights.foundWins(person, ago(i)).every((k) => keys.includes(k)));

  assert.equal(Object.keys(review.MOOD_COLORS).length >= 5, true);
});

test('two years of data are still fast', () => {
  const long = eightyDays(full);
  {
    const c = {};
    const j = {};
    const sl2 = {};
    const se = {};
    for (let i = 0; i < 730; i++) {
      const d = ago(i);
      const src = ago(i % 80);
      c[d] = long.completions[src];
      if (long.journal[src]) j[d] = long.journal[src];
      if (long.sleep[src]) sl2[d] = long.sleep[src];
      if (long.training.sessions[src]) se[d] = long.training.sessions[src];
    }
    Object.assign(long, {
      completions: c,
      journal: j,
      sleep: sl2,
      training: { ...long.training, sessions: se },
      program: { ...long.program, startDay: ago(729), judgeFrom: ago(729), coreHistory: [{ from: ago(729), ids: ['a', 'd', 'e'] }] },
    });
  }
  for (const [what, f] of [
    ['the story', (st) => weekStats.weekStory(st, today)],
    [
      'the charts',
      (st) => {
        sleepStats.sleepLook(st, today);
        moodStats.moodLook(st, today);
        moodStats.moodLink(st, today);
      },
    ],
  ]) {
    const st = { ...long, completions: { ...long.completions } };
    progression.progression(st, today);
    progression.progression(st, ago(7));
    const states = Array.from({ length: 5 }, () => ({ ...st }));
    for (const s of states) {
      progression.progression(s, today);
      progression.progression(s, ago(7));
    }
    const ms = bestTime(() => f(states.pop()));
    assert.ok(ms < 80, what + ' took ' + ms + ' ms');
  }
});

test('the page about what fell behind: once, and not after rough days', () => {
  setNow('2026-12-24', '12:00');
  const { balance: balanceOf } = feature('balance');
  const person = feature('demo').demoState(store.migrate, 'x', new Date(2026, 11, 24, 12), 7);
  const end = '2026-12-20';
  let seen = 0;
  for (let i = 0; i < 14; i++) {
    const e = shiftDay(end, -7 * i);
    const story = weekStats.weekStory(person, e);
    if (!story) continue;
    const keys = story.pages.map((p) => p.key);
    const page = story.pages.find((x) => x.key === 'balance');
    const areas = balanceOf(person, e);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(keys[keys.length - 1], 'end');
    if (page) {
      seen++;
      assert.equal(areas.weakest.level, 'low');
      assert.ok(!keys.includes(areas.weakest.key === 'training' ? 'train' : areas.weakest.key));
      assert.ok(page.title.endsWith('fell behind'));
      assert.ok(!/undefined|NaN/.test(page.say + page.text));
      assert.ok(page.say.includes(page.title));
      const rough = { ...person, badDays: { ...person.badDays, [e]: true, [shiftDay(e, -1)]: true } };
      assert.ok(!weekStats.weekStory(rough, e).pages.some((x) => x.key === 'balance'));
    } else if (areas)
      assert.ok(
        areas.weakest.level !== 'low' ||
          areas.weakest.key === 'habits' ||
          keys.includes(areas.weakest.key === 'training' ? 'train' : areas.weakest.key) ||
          Object.keys(person.badDays || {}).length,
      );
  }
  assert.ok(seen > 0);
});
