/** Protects the notifications: what is scheduled and when, the rest timer, being away, and the buttons iOS knows. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, fakeNotifications } = require('./harness.cjs');

const phone = fakeNotifications();
const app = createApp({ mocks: { 'expo-notifications': phone.module } });
const { dates, feature } = app;
const reminders = feature('reminders');
const remindersConfig = feature('remindersConfig');
const { EMPTY_MONEY } = feature('money');
const DAY = 864e5;
const soon = () => new Promise((done) => setTimeout(done, 30));

const sleeping = (bed, wake, times = {}) => ({ on: true, schedule: { bed, wake }, times });
test('the hours follow when you sleep, unless you picked them', () => {
  const timeOf = (s, k) => remindersConfig.timeOf(s, k);
  assert.deepEqual(
    ['weigh', 'food', 'review', 'core', 'bed'].map((k) => timeOf({}, k)),
    ['07:30', '21:00', '22:00', '23:00', '23:15'],
  );

  assert.deepEqual(
    ['weigh', 'food', 'review', 'core'].map((k) => timeOf(sleeping('22:30', '06:45'), k)),
    ['07:00', '21:00', '21:30', '21:15'],
  );
  assert.deepEqual(
    ['weigh', 'food', 'review', 'core'].map((k) => timeOf(sleeping('00:30', '08:00'), k)),
    ['08:15', '21:00', '22:00', '23:00'],
  );
  assert.deepEqual(
    ['weigh', 'review', 'core'].map((k) => timeOf(sleeping('22:30', '06:45', { review: '22:15', weigh: '06:30' }), k)),
    ['06:30', '22:15', '21:15'],
  );
  const lastCheck = remindersConfig.REMINDERS.find((r) => r.key === 'core');
  assert.deepEqual(
    [sleeping('22:30', '06:45'), {}, { times: { core: '23:45' } }, { times: { core: '21:00' } }, { times: { core: '09:00' } }].map((s) =>
      remindersConfig.reminderTitle(lastCheck, s),
    ),
    ['⏳ 3 hours left today', '⏳ One hour left today', '⏳ Minutes left today', '⏳ 3 hours left today', '⏳ Before today ends'],
  );
});

test('the notifications of the next days', async () => {
  const now = setNow('2026-12-16', '14:00');
  const key = dates.dayKey;
  const person = {
    habits: [
      { id: 'a', name: 'Protein', xp: 10 },
      { id: 'b', name: 'Walk', xp: 10 },
    ],
    completions: {},
    journal: {},
    body: { weights: {}, food: {}, inbody: [] },
    training: { sessions: {}, program: null },
    program: { startDay: key(now), judgeFrom: key(now), coreIds: ['a', 'b'], coreHistory: [{ from: key(now), ids: ['a', 'b'] }] },
    quits: [{ id: 'q', name: 'Smoking', startedAt: Date.now() - 6.5 * 864e5 }],
    money: {
      ...EMPTY_MONEY,
      subs: [{ id: 's', name: 'Music', amount: 7.99, dayOfMonth: new Date(Date.now() + 2 * 864e5).getDate(), since: '2020-01-01' }],
    },
    haircut: null,
    focus: {},
    vacations: [],
    social: { log: [] },
    plan: {},
    prefs: {},
    habitTimers: {},
    nutrition: {},
    sleep: {},
    timer: { mode: 'focus', startedAt: Date.now(), endsAt: Date.now() + 50 * 60000 },
    reminders: { ...sleeping('22:30', '06:45', { bed: '22:00' }) },
  };
  await reminders.syncReminders(person);
  const scheduled = phone.waiting().map((x) => [x.at, x.title, x.body]);
  assert.ok(scheduled.length > 15 && scheduled.length <= 40, 'count ' + scheduled.length);
  assert.ok(scheduled.every((o) => o[0] > new Date() && !/undefined|NaN|null/.test(o[1] + o[2])));
  assert.ok(
    scheduled.some((o) => /Take 10 minutes/.test(o[2])),
    'long block, long break',
  );
  assert.ok(scheduled.some((o) => /1 week free/.test(o[1])));
  assert.ok(scheduled.some((o) => /charged tomorrow/.test(o[1])));
});

test('the set that comes next', () => {
  const { nextSet } = feature('training');
  const sets = (...ds) => ds.map((d) => ({ kg: 50, reps: 8, done: !!d }));
  const workout = (...x) => ({ exercises: x.map((sets, i) => ({ name: 'Ex' + i, sets })) });
  assert.deepEqual(nextSet(workout(sets(1, 0, 0), sets(0)), 0), { name: 'Ex0', set: 2, of: 3 });
  assert.deepEqual(nextSet(workout(sets(1, 1), sets(0, 0)), 0), { name: 'Ex1', set: 1, of: 2 });
  assert.deepEqual(nextSet(workout(sets(0, 0), sets(1, 1)), 1), { name: 'Ex0', set: 1, of: 2 });
  assert.equal(nextSet(workout(sets(1), sets(1)), 0), null);
  assert.equal(nextSet(null, 0), null);
  assert.equal(nextSet(workout(sets(1)), 7), null);
  const warm = (done) => ({ kg: 30, reps: 5, done, type: 'warmup' });
  assert.deepEqual(nextSet(workout([warm(true), warm(false), ...sets(0, 0)]), 0), { name: 'Ex0', set: 2, of: 4 }, 'the next warm-up');
  assert.deepEqual(nextSet(workout([warm(true), warm(false), ...sets(1, 0)]), 0), { name: 'Ex0', set: 4, of: 4 }, 'one you skipped');
  assert.deepEqual(nextSet(workout([warm(true), warm(false), ...sets(1, 1)], sets(0)), 0), { name: 'Ex1', set: 1, of: 1 }, 'and the exercise is done');
});

test('the end of a rest: moved, cancelled, turned off', async () => {
  const person = {
    habits: [],
    completions: {},
    journal: {},
    body: { weights: {}, food: {}, inbody: [] },
    training: { sessions: {}, program: null },
    program: { startDay: '2026-12-01', coreIds: [] },
    quits: [],
    money: { ...EMPTY_MONEY },
    reminders: { on: false },
  };
  const next = { name: 'Bench press', set: 2, of: 3 };
  reminders.remindRest({ endsAt: Date.now() + 90000, next }, person.reminders);
  reminders.syncReminders(person);
  await soon();
  assert.equal(phone.waiting().length, 1);
  assert.equal(phone.get('rest').content.body, 'Next: Bench press, set 2 of 3.');
  reminders.remindRest({ endsAt: Date.now() + 30000, next }, person.reminders);
  await soon();
  assert.equal(phone.waiting().length, 1, 'moved, not doubled');
  reminders.syncReminders({ ...person, reminders: { on: false, off: { timer: true } } });
  await soon();
  assert.equal(phone.waiting().length, 0, 'off');
  reminders.remindRest(null, person.reminders);
  reminders.syncReminders(person);
  await soon();
  assert.equal(phone.waiting().length, 0, 'cancelled');
  reminders.remindRest({ endsAt: Date.now() - 5, next }, person.reminders);
  await soon();
  assert.equal(phone.waiting().length, 0, 'past');
  assert.equal((await phone.arrives({ rest: true })).shouldShowBanner, false);
  assert.equal((await phone.arrives({})).shouldPlaySound, true);
  assert.equal((await phone.arrives()).shouldShowList, true);
});

test('near days in full, then only a word after days away', async () => {
  const T = setNow('2026-12-23', '08:00').getTime();
  const base = {
    habits: [{ id: 'a', name: 'Read', emoji: '📖' }],
    completions: {},
    quits: [],
    journal: {},
    body: { weights: {}, food: {}, inbody: [] },
    training: { sessions: {}, program: {} },
    program: { startDay: '2026-12-01', coreIds: ['a'], coreLog: [] },
    plan: {},
    money: { subs: [] },
    vacations: [],
    alterName: 'Nova',
    reminders: { on: true, times: {}, off: {} },
  };

  const schedule = async (s) => {
    await reminders.syncReminders(s);
    return phone.waiting().map((n) => ({
      t: n.title,
      d: Math.round((new Date(n.at).setHours(12, 0, 0, 0) - new Date(T).setHours(12, 0, 0, 0)) / DAY),
      h: new Date(n.at).getHours(),
    }));
  };
  let waiting = await schedule(base);
  assert.ok(waiting.length > 6);
  const perDay = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => waiting.filter((n) => n.d === d).length);
  assert.ok(perDay[1] >= 5, 'days near: ' + perDay);
  assert.deepEqual(perDay.slice(3), [1, 0, 0, 0, 1], 'away: ' + perDay);
  assert.ok(waiting.length < 64);
  assert.deepEqual(
    waiting.filter((n) => n.d >= 3).map((n) => n.t),
    ['👋 Nova is waiting', '👋 Nova is still here'],
  );
  assert.ok(!waiting.some((n) => /InBody/.test(n.t)), 'no scan ever: no nag');
  waiting = await schedule({ ...base, body: { ...base.body, inbody: [{ day: '2026-12-11', weight: 80, fatPct: 15 }] } });
  assert.deepEqual(
    waiting.filter((n) => /InBody/.test(n.t)).map((n) => n.d),
    [2],
  );
  waiting = await schedule({ ...base, reminders: { on: true, times: {}, off: { away: true } } });
  assert.equal(waiting.filter((n) => n.d >= 3).length, 0);
  waiting = await schedule({ ...base, vacations: [{ from: '2026-12-22', to: null }] });
  assert.equal(waiting.filter((n) => /👋/.test(n.t)).length, 0);
  assert.deepEqual(await schedule({ ...base, reminders: { on: false } }), []);
  assert.equal(remindersConfig.awayReminder({}, 4), null);
});

test('every group of buttons reaches iOS, though each call starts from what was there before', async () => {
  const wait = () => new Promise((r) => setTimeout(r, 2));
  let known = [];
  let cached = null;
  const setCategory = async (id, actions) => {
    let current = cached;
    if (!current) {
      const seen = [...known];
      await wait();
      current = cached = seen;
    }
    const next = current.filter((c) => c.id !== id).concat({ id, actions });
    await null;
    cached = next;
    known = next;
  };
  const module = { ...phone.module, setNotificationCategoryAsync: setCategory };
  const other = createApp({ mocks: { 'expo-notifications': module } });
  other.feature('reminders');
  const { BUTTONS } = other.feature('notifyAnswers');
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual(known.map((c) => c.id).sort(), Object.keys(BUTTONS).sort(), 'groups iOS knows: ' + known.map((c) => c.id));
  for (const c of known)
    assert.deepEqual(
      c.actions.map((x) => x.identifier),
      BUTTONS[c.id].map((b) => b.id),
    );
});
