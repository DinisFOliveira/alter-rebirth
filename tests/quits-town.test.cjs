/** Protects quitting something: the town that lights a window a day, slips that take nothing back, and a plan for the hard hours. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, open, state, store } = app;

const quitRules = feature('quitRules');
const quitTown = feature('quitTown');
const DAY = 864e5;
const HOUR = 36e5;
const now = setNow('2026-12-25').getTime();
const check = (what, got, wanted = true) => assert.deepEqual(got, wanted, what);

const quitFor = (days, o = {}) => ({ id: 'q' + days, name: 'Energy drinks', startedAt: now - days * DAY, bestMs: 0, resets: 0, ...o });
// --- the plan's hours
const person = { reminders: { schedule: { bed: '23:45', wake: '07:30' } }, quits: [], prefs: {} };

const roughAt = (p, h, m = 0, s = person) => {
  const x = { ...s, quits: [{ ...quitFor(5), plan: { pull: p, instead: 'X' } }] };
  return quitRules.isRough(x, x.quits[0], new Date(2026, 11, 25, h, m));
};
test('how it looks at each age', () => {
  for (const [days, extra] of [
    [0, {}],
    [0.4, {}],
    [10.5, {}],
    [200.1, {}],
    [500, {}],
    [9.6, { bestMs: 18 * DAY, cleanMs: 26 * DAY, resets: 2 }],
    [0.01, { bestMs: 47 * DAY, cleanMs: 78 * DAY, resets: 2 }],
  ]) {
    const look = quitRules.quitLook(quitFor(days, extra), now);
    assert.ok(look.next.label && look.next.left > 0, 'always something ahead: ' + days);
    assert.equal(look.home, Math.floor(days + (extra.cleanMs || 0) / DAY));
    assert.ok(quitRules.boatsText(look, new Date(now)) && quitRules.inTime(look.next.left));
  }
});

test('one more window every day of the first year', () => {
  let changed = 0;
  let last = null;
  for (let days = 0; days <= 365; days += 1) {
    const paths = quitTown.townPaths('q1', days);
    const drawn = JSON.stringify(paths);
    if (last !== null && drawn !== last) changed += 1;
    last = drawn;
  }
  const town = quitTown.townOf('q1');
  check('town: 365 windows', town.windows.length, 365);
  check('picture changes every day', changed, 365);
  for (const id of ['q1', 'x', 'abc', 'demo-q1', 'demo-q2']) {
    const { houses, windows } = quitTown.townOf(id);
    check('town of ' + id + ' full', windows.length, 365);
    const top = Math.max(...houses.map((h) => h.y + h.h + h.roof));
    const right = Math.max(...houses.map((h) => h.x + h.w));
    check('town low enough ' + id + ' ' + top.toFixed(0), top <= 66);
    check('town ends before the jetty', right <= 126);
    // each window is in sight: no house of a row in front covers it
    let hid = 0;
    houses.forEach((h, i) => {
      const to = houses[i + 1]?.first ?? windows.length;
      for (let w = h.first; w < to; w += 1) {
        const [x, y] = windows[w];
        if (houses.some((o) => o.row < h.row && x + 1.75 > o.x && x < o.x + o.w && y < o.y + o.h + o.roof)) hid += 1;
      }
    });
    check('hidden windows ' + id, hid, 0);
  }
});

test('a boat gets home exactly when a full day is done', () => {
  {
    const quit = quitFor(0, { startedAt: now });
    let last = 0;
    for (let h = 0; h <= 24 * 10; h += 1) {
      const look = quitRules.quitLook(quit, now + h * HOUR);
      if (look.home !== last) {
        check('window lights at a full day', h % 24, 0);
        last = look.home;
      }
      check('home time is ahead', look.homeAt > now + h * HOUR);
    }
    check('ten days, ten boats', last, 10);
  }
});

test('a slip takes no boat back, whatever its hour', () => {
  {
    let quit = quitFor(47.4, { bestMs: 0 });
    let home = quitRules.quitLook(quit, now).home;
    let time = now;
    for (const gap of [0, 0.3, 0.9, 2.7, 11.2, 0.1]) {
      time += gap * DAY;
      const look = quitRules.quitLook(quit, time);
      check('never fewer boats', look.home >= home);
      const run = time - quit.startedAt;
      quit = {
        ...quit,
        startedAt: time,
        bestMs: Math.max(quit.bestMs, run),
        cleanMs: quitRules.cleanBefore(quit) + run,
        resets: quit.resets + 1,
      };
      const slipped = quitRules.quitLook(quit, time);
      check('slip keeps the boats', slipped.home, Math.floor(quitRules.cleanBefore(quit) / DAY));
      check('slip loses none', slipped.home >= look.home);
      home = slipped.home;
    }
    check('the best run is the next goal', quitRules.quitLook({ ...quitFor(25), bestMs: 47 * DAY, resets: 1 }, now).next.label, '1 month');
    check('best run nearer', quitRules.quitLook({ ...quitFor(32), bestMs: 47 * DAY, resets: 1 }, now).next.label, 'your best run');
  }
});

test('what was saved before, and a clock that is ahead', () => {
  check('old data', quitRules.quitLook({ id: 'a', name: 'x', startedAt: now - 3 * DAY, bestMs: 12 * DAY, resets: 4 }, now).home, 15);
  check('clock ahead (just added)', quitRules.quitLook({ id: 'a', name: 'x', startedAt: now + 5000 }, now).ms, 0);
});

test('the hard hours of a plan', () => {
  check('bed 23:00', roughAt('bed', 23, 0), false);
  check('bed 23:20', roughAt('bed', 23, 20));
  check('bed 00:30 (past midnight)', roughAt('bed', 0, 30));
  check('bed 02:30', roughAt('bed', 2, 30), false);
  check('meals 14:00', roughAt('meals', 14));
  check('meals 17:00', roughAt('meals', 17), false);
  check('meals 21:00', roughAt('meals', 21));
  check(
    'tired never',
    [0, 6, 12, 18, 23].some((h) => roughAt('tired', h)),
    false,
  );
  check(
    'no schedule still works',
    quitRules.hoursOf(
      { reminders: {} },
      quitRules.PULLS.find((p) => p.key === 'bed'),
    ).length,
    1,
  );
  check(
    'roughNow takes the youngest',
    quitRules.roughNow(
      {
        ...person,
        quits: [
          { ...quitFor(40), plan: { pull: 'evening', instead: 'A' } },
          { ...quitFor(2), plan: { pull: 'evening', instead: 'B' } },
        ],
      },
      new Date(2026, 11, 25, 19),
    )?.id,
    'q2',
  );
  check('roughNow without a plan', quitRules.roughNow({ ...person, quits: [quitFor(2)] }, new Date(2026, 11, 25, 19)), null);
});

test('one reminder a day for two weeks, and it names nothing', () => {
  {
    const { dayKey, addDays } = dates;
    const someone = (d, p, more = []) => ({
      ...person,
      quits: [{ ...quitFor(d), plan: { pull: p, instead: 'Walk for ten minutes' } }, ...more],
    });
    let reminders = 0;
    for (let i = 0; i < 40; i += 1) if (quitRules.roughReminder(someone(0, 'evening'), dayKey(addDays(new Date(now), i)))) reminders += 1;
    check('days with a reminder', reminders, 14);
    check('names nothing', /energy/i.test(JSON.stringify(quitRules.roughReminder(someone(1, 'bed'), '2026-12-26'))), false);
    check('tired has none', quitRules.roughReminder(someone(1, 'tired'), '2026-12-26'), null);
    check(
      'one at most with two quits',
      quitRules.roughReminder(someone(1, 'evening', [{ ...quitFor(2), plan: { pull: 'bed', instead: 'B' } }]), '2026-12-26').at,
      '17:30',
    );
  }
});

test('what it offers fits the name, in both languages', () => {
  for (const [reminders, first] of [
    ['Energy drinks', 'tired'],
    ['Late scrolling', 'bed'],
    ['Porn', 'bed'],
    ['Smoking', 'meals'],
    ['Fumar', 'meals'],
    ['Smoking', 'meals'],
    ['Álcool', 'friends'],
    ['Beer', 'friends'],
    ['Açúcar', 'meals'],
    ['Apostas', 'bored'],
    ['Biting nails', 'bed'],
  ])
    check('offers ' + reminders, quitRules.offersFor(person, reminders).pulls[0].key, first);
  check('a slip at 23:30 offers bed first', quitRules.offersFor(person, 'Sugar', new Date(2026, 11, 25, 21)).pulls[0].key, 'meals');
  check(
    'every offer has 4+ things',
    ['Energy drinks', 'Porn', 'x', 'Beer', 'Sugar', 'Gambling', 'Smoking', 'TikTok'].every((n) => {
      const extra = quitRules.offersFor(person, n);
      return extra.pulls.length === 5 && extra.instead.length === 4 && extra.pulls.every(Boolean);
    }),
  );
});

test('things it is not safe to stop alone', () => {
  for (const reminders of [
    'Alcohol',
    'Álcool',
    'Drinking',
    'Beer',
    'Cerveja',
    'Vinho',
    'Xanax',
    'Sleeping pills',
    'Zolpidem',
    'Tramadol',
    'Drinks',
  ])
    check('care ' + reminders, quitRules.needsCare(reminders));
  for (const reminders of [
    'Energy drinks',
    'Soft drinks',
    'Sugary drinks',
    'Coffee',
    'Cola',
    'Smoking',
    'Porn',
    'Late scrolling',
    'Sugar',
    'Gaming',
    'Imagining things',
  ])
    check('no care ' + reminders, quitRules.needsCare(reminders), false);
});

test('ten minutes of a craving', () => {
  {
    const someone = { ...person, prefs: { wave: { id: 'q1', endsAt: now + 4 * 6e4 } } };
    check('running', quitRules.waveNow(someone, 'q1', now), { left: 240000, share: 0.6 });
    check('another quit', quitRules.waveNow(someone, 'q2', now), null);
    check('over, seen later', quitRules.waveNow(someone, 'q1', now + 14 * 6e4).share, 1);
    check('long over', quitRules.waveNow(someone, 'q1', now + 40 * 6e4), null);
  }
});

test('what the money saved buys', () => {
  check(
    'pays',
    quitRules.keptBuys(
      [
        { name: 'A', price: 129 },
        { name: 'B', price: 40 },
      ],
      156,
    ),
    { name: 'A', left: 0 },
  );
  check(
    'cheapest is near',
    quitRules.keptBuys(
      [
        { name: 'A', price: 129 },
        { name: 'B', price: 40 },
      ],
      15,
    ),
    { name: 'B', left: 25 },
  );
  check('too far', quitRules.keptBuys([{ name: 'A', price: 129 }], 5), null);
  check('none', quitRules.keptBuys(undefined, 5), null);
  check('bought ones are out', quitRules.keptBuys([{ name: 'A', price: 9, done: 'x' }], 50), null);
});

test('the store keeps the plan through a slip', () => {
  {
    setNow('2026-12-25', '10:00');
    let actions = open(store.makeDefaultState());
    const id = actions.addQuit('Late scrolling');
    check('addQuit gives the id', state().quits.at(-1).id, id);
    actions = open();
    actions.updateQuit(id, { plan: { pull: 'bed', instead: 'Read two pages' } });
    check('plan kept', state().quits.at(-1).plan.instead, 'Read two pages');
    setNow('2026-12-30', '10:00');
    actions = open();
    actions.resetQuit(id);
    const quit = state().quits.at(-1);
    check('slip keeps the plan', quit.plan.pull, 'bed');
    check('and five boats', quitRules.quitLook(quit, Date.now()).home, 5);
    const { reminderKey } = feature('remindersConfig');
    const keyOf = (s) => reminderKey(s);
    const someone = state();
    check(
      'reminders again when the wave starts',
      keyOf(someone) !== keyOf({ ...someone, prefs: { ...someone.prefs, wave: { id, endsAt: Date.now() + 6e5 } } }),
    );
    const reminded = { ...someone, reminders: { ...someone.reminders, on: true } };
    check(
      'and when the plan changes',
      keyOf(reminded) !== keyOf({ ...reminded, quits: reminded.quits.map((x) => ({ ...x, plan: { pull: 'evening', instead: 'Z' } })) }),
    );
  }
});
