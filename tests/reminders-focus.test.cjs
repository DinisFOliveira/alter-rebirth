/** Protects reminders around a focus block: they wait for it to end, and what was held comes once. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, fakeNotifications, setNow } = require('./harness.cjs');
const { asOf, people } = require('./people.cjs');
const phone = fakeNotifications();
const app = createApp({ mocks: { 'expo-notifications': phone.module } });
const { feature, store } = app;
const today = '2026-12-15';
const MIN = 60000;

const clock = (ms) => new Date(ms).toTimeString().slice(0, 5);
const waitingAt = async (s, t, day = today) => {
  setNow(day, t);
  await feature('reminders').syncReminders(s);
  return phone.waiting();
};
const demo = people(app, { seed: 2 }).demo;
const focusing = (t0, len, extra = {}) => {
  const startedAt = setNow(today, t0).getTime();
  const person = asOf(demo, today, t0);
  return {
    ...person,
    reminders: { on: true, times: {}, off: {}, schedule: { bed: '23:45', wake: '07:30' } },
    timer: { mode: 'focus', startedAt: startedAt, endsAt: startedAt + len * MIN },
    prefs: { ...person.prefs, guide: 'coach' },
    ...extra,
  };
};
test('they wait for the end of the block, and say what was held', async () => {
  let person = focusing('20:45', 90);
  let waiting = await waitingAt(person, '20:46');
  assert.ok(!waiting.some((x) => x.at >= person.timer.startedAt && x.at < person.timer.endsAt));
  assert.match(waiting[0].body, / Then: .*log your food/);
  // left early: what was held comes a minute later, once
  let leftEarly = await waitingAt({ ...person, timer: null }, '21:40');
  assert.ok(
    leftEarly.some((x) => clock(x.at) === '21:41'),
    leftEarly
      .slice(0, 3)
      .map((x) => clock(x.at))
      .join(),
  );
  leftEarly = await waitingAt({ ...person, timer: null }, '21:45');
  assert.ok(!leftEarly.some((x) => x.at < setNow(today, '21:46').getTime()));
  person = focusing('23:00', 90);
  waiting = await waitingAt(person, '23:01');
  assert.match(waiting[0].body, /get to bed/);
  const readId = demo.habits.find((h) => h.name === 'Read').id;
  const startedAt = setNow(today, '20:50').getTime();
  person = focusing('20:50', 20, {
    timer: null,
    habitTimers: { [readId]: { day: today, total: 20 * MIN, left: 20 * MIN, endsAt: startedAt + 20 * MIN } },
  });
  waiting = await waitingAt(person, '20:51');
  assert.match(waiting[0].body, /log your food/);
  person = focusing('20:45', 90);
  person.prefs = { ...person.prefs, nudges: { [readId]: '21:15' } };
  waiting = await waitingAt(person, '20:46');
  assert.ok(waiting.some((x) => clock(x.at) === '21:15'));
  for (const x of [{ timer: undefined, habitTimers: undefined }, { prefs: undefined, timer: null }, { reminders: undefined }])
    await waitingAt({ ...focusing('20:45', 90), ...x }, '20:46');
});

test('a haircut paid for counts as one', () => {
  const { lastHaircut, haircutStatus } = feature('life');
  const { guessCat } = feature('money');
  const fresh = store.makeDefaultState();
  setNow('2026-12-21', '10:00');
  const payment = (note, day) => ({ id: 'x' + day, day, amount: 12, note, cat: guessCat(fresh, note), src: 'pay' });
  const withPayments = (x, log) => ({ ...fresh, ...x, money: { ...fresh.money, log } });
  assert.equal(haircutStatus(withPayments({}, [payment('Barbearia Central', '2026-12-10')]), '2026-12-21'), null);
  assert.equal(lastHaircut(withPayments({ haircut: '2026-11-10' }, [payment('Barbearia Central', '2026-12-10')])), '2026-12-10');
  assert.equal(
    lastHaircut(withPayments({ haircut: '2026-12-07', haircutSaid: '2026-12-14' }, [payment('Barber', '2026-12-10')])),
    '2026-12-07',
  );
  assert.equal(lastHaircut(withPayments({ haircut: '2026-11-10' }, [payment('Farmácia Barbosa', '2026-12-10')])), '2026-11-10');
  assert.equal(lastHaircut({ ...fresh, haircut: '2026-11-10', money: undefined }), '2026-11-10');
});

test('a typing mistake is not a record', () => {
  const { isOddSet, setScore } = feature('training');
  const isOdd = (p, q) => isOddSet({ kg: q[0], reps: q[1] }, setScore({ kg: p[0], reps: p[1] }));
  assert.ok(isOdd([60, 8], [600, 8]));
  assert.ok(isOdd([60, 8], [60, 88]));
  assert.ok(!isOdd([20, 8], [40, 8]));
  assert.ok(!isOdd([0, 10], [5, 6]));
  assert.ok(!isOddSet({ kg: 600, reps: 8 }, 0));
  assert.ok(!isOddSet({ kg: null, reps: 10 }, 60));
});
