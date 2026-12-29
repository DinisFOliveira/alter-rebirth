/** Protects what comes in from the Shortcuts app and from the buttons on notifications: each tick on its own day and time, once. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource, hasFile } = require('./harness.cjs');
const { asOf, demoPerson, people } = require('./people.cjs');
if (!hasFile('src/features/shortcutTicks.js')) return void test.skip('Shortcuts are not on this branch');
const app = createApp();
const { dates, feature } = app;
const { shiftDay } = dates;
const shortcutTicks = feature('shortcutTicks');
const tickTimes = feature('tickTimes');

const HABITS = [
  { id: 'c', name: 'Creatine' },
  { id: 's', name: 'Skincare', parts: 'skincare' },
  { id: 'g', name: 'Gym' },
  { id: 'w', name: 'Weigh in' },
  { id: 'r', name: 'Read' },
];
const now = setNow('2026-12-25', '21:30');
const timeAt = (h, m, d = 25) => new Date(2026, 11, d, h, m).getTime();
const person = { habits: HABITS, completions: { '2026-12-25': ['r'] }, parts: {}, tickedAt: { '2026-12-25': { r: '08:00' } } };
test('each tick on its own day and time, once', () => {
  assert.deepStrictEqual(shortcutTicks.tickable(person), ['Creatine', 'Skincare', 'Read']);
  const pressed = (id, at, habit) => JSON.stringify({ id, at, habit });
  const fromPhone = [
    pressed('1', timeAt(23, 50, 24), 'Creatine'),
    pressed('2', timeAt(7, 5), 'creatine '),
    pressed('3', timeAt(7, 10), 'Skincare'),
    pressed('4', timeAt(7, 30), 'Read'),
    pressed('5', timeAt(9, 0), 'Deleted one'),
    'not json',
    pressed('6', timeAt(7, 6), 'Creatine'),
  ];
  const { ticks, ids } = shortcutTicks.readTicks(fromPhone, person, new Set(['9']));
  assert.deepStrictEqual(ids, ['1', '2', '3', '4', '5', '6']);
  assert.equal(ticks.length, 5);
  const patch = shortcutTicks.withTicks(person, ticks);
  // each on its own day, once; the one already there keeps its time; half a skincare isn't a skincare
  assert.deepStrictEqual(patch.completions, { '2026-12-24': ['c'], '2026-12-25': ['r', 'c'] });
  assert.deepStrictEqual(patch.tickedAt, { '2026-12-24': { c: '23:50' }, '2026-12-25': { r: '08:00', c: '07:05' } });
  assert.deepStrictEqual(patch.parts, { '2026-12-25': { s: ['am'] } });
  assert.deepStrictEqual(person.completions, { '2026-12-25': ['r'] });
  // the evening part finishes it
  const timed = tickTimes.withTickTimes(person, { ...person, ...patch }, now);
  assert.equal(timed.tickedAt['2026-12-25'].c, '07:05');
  assert.equal(timed.tickedAt['2026-12-24'].c, '23:50');
  const evening = shortcutTicks.withTicks(timed, shortcutTicks.readTicks([pressed('7', timeAt(21, 20), 'Skincare')], timed).ticks);
  assert.ok(evening.completions['2026-12-25'].includes('s'));
  assert.deepStrictEqual(evening.parts['2026-12-25'].s, ['am', 'pm']);
  // by hand still gets the time it is now, and nothing new changes nothing
  assert.equal(
    tickTimes.withTickTimes(
      timed,
      { ...timed, completions: { ...timed.completions, '2026-12-25': [...timed.completions['2026-12-25'], 'g'] } },
      now,
    ).tickedAt['2026-12-25'].g,
    '21:30',
  );
  assert.deepStrictEqual(
    shortcutTicks.withTicks(
      timed,
      ticks.filter((x) => x.habit.id === 'c'),
    ),
    {},
  );
  assert.deepStrictEqual(shortcutTicks.readTicks(fromPhone, person, new Set(ids)).ticks, []);
  assert.deepStrictEqual(shortcutTicks.withTicks(person, []), {});
});

test('what the app asks for exists in Swift', () => {
  const swift = readSource('modules/alter-shortcuts/ios/AlterShortcutsModule.swift');
  const sync = readSource('src/features/ShortcutsSync.ios.js');
  for (const [, n] of sync.matchAll(/native\.(\w+)\(/g)) if (n !== 'addListener') assert.ok(swift.includes(`Function("${n}")`), n);
});

const remindersConfig = feature('remindersConfig');
const notifyAnswers = feature('notifyAnswers');
const today = '2026-12-25';
const yesterday = '2026-12-24';
const timeAt2 = (day, hhmm) => setNow(day, hhmm).getTime();
const demo = demoPerson(app, today, 1);
const habit = demo.habits.find((h) => !feature('selfTicks').howItTicks(h.name) && !h.per && !h.parts);
demo.completions[today] = [];
demo.completions[yesterday] = (demo.completions[yesterday] || []).filter((x) => x !== habit.id);
const answered = (about, day, hhmm) => {
  const presses = [JSON.stringify({ id: `${day}${hhmm}`, at: timeAt2(day, hhmm), habit: habit.name, ...(about ? { day: about } : {}) })];
  const { ticks, ids } = shortcutTicks.readTicks(presses, demo);
  return { ...shortcutTicks.withTicks(demo, ticks), ids, n: ticks.length };
};
test('"Did it": the day the reminder was for, not the day of the press', () => {
  let result = answered(today, today, '21:31');
  assert.ok(
    result.completions[today].includes(habit.id) && result.tickedAt[today][habit.id] === '21:31',
    `"Did it" on ${habit.name} at 21:31: today, 21:31`,
  );
  result = answered(yesterday, today, '00:20');
  assert.ok(
    result.completions[yesterday].includes(habit.id) && !result.completions[today]?.includes(habit.id),
    'pressed at 00:20 on last night’s reminder: the day the reminder was for',
  );
  result = answered(yesterday, today, '09:10');
  assert.ok(result.completions[yesterday].includes(habit.id), 'pressed the next morning: still yesterday’s');
  result = answered('2026-12-21', today, '09:10');
  assert.ok(result.n === 0 && result.ids.length === 1, 'pressed on one four days old: doesn’t count, and isn’t kept waiting');
  result = answered(null, today, '15:00');
  assert.ok(result.completions[today].includes(habit.id), 'from the Shortcuts app (no day): as before');
  {
    const presses = [
      JSON.stringify({ id: 'a', at: timeAt2(today, '21:31'), habit: habit.name, day: today }),
      JSON.stringify({ id: 'b', at: timeAt2(today, '21:32'), habit: habit.name, day: today }),
    ];
    const after = shortcutTicks.withTicks(demo, shortcutTicks.readTicks(presses, demo).ticks);
    assert.ok(after.completions[today].filter((i) => i === habit.id).length === 1, 'pressed twice: one tick');
    assert.ok(
      shortcutTicks.readTicks([JSON.stringify({ id: 'c', at: timeAt2(today, '21:31'), habit: 'Gone habit', day: today })], demo).ticks
        .length === 0,
      'the habit was deleted meanwhile: nothing',
    );
  }
});

test('"Going to sleep" and "Done today"', () => {
  const said = (kind, day, hhmm, st = demo) =>
    notifyAnswers.withAnswers(st, notifyAnswers.readAnswers([JSON.stringify({ id: 'q', kind, at: timeAt2(day, hhmm) })]).answers);
  assert.ok(said('bed', yesterday, '23:40').bedTaps[today] === '23:40', '"Going to sleep" at 23:40: tonight, waking up tomorrow');
  assert.ok(said('bed', today, '00:50').bedTaps[today] === '00:50', 'at 00:50: the same night');
  assert.ok(!said('bed', today, '11:00').bedTaps, 'pressed at 11:00 while clearing notifications: ignored');
  assert.ok(said('haircut', today, '18:00').haircut === today, 'haircut "Done today": noted');
  assert.ok(
    !notifyAnswers.withAnswers({ ...demo, haircut: today }, [{ kind: 'haircut', at: timeAt2(yesterday, '10:00') }]).haircut,
    'an older answer never undoes a newer date',
  );
  assert.ok(
    notifyAnswers.readAnswers([JSON.stringify({ id: 'z', kind: 'bed', at: 5 })], new Set(['z'])).ids.length === 0,
    'already read: not twice',
  );
});

test('most reminders have a button, and never one that only the app can answer', () => {
  for (const who of ['demo', 'hard', 'fresh']) {
    let sent = 0;
    let withButton = 0;
    const kinds = {};
    for (const seed of [1, 2]) {
      const someone = people(app, { seed })[who];
      const free = someone.habits
        .filter((h) => notifyAnswers.habitButtons([h]).category === 'habit' && !h.per)
        .slice(0, 2)
        .map((h) => h.id);
      const person2 = {
        ...someone,
        prefs: { ...someone.prefs, guide: null, nudges: { [free[0]]: '09:15', [free[1]]: '21:30' } },
        reminders: { on: true },
      };
      for (let i = who === 'fresh' ? 29 : 45; i >= 1; i--) {
        const day = shiftDay(today, -i);
        setNow(day, '06:00');
        const morning = asOf(person2, day, '06:00');
        for (const n of [...remindersConfig.daysReminders(morning, day, day), ...remindersConfig.daysNudges(morning, day, day)]) {
          setNow(day, n.at);
          const asSeen = asOf(person2, day, n.at);
          const live = [...remindersConfig.daysReminders(asSeen, day, day), ...remindersConfig.daysNudges(asSeen, day, day)].find(
            (x) => x.key === n.key,
          );
          if (!live) continue;
          sent++;
          if (live.category) {
            withButton++;
            const k = n.key.split('-')[0];
            kinds[k] = (kinds[k] || 0) + 1;
          }
        }
      }
    }
    assert.ok(withButton > sent / 3, `${who}: ${withButton} of ${sent} with a button, ${Object.keys(kinds)}`);
  }
  {
    const person2 = {
      ...demo,
      prefs: { ...demo.prefs, guide: null, nudges: Object.fromEntries(demo.habits.map((h) => [h.id, '10:00'])) },
      reminders: { on: true },
    };
    setNow(today, '08:00');
    const presses = remindersConfig.daysNudges({ ...person2, completions: {} }, today, today);
    const canTick = (x) => !x.category || !notifyAnswers.BUTTONS[x.category].some((b) => b.id === 'done');
    const onlyTheApp = feature('selfTicks').onlyTheApp;
    assert.ok(
      presses.length > 0 && presses.every((x) => (x.habits || []).some(onlyTheApp) === canTick(x)),
      'no "Did it" on habits only the app can know: ' +
        presses
          .filter(canTick)
          .map((x) => x.title)
          .join(', '),
    );
    assert.ok(
      presses.every((x) => !x.category || notifyAnswers.BUTTONS[x.category]),
      'every group of buttons exists',
    );
  }
});

test('"In an hour" and "Not today"', () => {
  {
    const sayTo = (kind, day, hhmm, habits = [habit.name], about = day, st = demo) => ({
      ...st,
      ...notifyAnswers.withAnswers(
        st,
        notifyAnswers.readAnswers([JSON.stringify({ id: 'l', kind, at: timeAt2(day, hhmm), habits, day: about })]).answers,
      ),
    });
    let after = sayTo('later', today, '21:31');
    assert.ok(
      after.prefs.later.length === 1 && after.prefs.later[0].at === timeAt2(today, '22:31') && after.prefs.later[0].day === today,
      'later at 21:31: 22:31',
    );
    setNow(today, '21:32');
    let again = remindersConfig.laterNudges(after, timeAt2(today, '21:32'));
    assert.ok(again.length === 1 && again[0].habits[0] === habit.name, 'and it comes back with its buttons');
    assert.ok(
      remindersConfig.laterNudges({ ...after, completions: { ...after.completions, [today]: [habit.id] } }, timeAt2(today, '21:32'))
        .length === 0,
      'done meanwhile: it stays away',
    );
    after = sayTo('later', today, '23:20');
    assert.ok(after.prefs.later[0].at === timeAt2(today, '23:55'), 'later at 23:20: 23:55');
    after = sayTo('later', today, '23:52');
    assert.ok(!after.prefs.later?.length, 'later at 23:52: the day is over');
    after = sayTo('skip', today, '21:31');
    assert.ok(after.prefs.dropped.day === today && after.prefs.dropped.ids.includes(habit.id), 'not today: left alone today');
    after = sayTo('skip', today, '09:00', [habit.name], yesterday);
    assert.ok(after.prefs.dropped?.day !== today || !after.prefs.dropped.ids.includes(habit.id), 'on yesterday’s: nothing about today');
    after = sayTo('skip', today, '09:00', ['Gone habit']);
    assert.ok(!after.prefs.dropped?.ids?.length || after.prefs.dropped === demo.prefs.dropped, 'a deleted habit: nothing');
  }
});

test('"Log a spend": one without an amount, another currency, and a try with nothing in it', () => {
  const shortcutSpends = feature('shortcutSpends');
  const day = '2026-12-26';
  setNow(day, '12:00');
  const noon = Date.now();
  const spend = (id, amount, place, at = noon) => JSON.stringify({ id, at, amount, place });
  let read = shortcutSpends.readSpends([
    spend('a', '€4.50', 'Café'),
    spend('b', '', ''),
    spend('c', '', 'Bakery'),
    spend('d', '$12.00', 'Shop'),
  ]);
  assert.deepEqual(
    read.ready.map((p) => [p.id, p.amount, p.place]),
    [['a', 4.5, 'Café']],
  );
  assert.deepEqual(
    read.odd.map((p) => p.id),
    ['c', 'd'],
  );
  assert.equal(read.tried, true);
  assert.deepEqual(read.ids, ['a', 'b']);
  read = shortcutSpends.readSpends([spend('b', '  ', '')]);
  assert.equal(read.tried, true);
  assert.equal(read.ready.length + read.odd.length, 0);
  assert.deepEqual(read.ids, ['b'], 'a try is forgotten afterwards');
  assert.equal(shortcutSpends.readSpends([spend('b', '', '')], new Set(['b'])).tried, false, 'told once');
  assert.equal(shortcutSpends.readSpends([spend('a', '4,50 €', 'Café'), spend('e', '4,50 €', 'Café', noon + 5000)]).ready.length, 1);
});

test('the guides name what the app really gives Shortcuts', () => {
  const sourceOf = (f) => readSource(f);
  const swift2 = sourceOf('modules/alter-shortcuts/app/AlterIntents.swift');
  const titles = [...swift2.matchAll(/static let title: LocalizedStringResource = "([^"]+)"/g)].map((m) => m[1]);
  for (const [file, name] of [
    ['PaySheet', 'Log a spend'],
    ['WayAccount', 'Read a transfer'],
    ['HabitAuto', 'Habit done'],
    ['WatchTrain', 'Workout started'],
    ['ScreenTimeCard', 'App closed'],
  ]) {
    const text = sourceOf(`src/features/${file}.js`);
    assert.ok(titles.includes(name), name);
    assert.ok(text.includes(name), file);
    assert.ok(!/make a new shortcut|Linking/.test(text), file + ' still has the old way');
  }
  assert.ok(/var amount: String\?/.test(swift2));
  assert.ok(!sourceOf('src/features/PaySheet.js').includes('alterrebirth://'));
});

test('payments sent by a Shortcuts automation', () => {
  const { readSpends, withSpends } = feature('shortcutSpends');
  const at = new Date(2026, 11, 23, 23, 58).getTime();
  const paid = (id, amount, place, time = at) => JSON.stringify({ id, at: time, amount, place });
  const { ready, odd, ids } = readSpends([
    paid('1', '€4.50', 'Café'),
    paid('2', '€4.50', 'Café', at + 5000), // the same payment, told twice
    paid('3', '12,30 €', 'Clothes shop'),
    paid('4', '$9.99', 'Shop'),
    paid('5', '', 'Kiosk'),
    '{bad',
    paid('6', '€4.50', 'Café', at + 60000),
  ]);
  assert.deepEqual(
    ready.map((x) => [x.id, x.day, x.amount, x.place]),
    [
      ['1', '2026-12-23', 4.5, 'Café'],
      ['3', '2026-12-23', 12.3, 'Clothes shop'],
      ['6', '2026-12-23', 4.5, 'Café'],
    ],
  );
  assert.deepEqual(
    odd.map((x) => x.id),
    ['4', '5'],
  );
  assert.deepEqual(ids, ['1', '2', '3', '6']);
  const link = feature('spendLink').readSpendLink(odd[0].link);
  assert.deepEqual([link.amount, link.place, link.foreign], [9.99, 'Shop', true]);
  assert.equal(readSpends([paid('1', '€4.50', 'Café')], new Set(['1'])).ready.length, 0);

  const before = { money: { log: [{ id: '0', amount: 3, cat: 'fun', note: 'Café' }], noSpend: { '2026-12-23': true } } };
  const after = withSpends(before, ready);
  assert.equal(after.money.log.length, 4);
  assert.deepEqual(after.money.noSpend, {});
  assert.deepEqual(after.money.log[1], { id: '1', day: '2026-12-23', amount: 4.5, cat: 'fun', note: 'Café', src: 'pay' });
  assert.deepEqual(withSpends(after, ready), {}, 'twice changes nothing');
});

test('the card of a payment says which account it leaves', () => {
  const { readSpends, withSpends } = feature('shortcutSpends');
  const at = (h) => new Date(2026, 11, 23, h).getTime();
  setNow('2026-12-23', '20:00');
  const accounts = [
    { id: 'b', name: 'My bank', kind: 'bank', value: 500, at: at(9) },
    { id: 'r', name: 'Revolut', kind: 'card', app: 'revolut', value: 100, at: at(9) },
  ];
  const paid = (id, amount, card, h) => JSON.stringify({ id, at: at(h), amount, place: 'Café', card });
  const { ready } = readSpends([paid('1', '€4.50', 'Revolut Visa', 12), paid('2', '€10', 'Debit', 13), paid('3', '€20', undefined, 14), paid('4', '€7', 'Revolut Visa', 8)]);
  const before = { money: { ...feature('money').EMPTY_MONEY, accounts, cards: { debit: 'b' } } };
  const { money } = withSpends(before, ready);
  assert.deepEqual(money.log.map((e) => [e.id, e.acc, e.card]), [['1', 'r', 'Revolut Visa'], ['2', 'b', 'Debit'], ['3', undefined, undefined], ['4', 'r', 'Revolut Visa']]);
  assert.deepEqual(money.accounts.map((a) => a.value), [490, 95.5], 'the one from before you typed the balance is in it already');
});
