/** Protects when each habit reminds you: pauses, the hour learned from your ticks, calls kept apart, the buttons, and never more than the iPhone keeps. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const pauses = feature('pauses');
const program = feature('program');
const habitReminders = feature('habitReminders');
const remindersConfig = feature('remindersConfig');
const notifyAnswers = feature('notifyAnswers');
const habitRuns = feature('habitRuns');
const habitStats = feature('habitStats');
const { shiftDay } = dates;
const today = '2026-12-25';
setNow(today, '09:00');

const ago = (n) => shiftDay(today, -n);
const habit = (id, name, x = {}) => ({ id, name, emoji: '⭐', stat: 'mind', ...x });
const base = store.makeDefaultState();
const stateWith = (habits, core, x = {}) =>
  store.migrate({
    ...base,
    presetsVersion: 99,
    habits,
    program: {
      ...base.program,
      startDay: ago(60),
      judgeFrom: ago(60),
      coreIds: core,
      coreHistory: [{ from: ago(60), ids: core }],
      planCore: true,
    },
    reminders: { on: true, times: {}, off: {}, schedule: { bed: '23:30', wake: '07:30' } },
    ...x,
  });
const [creatine, reading, skincare, floss, gym, steps] = [
  habit('cr', 'Creatine', { when: 'morning' }),
  habit('rd', 'Read'),
  habit('sk', 'Night skincare'),
  habit('fl', 'Floss', { when: 'evening' }),
  habit('gy', 'Gym', { per: 'week', times: 4 }),
  habit('sp', 'Steps'),
];
const fill = (ids, from, to) => Object.fromEntries(Array.from({ length: from - to + 1 }, (_, i) => [ago(from - i), ids]));

let person;
const tickedSixDays = (o) => ({ tickedAt: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [ago(n), o])) });
const fiveHabits = ['a', 'b', 'c', 'd', 'e'].map((id) => habit(id, 'Habit ' + id));
const personWith = (o, x = {}) =>
  stateWith(
    fiveHabits,
    fiveHabits.map((h) => h.id),
    { ...tickedSixDays(o), ...x },
  );
const sixtyDays = fill(['a', 'b', 'c', 'd'], 60, 1);
const fourCalls = personWith({ a: '14:00', b: '14:10', c: '15:30', d: '15:40', e: '20:00' }, { completions: sixtyDays });
const lastCheck = (y) => remindersConfig.daysReminders(y, today, today).find((r) => r.key === 'core');
test('a habit turned off for a week', () => {
  person = stateWith([creatine, reading], ['cr', 'rd'], { completions: fill(['cr', 'rd'], 20, 1) });
  const paused = { ...person, pauses: pauses.withPause(person, 'rd', today) };
  assert.deepEqual(paused.pauses, { rd: [{ from: today, to: shiftDay(today, 6) }] });
  assert.ok(
    pauses.isPaused(paused, 'rd', shiftDay(today, 6)) &&
      !pauses.isPaused(paused, 'rd', shiftDay(today, 7)) &&
      !pauses.isPaused(paused, 'rd', ago(1)),
  );
  assert.deepEqual(program.coreFor(paused, today), ['cr']);
  assert.deepEqual(program.coreFor(paused, ago(1)), ['cr', 'rd']);
  assert.ok(program.isPerfectDay({ ...paused, completions: { ...paused.completions, [today]: ['cr'] } }, today));
  assert.ok(!program.isPerfectDay({ ...person, completions: { ...person.completions, [today]: ['cr'] } }, today));
  // a run waits and goes on; the plant doesn't shrink
  setNow(shiftDay(today, 9), '09:00');
  const later = shiftDay(today, 9);
  const both = {
    ...paused,
    completions: {
      ...paused.completions,
      ...Object.fromEntries([7, 8, 9].map((n) => [shiftDay(today, n), ['cr', 'rd']])),
      ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((n) => [shiftDay(today, n), ['cr']])),
    },
  };
  assert.equal(habitRuns.habitStreak(both, 'rd', new Date()), 23);
  assert.equal(habitRuns.habitStreak({ ...both, pauses: {} }, 'rd', new Date()), 3);
  assert.equal(habitStats.habitStats(both, reading, later).best, 23);
  assert.ok(habitStats.habitStats(both, reading, later).strength > habitStats.habitStats({ ...both, pauses: {} }, reading, later).strength);
  assert.ok(feature('progression').progression(both, later).streak >= 29, 'the days stay perfect');
  setNow(today, '09:00');
  // longer, no more than 60 days, and back
  let longer = paused;
  for (let i = 0; i < 12; i++) longer = { ...longer, pauses: pauses.withPause(longer, 'rd', today) };
  assert.equal(longer.pauses.rd[0].to, shiftDay(today, 59));
  assert.equal(longer.pauses.rd.length, 1);
  assert.deepEqual(pauses.withoutPause(paused, 'rd', today), {});
  assert.deepEqual(pauses.withoutPause(paused, 'rd', shiftDay(today, 2)), { rd: [{ from: today, to: shiftDay(today, 1) }] });
  assert.deepEqual(pauses.withoutPause({ pauses: {} }, 'x', today), {});
  assert.equal(pauses.habitsOn(person, today).length, 2);
  assert.equal(pauses.habitsOn(paused, today).length, 1);
  assert.ok(!JSON.stringify(feature('widgetData').habitGroups(paused, today)).includes('"rd"'));
  assert.ok(
    !feature('alterLines')
      .missingHabits(paused, new Date())
      .some((h) => h.id === 'rd'),
  );
  // everything off: not judged
  const allPaused = { ...person, pauses: pauses.withPause({ pauses: pauses.withPause(person, 'rd', today) }, 'cr', today) };
  assert.deepEqual(program.coreFor(allPaused, today), []);
  assert.ok(!program.hasCore(allPaused, today));
  assert.equal(feature('nextRules').nextCore(allPaused, new Date()).title, 'Nothing today');
});

test('which habits remind you, and how', () => {
  person = stateWith(
    [creatine, reading, skincare, floss, gym, steps, habit('wi', 'Weigh in'), habit('sl', 'Sleep', { kind: 'sleep', goal: 480 })],
    ['cr', 'rd', 'sp', 'wi', 'sl'],
  );
  const wayOf = (x, h) =>
    habitReminders.wayOf(
      x,
      x.habits.find((y) => y.id === h),
    );
  assert.deepEqual(
    ['cr', 'rd', 'sk', 'sp', 'wi', 'sl', 'gy'].map((x) => wayOf(person, x)),
    ['auto', 'auto', 'off', 'off', 'auto', 'off', 'auto'],
  );
  assert.equal(wayOf({ ...person, reminders: { on: false } }, 'cr'), 'off');
  assert.equal(wayOf({ ...person, reminders: { on: false }, prefs: { nudges: { cr: '08:10' } } }, 'cr'), '08:10');
  assert.equal(wayOf({ ...person, prefs: { guide: 'support' } }, 'cr'), 'off');
  assert.equal(wayOf({ ...person, prefs: { guide: 'support' } }, 'wi'), 'auto');
  assert.equal(wayOf({ ...person, reminders: { ...person.reminders, times: { weigh: '07:10' } } }, 'wi'), '07:10');
  assert.equal(wayOf({ ...person, reminders: { ...person.reminders, off: { weigh: true } } }, 'wi'), 'off');
  assert.equal(wayOf({ ...person, reminders: { ...person.reminders, off: { habits: true } } }, 'cr'), 'off');
});

test('the hour is learned from when you tick it', () => {
  const ticked = (id, times) => ({ tickedAt: Object.fromEntries(times.map((t, i) => [ago(i + 1), { [id]: t }])) });
  const autoTime = (h, times, x = {}) => habitReminders.autoTime({ ...person, ...x, ...ticked(h.id, times) }, h);
  assert.equal(autoTime(creatine, []), null, 'no hour yet: only named in the check');
  assert.equal(autoTime(habit('zz', 'Habit z'), []), null);
  assert.equal(autoTime(floss, []), null);
  assert.equal(autoTime(reading, ['14:00', '14:10', '14:05', '13:50', '14:20', '14:00']), '14:35');
  // four of the last five within two hours, the latest of them and a quarter of an hour; three are not enough, and one day off does no harm
  assert.equal(autoTime(reading, ['14:00', '15:10', '14:30', '14:50']), '15:25');
  assert.equal(autoTime(reading, ['14:00', '15:10', '14:30']), null);
  assert.equal(autoTime(reading, ['20:00', '15:10', '14:30', '14:50', '14:00']), '15:25');
  assert.equal(autoTime(reading, ['20:00', '10:10', '14:30', '14:50', '14:00']), null);
  assert.equal(
    autoTime(reading, ['20:00', '20:10', '20:30', '19:50', '14:00', '14:00', '14:00']),
    '20:45',
    'the new hour, not the old one',
  );
  assert.equal(autoTime(creatine, ['08:00', '08:10', '08:20', '08:00', '09:00', '08:15']), '09:15');
  assert.equal(autoTime(creatine, ['14:00', '14:10', '14:00', '14:00', '15:00']), null);
  assert.equal(autoTime(floss, ['23:50', '00:20', '23:40', '23:55', '23:50']), '23:00');
  assert.equal(
    autoTime(floss, ['23:50', '00:20', '23:40', '23:55', '23:50'], { reminders: { on: true, schedule: { bed: '00:30', wake: '09:00' } } }),
    '23:30',
  );
});

test('calls are put together or kept apart, and the hours you picked stay', () => {
  const calls = (x, u, b) => habitReminders.habitCalls(x, today, today, u, b).map((c) => c.at + ' ' + c.habits.map((h) => h.id).join(''));
  assert.deepEqual(calls(personWith({ a: '14:00', b: '14:10', c: '15:30', d: '15:40', e: '20:00' })), ['14:25 ab', '15:55 cd', '20:15 e']);
  let spread = calls(personWith({ a: '14:00', b: '14:25', c: '14:50', d: '15:15', e: '15:40' }));
  assert.equal(spread.length, 2, spread.join());
  const mins = spread.map((x) => +x.slice(0, 2) * 60 + +x.slice(3, 5));
  assert.ok(mins[1] - mins[0] >= 45);
  assert.deepEqual(
    calls(
      personWith(
        { a: '14:00', b: '14:10', c: '15:30', d: '15:40', e: '20:00' },
        { prefs: { nudges: { b: '14:40', c: '11:11', e: '11:11' } } },
      ),
    ),
    ['11:11 ce', '14:40 ba', '15:55 d'],
  );
  assert.deepEqual(
    calls(personWith({ a: '22:00', b: '14:10', c: '14:10', d: '14:10', e: '14:10' }), '23:00'),
    ['14:25 bcde'],
    'the last one waits for the check',
  );
  assert.deepEqual(calls(personWith({ a: '14:00', b: '14:00', c: '14:00', d: '14:00', e: '14:00' }), null, ['14:30']), ['15:15 abcde']);
  // every pair at least 45 min apart, whatever the hours (and never one you picked moved)
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const someTime = () =>
    String(6 + Math.floor(random() * 17)).padStart(2, '0') + ':' + String(Math.floor(random() * 12) * 5).padStart(2, '0');
  for (let k = 0; k < 400; k++) {
    const o = Object.fromEntries(fiveHabits.map((h) => [h.id, someTime()]));
    const pick = random() < 0.5 ? { a: someTime() } : {};
    const fourCalls = personWith(o, { prefs: { nudges: pick } });
    const l = habitReminders.habitCalls(fourCalls, today, today, '23:00', ['17:30', '21:00']);
    const auto = l.filter((c) => !c.picked).map((c) => +c.at.slice(0, 2) * 60 + +c.at.slice(3));
    for (let i = 1; i < auto.length; i++) assert.ok(auto[i] - auto[i - 1] >= 45, JSON.stringify([o, l.map((c) => c.at)]));
    for (const m of auto) {
      assert.ok(m < 22 * 60 + 15);
      for (const b of [17.5 * 60, 21 * 60]) assert.ok(Math.abs(m - b) >= 45);
    }
    if (pick.a) assert.ok(l.some((c) => c.picked && c.at === pick.a));
    const ids = l.flatMap((c) => c.habits.map((h) => h.id));
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('what the notifications say', () => {
  const nudges = remindersConfig.daysNudges(fourCalls, today, today);
  assert.deepEqual(
    nudges.map((n) => [n.at, n.title, n.category]),
    [
      ['14:25', 'Habit a and Habit b', 'both'],
      ['15:55', 'Habit c and Habit d', 'both'],
      ['20:15', '⭐ Habit e', 'habit'],
    ],
  );
  assert.deepEqual(nudges[0].habits, ['Habit a', 'Habit b']);
  assert.deepEqual(remindersConfig.daysNudges({ ...fourCalls, completions: { ...sixtyDays, [today]: ['a'] } }, today, today)[0].habits, [
    'Habit b',
  ]);
  assert.equal(remindersConfig.daysNudges({ ...fourCalls, prefs: { dropped: { day: today, ids: ['e'] } } }, today, today).length, 2);
  assert.equal(remindersConfig.daysNudges({ ...fourCalls, vacations: [{ from: today, to: today, why: 'ill' }] }, today, today).length, 0);
  assert.equal(remindersConfig.daysNudges({ ...fourCalls, pauses: pauses.withPause(fourCalls, 'e', today) }, today, today).length, 2);
  const together = stateWith(
    fiveHabits,
    fiveHabits.map((h) => h.id),
    tickedSixDays({ a: '14:00', b: '14:00', c: '14:00', d: '14:00', e: '14:00' }),
  );
  assert.equal(remindersConfig.daysNudges(together, today, today)[0].title, '5 habits');
  assert.ok(remindersConfig.daysNudges(together, today, today)[0].body.endsWith('Habit d and Habit e.'));
  const nineDays = { ...fourCalls, completions: fill(['e'], 9, 1) };
  assert.equal(remindersConfig.daysNudges(nineDays, today, today).at(-1).body, '9 days in a row so far.');
  assert.equal(remindersConfig.daysNudges(nineDays, shiftDay(today, 1), today).at(-1).body, 'Still open today.');
  // the check at the end leaves out what you said no to
  assert.ok(lastCheck(fourCalls).body.includes('Habit a'));
  assert.deepEqual(lastCheck(fourCalls).left.length, 5);
  assert.ok(!lastCheck({ ...fourCalls, prefs: { dropped: { day: today, ids: ['a'] } } }).body.includes('Habit a'));
  assert.equal(lastCheck({ ...fourCalls, prefs: { dropped: { day: today, ids: ['a', 'b', 'c', 'd', 'e'] } } }), undefined);
  const one = lastCheck({ ...fourCalls, completions: { ...sixtyDays, [today]: ['a', 'b', 'c', 'd'] } });
  assert.equal(one.category, 'last');
  assert.deepEqual(one.habits, ['Habit e']);
  // weigh in is the habit's own now
  person = { ...person, body: { ...person.body, weights: { [ago(3)]: 80 } } };
  const weighIn = (y) => remindersConfig.daysReminders(y, today, today).find((r) => r.key === 'weigh');
  assert.equal(weighIn(person).at, '07:45');
  assert.equal(weighIn(person).category, 'self');
  assert.equal(weighIn({ ...person, prefs: { nudges: { wi: '06:55' } } }).at, '06:55');
  assert.equal(weighIn({ ...person, prefs: { nudges: { wi: 'off' } } }), undefined);
  assert.ok(
    !remindersConfig.daysNudges({ ...person, prefs: { nudges: { wi: '06:55' } } }, today, today).some((n) => /Weigh/.test(n.title)),
  );
  assert.ok(
    remindersConfig
      .daysNudges({ ...person, reminders: { on: false }, prefs: { nudges: { wi: '06:55' } } }, today, today)
      .some((n) => /Weigh/.test(n.title)),
  );
});

test('the buttons: later and not today', () => {
  const atTime = (t) => setNow(today, t).getTime();
  const postponed = notifyAnswers.withAnswers(fourCalls, [
    { kind: 'later', at: atTime('14:26'), habits: ['Habit a', 'Habit b'], day: today },
  ]);
  assert.equal(postponed.prefs.later[0].at, atTime('15:26'));
  assert.deepEqual(postponed.prefs.later[0].ids, ['a', 'b']);
  setNow(today, '14:30');
  let later = remindersConfig.laterNudges({ ...fourCalls, ...postponed }, new Date().getTime());
  assert.equal(later.length, 1);
  assert.equal(later[0].category, 'both');
  assert.equal(
    remindersConfig.laterNudges({ ...fourCalls, ...postponed, completions: { ...sixtyDays, [today]: ['a', 'b'] } }, new Date().getTime())
      .length,
    0,
  );
  assert.deepEqual(
    remindersConfig.laterNudges({ ...fourCalls, ...postponed, completions: { ...sixtyDays, [today]: ['a'] } }, new Date().getTime())[0]
      .habits,
    ['Habit b'],
  );
  assert.equal(notifyAnswers.laterAt(atTime('23:30')), atTime('23:55'));
  assert.equal(notifyAnswers.laterAt(atTime('23:52')), null);
  const skipped = notifyAnswers.withAnswers({ ...fourCalls, prefs: { dropped: { day: today, ids: ['e'] } } }, [
    { kind: 'skip', at: atTime('14:26'), habits: ['Habit a'], day: today },
  ]);
  assert.deepEqual(skipped.prefs.dropped, { day: today, ids: ['e', 'a'] });
  assert.deepEqual(notifyAnswers.withAnswers(fourCalls, [{ kind: 'skip', at: atTime('08:00'), habits: ['Habit a'], day: ago(1) }]), {});
  assert.deepEqual(notifyAnswers.withAnswers(fourCalls, [{ kind: 'later', at: atTime('08:00'), habits: ['gone'], day: today }]), {});
  assert.ok(remindersConfig.reminderKey({ ...fourCalls, ...postponed }, today) !== remindersConfig.reminderKey(fourCalls, today));
  assert.ok(remindersConfig.reminderKey({ ...fourCalls, ...skipped }, today) !== remindersConfig.reminderKey(fourCalls, today));
  for (const [k, b] of Object.entries(notifyAnswers.BUTTONS)) {
    assert.ok(!/[:-]/.test(k));
    assert.ok(b.length <= 3);
  }
});

test('too many at once: it offers to be quieter', () => {
  const sixHabits = stateWith([...fiveHabits, habit('f', 'Habit f')], ['a', 'b', 'c', 'd', 'e', 'f'], {
    ...tickedSixDays({ a: '10:00', b: '11:00', c: '12:00', d: '13:00', e: '14:00', f: '15:00' }),
    completions: fill(['a'], 28, 1),
  });
  setNow(today, '09:00');
  assert.equal(feature('guide').tidy(sixHabits, today).kind, 'many');
  assert.notEqual(feature('guide').tidy({ ...sixHabits, prefs: { quietAsked: true } }, today)?.kind, 'many');
  assert.equal(habitReminders.whyQuiet(sixHabits, fiveHabits[0], today), 'You almost never miss it');
  assert.equal(habitReminders.whyQuiet(sixHabits, fiveHabits[1], today), null);
  const quieter = habitReminders.withQuiet({ ...sixHabits, prefs: { nudges: { b: '10:00' } } }, ['b', 'c']);
  assert.deepEqual(quieter, { a: 'off', b: '10:00', d: 'off', e: 'off', f: 'off' });
  assert.equal(habitReminders.automatic({ ...sixHabits, prefs: { nudges: quieter } }).length, 1);
  for (const h of [...person.habits, ...fiveHabits])
    for (const y of [person, fourCalls]) if (y.habits.includes(h)) assert.ok(remindersConfig.autoNote(y, h).length < 90);
  // some done, the rest "not today": nothing is left to name, so it stays quiet; with one more open it names that one
  assert.equal(
    lastCheck({
      ...fourCalls,
      completions: { ...fourCalls.completions, [today]: ['a', 'b'] },
      prefs: { dropped: { day: today, ids: ['c', 'd', 'e'] } },
    }),
    undefined,
  );
  {
    const c = lastCheck({
      ...fourCalls,
      completions: { ...fourCalls.completions, [today]: ['a', 'b'] },
      prefs: { dropped: { day: today, ids: ['c', 'd'] } },
    });
    assert.deepEqual(c.left.length, 1);
    assert.ok(c.body.includes('Habit e'));
  }
});

test('three days with everything on stay under what the iPhone keeps', () => {
  const allPicked = stateWith(
    fiveHabits,
    fiveHabits.map((h) => h.id),
    { prefs: { nudges: Object.fromEntries(fiveHabits.map((h, i) => [h.id, `1${i}:00`])) } },
  );
  const total = [0, 1, 2].reduce(
    (k, i) =>
      k +
      remindersConfig.daysNudges(allPicked, shiftDay(today, i), today).length +
      remindersConfig.daysReminders(allPicked, shiftDay(today, i), today).length,
    0,
  );
  assert.ok(total < 50, total);
});
