/** Protects the way to an earlier bedtime: from the real one, 15 minutes at a time, only after good nights, and never back. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const { shiftDay } = dates;
const sleep = feature('sleep');
const reminderTimes = feature('reminderTimes');
const today = '2026-12-24';
const now = setNow(today, '09:00');
const inDays = (n) => shiftDay(today, n);

const nightsFrom = (from, list, wake = '08:00') => Object.fromEntries(list.map((bed, i) => [inDays(from + i), { bed, wake }]));
const personWith = (sleep, reminders = {}) => ({ sleep, reminders: { on: true, times: {}, off: {}, ...reminders } });
const lateNights = nightsFrom(-5, ['00:40', '00:50', '01:10', '00:45', '00:30', '00:45']);
// it starts from the real one
let start = sleep.towardsBedtime(personWith(lateNights), { bed: '23:00', wake: '07:30' }, now);
assert.deepEqual(start.schedule, { bed: '00:45', wake: '07:30', goal: '23:00', since: inDays(1) });
assert.equal(start.times.bed, '00:15');
assert.equal(start.nightOff, false);
const afterNights = (beds, from = start) => {
  let someone = { sleep: { ...lateNights }, reminders: from };
  const out = [];
  beds.forEach((bed, i) => {
    if (bed) someone = { ...someone, sleep: { ...someone.sleep, [inDays(1 + i)]: { bed, wake: '07:30' } } };
    someone = { ...someone, reminders: sleep.stepBedtime(someone) };
    out.push(someone.reminders.schedule.bed);
  });
  return { s: someone, out };
};
test('where it starts', () => {
  assert.deepEqual(sleep.towardsBedtime(personWith(lateNights), { bed: '00:30', wake: '07:30' }, now).schedule, {
    bed: '00:30',
    wake: '07:30',
  });
  assert.deepEqual(sleep.towardsBedtime(personWith({}), { bed: '23:00', wake: '07:30' }, now).schedule, { bed: '23:00', wake: '07:30' });
  assert.deepEqual(
    sleep.towardsBedtime(personWith(lateNights), { bed: '02:00', wake: '09:00' }, now).schedule,
    { bed: '02:00', wake: '09:00' },
    'later than now is no way to go',
  );
  assert.equal(
    sleep.towardsBedtime(personWith(lateNights, { nightOff: true }), { bed: '23:00', wake: '07:30' }, now).nightOff,
    true,
    'the night screen stays off',
  );
});

test('night by night: three good ones move it 15 minutes', () => {
  assert.deepEqual(afterNights(['00:45', '00:30', '01:00', '00:30']).out, ['00:45', '00:45', '00:30', '00:30']);
  assert.deepEqual(
    afterNights(['00:45', '02:00', '00:45', '00:45', '00:30']).out,
    ['00:45', '00:45', '00:45', '00:45', '00:30'],
    'a bad one starts the count again',
  );
  assert.deepEqual(afterNights(['02:00', '02:00', '02:00', '03:00']).out, Array(4).fill('00:45'), 'bad ones: it waits, it never goes back');
  assert.deepEqual(afterNights(['00:45', null, '00:45', null, '00:30']).out.at(-1), '00:30', 'nights not logged say nothing');
  assert.deepEqual(afterNights(['23:00', '22:00', '23:50']).out.at(-1), '00:30', 'early is good too');
  {
    const someone = afterNights(['00:45', '00:45', '00:45']).s;
    assert.equal(sleep.stepBedtime(someone), someone.reminders, 'the same nights never count twice');
    assert.deepEqual(someone.reminders.schedule, { bed: '00:30', wake: '07:30', goal: '23:00', since: inDays(4), moved: true });
    assert.equal(someone.reminders.times.bed, '00:00');
    assert.deepEqual(sleep.bedtimePath(someone, inDays(3)), { bed: '00:30', next: '00:15', goal: '23:00', left: 3, moved: true });
    assert.equal(sleep.bedtimePath(someone, inDays(4)).moved, false);
    // your own wind-down time keeps its distance
    assert.equal(
      afterNights(['00:45', '00:45', '00:45'], { ...start, times: { bed: '23:30', food: '20:00' } }).s.reminders.times.bed,
      '23:15',
    );
    assert.equal(afterNights(['00:45', '00:45', '00:45'], { ...start, times: { food: '20:00' } }).s.reminders.times.bed, undefined);
    // the night, the reminder and the sleeping alter go by it
    assert.ok(sleep.inNight(someone, '00:30'));
    assert.ok(!sleep.inNight(someone, '00:15'));
    assert.ok(!sleep.isAsleep(someone, '00:15'));
    assert.equal(sleep.nightStart(someone), '00:30');
    assert.equal(reminderTimes.timeOf(someone.reminders, 'bed'), '00:00');
  }
});

test('all the way to the goal, and it stops there', () => {
  {
    let someone = { sleep: { ...lateNights }, reminders: start };
    let i = 1;
    for (; i < 60; i++) {
      someone = { ...someone, sleep: { ...someone.sleep, [inDays(i)]: { bed: someone.reminders.schedule.bed, wake: '07:30' } } };
      const moved = sleep.stepBedtime(someone);
      someone = { ...someone, reminders: moved };
      if (moved.schedule.bed === '23:00') break;
    }
    assert.equal(i, 21);
    assert.deepEqual(sleep.bedtimePath(someone, inDays(i)).goal, '23:00');
    assert.equal(sleep.bedtimePath(someone, inDays(i)).bed, '23:00');
    assert.equal(sleep.bedtimePath(someone, inDays(i + 1)), null, 'nothing left to say');
    for (let k = 1; k < 9; k++) {
      someone = { ...someone, sleep: { ...someone.sleep, [inDays(i + k)]: { bed: '22:00', wake: '07:30' } } };
      assert.equal(sleep.stepBedtime(someone), someone.reminders);
    }
  }
  {
    const smallStep = afterNights(Array(3).fill('00:45'), { ...start, schedule: { ...start.schedule, goal: '00:35' } }).s.reminders;
    assert.equal(smallStep.schedule.bed, '00:35', 'never past the goal');
  }
  // a way that starts before midnight or after it
  assert.equal(
    afterNights(['23:55', '00:05', '00:10'], {
      ...start,
      schedule: { bed: '00:00', wake: '07:30', goal: '22:30', since: inDays(1) },
    }).out.at(-1),
    '23:45',
  );
});

test('without a goal nothing moves, but it may offer', () => {
  {
    const noGoal = personWith(lateNights, { schedule: { bed: '23:00', wake: '07:30' }, times: { bed: '22:30' } });
    assert.equal(sleep.stepBedtime(noGoal), noGoal.reminders);
    assert.equal(sleep.bedtimePath(noGoal, today), null);
    assert.equal(sleep.stepBedtime({ sleep: {} }), undefined);
    // but a bedtime you never make gets the offer, until you say no
    assert.deepEqual(sleep.bedtimeOffer(noGoal, now), { from: '00:45', goal: '23:00' });
    assert.equal(sleep.bedtimeOffer(personWith(lateNights), now), null);
    assert.equal(sleep.bedtimeOffer(personWith(lateNights, { schedule: { bed: '00:30', wake: '07:30' } }), now), null);
    assert.equal(sleep.bedtimeOffer(personWith(lateNights, { schedule: { bed: '23:00', wake: '07:30', fixed: true } }), now), null);
    assert.equal(sleep.bedtimeOffer(personWith({ [today]: lateNights[today] }, { schedule: { bed: '23:00', wake: '07:30' } }), now), null);
    assert.equal(sleep.bedtimeOffer({ ...noGoal, reminders: start }, now), null, 'just started: too few nights at it');
  }
  // stuck far behind on the way: it offers to start again from where you are, for the same goal
  {
    const someone = afterNights(['03:00', '02:30', '02:45', '02:45']).s;
    assert.deepEqual(sleep.bedtimeOffer(someone, new Date(2026, 11, 28, 9)), { from: '02:45', goal: '23:00' });
  }
});

test('changed by hand', () => {
  assert.deepEqual(sleep.withSchedule(start, { bed: '00:30', wake: '07:30' }).schedule, { bed: '00:30', wake: '07:30' });
  assert.deepEqual(sleep.withSchedule(start, { bed: '00:45', wake: '07:00' }).schedule, { ...start.schedule, wake: '07:00' });
  assert.deepEqual(sleep.withSchedule({ on: true, nightOff: true, times: { weigh: '08:00' } }, { bed: '00:15', wake: '08:00' }).schedule, {
    bed: '00:15',
    wake: '08:00',
  });
});

test('the made-up person is on the way', () => {
  {
    const { demoState } = feature('demo');
    for (let seed = 1; seed < 9; seed++) {
      const someone = demoState(store.migrate, 'x', now, seed);
      const path = sleep.bedtimePath(someone, today);
      assert.equal(path.goal, '23:00');
      assert.ok(path.left >= 1 && path.left <= 3);
      assert.equal(sleep.inNight(someone, '23:50'), true);
      assert.equal(someone.reminders.nightOff, true);
      assert.equal(someone.reminders.on, false);
    }
  }
});
