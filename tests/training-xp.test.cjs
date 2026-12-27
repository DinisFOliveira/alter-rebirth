/** Protects the XP of a workout: what is announced is what is given, one record counts once, and a reopened workout ends when it really ended. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;

const training = feature('training');
const progression = feature('progression');
const today = '2026-12-10';
const START = '2026-12-01';

const set = (kg, reps, x) => ({ kg, reps, done: true, ...x });
const exercise = (name, ...sets) => ({ name, sets });
const workout = (exercises, x) => ({ program: 'p', day: 'a', finished: true, exercises, ...x });
const personWith = (sessions, key = 'fair') => ({
  habits: [],
  archivedHabits: [],
  completions: {},
  journal: {},
  focus: {},
  social: { log: [] },
  badDays: {},
  vacations: [],
  xpBank: 0,
  plan: {},
  program: { startDay: START, judgeFrom: START, coreIds: [], coreHistory: [], xpRules: [{ from: START, key }] },
  training: { sessions, programs: [] },
});
const NAMES = ['Bench press', 'Squat', 'Barbell row', 'Overhead press', 'Leg curl'];
const setsOfEach = (n) => workout(NAMES.map((x) => exercise(x, ...Array.from({ length: n }, () => set(60, 8)))));
test('what the screen says is what the history gives', () => {
  const fourSets = workout([exercise('Bench press', set(50, 8), set(50, 8), set(50, 8), set(50, 8))]);
  for (const [sessions, want] of [
    [{ [today]: fourSets }, 13],
    [{ '2026-12-05': workout(NAMES.map((x) => exercise(x, set(40, 8)))), [today]: setsOfEach(2) }, 55],
  ]) {
    const person = personWith(sessions);
    assert.equal(progression.sessionXp(person, today), want);
    assert.equal(progression.progression(person, today).earned[today], want);
  }
  assert.equal(progression.sessionXp(personWith({ [today]: fourSets }, 'first'), today), 25, 'the first rules pay it whole');
  assert.equal(progression.sessionXp(personWith({}), today), 0);
  const train = readSource('src/features/screens/TrainScreen.js');
  assert.ok(!/WORKOUT_XP|PR_XP/.test(train));
  assert.equal(train.match(/sessionXp\(/g).length, 2);
});

test('bench twice, both over the best: one record', () => {
  const benchTwice = personWith({
    '2026-12-05': workout([exercise('Bench press', set(60, 8))]),
    [today]: workout([
      exercise('Bench press', ...Array.from({ length: 4 }, () => set(70, 8))),
      exercise('Squat', set(80, 5)),
      exercise('Bench press', ...Array.from({ length: 4 }, () => set(65, 8))),
    ]),
  });
  assert.deepEqual(training.prsOn(benchTwice.training, today), ['Bench press']);
  assert.equal(progression.sessionXp(benchTwice, today), 35);
  assert.equal(training.exerciseHistory(benchTwice.training, 'Bench press')[0].sets.length, 8, 'both listings are in the history');
  assert.deepEqual(training.exerciseHistory(benchTwice.training, 'Deadlift'), []);
});

test('the best set of the day counts for a stall, wherever it is', () => {
  const dayNumber = (n) => dates.dayKey(dates.addDays(dates.parseDay(START), n));
  const climbing = Object.fromEntries(
    [60, 62, 64, 66, 68].map((kg, i) => [
      dayNumber(i * 2),
      workout([exercise('Bench press', set(40, 8)), exercise('Bench press', set(kg, 8))]),
    ]),
  );
  assert.equal(training.isStalled({ sessions: climbing }, 'Bench press', dayNumber(20)), false);
  assert.equal(
    training.isStalled(
      { sessions: Object.fromEntries([60, 60, 60, 60].map((kg, i) => [dayNumber(i * 2), workout([exercise('Bench press', set(kg, 8))])])) },
      'Bench press',
      dayNumber(20),
    ),
    true,
  );
});

test('finished by mistake and reopened', () => {
  const timeAt = (h, m = 0) => new Date(2026, 11, 10, h, m).getTime();
  const minutesOf = (finish, reopen, last, again) => {
    setNow(finish);
    const person = app.storeWith(
      personWith({
        [today]: { ...workout([exercise('Bench press', set(60, 8))]), finished: false, startedAt: timeAt(17, 30), lastAt: timeAt(17, 58) },
      }),
    );
    person.do.finishWorkout(today);
    setNow(reopen);
    person.do.reopenWorkout(today);
    if (last) {
      setNow(last);
      person.do.updateSet(today, 0, 0, { done: true });
    }
    setNow(again);
    person.do.finishWorkout(today);
    const finished = person.state.training.sessions[today];
    assert.ok(finished.finished && !('goesOn' in finished));
    return training.sessionSummary(person.state.training, today).minutes;
  };
  assert.equal(minutesOf(timeAt(18), timeAt(18, 2), timeAt(18, 58), timeAt(19)), 90, 'it went on');
  assert.equal(minutesOf(timeAt(18), timeAt(18, 10), null, timeAt(18, 11)), 30, 'only a look');
  assert.equal(minutesOf(timeAt(18), timeAt(22), timeAt(22, 1), timeAt(22, 2)), 30, 'a set corrected at night is not a 4 hour workout');
  assert.equal(minutesOf(timeAt(18), timeAt(18, 2), timeAt(18, 40), timeAt(21)), 70, 'finished late: it ended at the last set');
});
