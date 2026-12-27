/** Protects "you missed a workout": when it asks, the days it offers, when it stops, and that a good week never hears it. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { act, dates, feature, store } = app;

const training = feature('training');
const missed = feature('missed');
const remindersConfig = feature('remindersConfig');

const programFor = (n) => ({ ...training.fromLibrary('ul4', 'p1'), perWeek: n });
const workout = () => ({
  program: 'p1',
  day: 'd1',
  name: 'Upper A',
  finished: true,
  startedAt: 1,
  finishedAt: 2,
  exercises: [{ name: 'Bench press', planned: 1, sets: [{ kg: 60, reps: 8, done: true }] }],
});
const fresh = { ...store.migrate({ ...store.makeDefaultState(), habits: [] }) };
const MONDAY = '2026-12-21';
const weekday = (i, w = 0) => dates.shiftDay(MONDAY, i + 7 * w); // 0 Monday … 6 Sunday
/** four weeks on `usual` weekdays, then this week's `done` */
const person = (usual, done, perWeek = usual.length, x = {}) => ({
  ...fresh,
  training: {
    programs: [programFor(perWeek)],
    programId: 'p1',
    sessions: Object.fromEntries([
      ...[-4, -3, -2, -1].flatMap((w) => usual.map((i) => [weekday(i, w), workout()])),
      ...done.map((i) => [weekday(i), workout()]),
    ]),
    ...x,
  },
});
const ask = (s, i) => missed.missedWorkout(s, weekday(i));
test('Monday, Wednesday and Friday', () => {
  {
    const usual = [0, 2, 4];
    for (let i = 0; i < 7; i++)
      assert.equal(
        ask(
          person(
            usual,
            usual.filter((d) => d < i),
          ),
          i,
        ),
        null,
        'good week, day ' + i,
      );
    assert.equal(ask(person(usual, []), 0), null, 'Monday after a Friday');
    const asked = ask(person(usual, [0]), 3);
    assert.equal(asked.missed, weekday(2));
    assert.deepEqual(asked.days, [weekday(3), weekday(5), weekday(6)], 'not on Friday: that one has its own');
    assert.equal(ask(person(usual, [0]), 2), null, 'the day itself is not missed yet');
    assert.equal(ask(person(usual, [0, 3]), 4), null, 'trained since');
    assert.equal(ask(person(usual, [0, 3]), 5).missed, weekday(4));
    assert.deepEqual(ask(person(usual, [0, 2]), 6).days, [weekday(6)]);
    assert.equal(ask(person(usual, [0]), 7), null, 'a new week');
    assert.equal(ask(person(usual, [0, 3]), 3), null, 'trained today');
    assert.equal(ask({ ...person(usual, [0]), vacations: [{ from: weekday(3), to: null }] }, 3), null, 'on vacation');
    assert.equal(ask({ ...person(usual, [0]), vacations: [{ from: weekday(1), to: weekday(2) }] }, 3), null, 'it was a day off');
  }
});

test('more usual days than workouts asked for', () => {
  assert.equal(ask(person([0, 1, 2, 3, 4, 5], [0], 4), 2), null);
  assert.equal(ask(person([0, 1, 3, 4], [0], 4), 2).missed, weekday(1));
});

test('a day chosen to make up for it, and its reminder', () => {
  {
    const usual = [0, 2, 4];
    const someone = person(usual, [0], 3, { makeup: weekday(5) });
    assert.equal(ask(someone, 3), null);
    assert.equal(ask(someone, 5), null);
    const afterwards = ask(
      { ...someone, training: { ...someone.training, sessions: { ...someone.training.sessions, [weekday(4)]: workout() } } },
      6,
    );
    assert.equal(afterwards.missed, weekday(5));
    assert.deepEqual(afterwards.days, [weekday(6)]);
    assert.equal(ask(person(usual, [0], 3, { makeup: weekday(5, -1) }), 3).missed, weekday(2), "last week's choice is over");
    // the reminder: only that day, not once trained, not once the week is done
    assert.ok(remindersConfig.shouldRemind('train', someone, weekday(5), weekday(3)));
    assert.ok(!remindersConfig.shouldRemind('train', person(usual, [0]), weekday(5), weekday(3)));
    assert.ok(!remindersConfig.shouldRemind('train', someone, weekday(6), weekday(3)));
    assert.ok(remindersConfig.shouldRemind('train', someone, weekday(4), weekday(3)), 'the usual ones stay');
    assert.ok(
      !remindersConfig.shouldRemind(
        'train',
        { ...someone, training: { ...someone.training, sessions: { ...someone.training.sessions, [weekday(5)]: workout() } } },
        weekday(5),
        weekday(5),
      ),
    );
    assert.ok(
      !remindersConfig.shouldRemind(
        'train',
        {
          ...someone,
          training: { ...someone.training, sessions: { ...someone.training.sessions, [weekday(2)]: workout(), [weekday(4)]: workout() } },
        },
        weekday(5),
        weekday(4),
      ),
    );
    const reminded = { ...someone, reminders: { on: true, times: {}, off: {} } };
    assert.notEqual(
      remindersConfig.reminderKey(reminded, weekday(3)),
      remindersConfig.reminderKey({ ...reminded, training: { ...reminded.training, makeup: null } }, weekday(3)),
      'scheduled at once',
    );
    const chosen = act(person(usual, [0]), 'setMakeup', weekday(6)).training;
    assert.equal(chosen.makeup, weekday(6));
  }
});

test('no usual days yet: only after a long gap', () => {
  {
    const someone = (ago, n) => ({
      ...fresh,
      training: { programs: [programFor(n)], programId: 'p1', sessions: { [dates.shiftDay(weekday(2), -ago)]: workout() } },
    });
    for (const n of [2, 3, 4, 5, 6]) {
      assert.equal(ask(someone(3, n), 2), null, 'Friday to Monday ' + n);
      assert.ok(ask(someone(6, n), 2)?.since === 6, n);
      assert.equal(ask(someone(6, n), 2).missed, null);
    }
    assert.equal(ask(someone(4, 2), 2), null, 'two a week: four days is normal');
    assert.equal(ask({ ...fresh }, 2), null, 'never trained');
    assert.equal(ask(someone(9, 0), 2), null, 'a program that asks for nothing');
  }
});

test('the made-up person, on 40 days', () => {
  for (let i = 0; i < 40; i++) {
    const now = setNow(dates.shiftDay('2026-12-20', i), '18:00');
    const today = dates.dayKey(now);
    const someone = feature('demo').demoState(store.migrate, 'x', now, i + 1);
    const asked = missed.missedWorkout(someone, today);
    if (asked) {
      assert.ok(asked.days.length >= 1 && asked.days.length <= 3 && asked.days.every((d) => d >= today));
      assert.ok(!asked.missed || asked.missed < today);
    }
  }
});
