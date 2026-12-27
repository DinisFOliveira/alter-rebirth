/** Protects the hours after midnight: the review belongs to the day that ended, and a workout still going is found again. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { feature, open, state, store } = app;

const selfTicks = feature('selfTicks');
const review = feature('review');
const training = feature('training');
const yesterday = '2027-03-09';
const today = '2027-03-10';

setNow(today, '00:30');
open(store.makeDefaultState()).addHabits(
  ['Journal', 'Daily win', '3 good things', 'Protein'].map((name) => ({ name, emoji: '⭐', stat: 'mind' })),
);
const idOf = (n) => state().habits.find((h) => h.name === n).id;
const ticked = (d, n) => (state().completions[d] || []).includes(idOf(n));
open({ ...state(), program: { ...state().program, judgeFrom: '2027-03-01' } });
test('until five the review is about the day that just ended', () => {
  assert.equal(review.lateReview(state(), new Date()), yesterday, 'half past midnight: the day that just ended');
  open().saveJournal(yesterday, { reviewed: true, mood: 4, wins: ['a', 'b', 'c'], improve: 'Sleep' });
  assert.ok(
    ticked(yesterday, 'Journal') && ticked(yesterday, 'Daily win') && ticked(yesterday, '3 good things') && !ticked(today, 'Journal'),
  );
  assert.equal(review.lateReview(state(), new Date()), null, 'done: the button is about today again');
  open().saveJournal(yesterday, { reviewed: true, mood: 4, wins: ['a', 'b', 'c'], improve: '', unseenWins: true });
  assert.ok(
    !ticked(yesterday, 'Journal') && !ticked(yesterday, 'Daily win') && !ticked(yesterday, '3 good things'),
    'wins found by the app and never looked at',
  );
  open({ ...state(), journal: {} });
  setNow(today, '04:59');
  assert.equal(review.lateReview(state(), new Date()), yesterday);
  setNow(today, '05:00');
  assert.equal(review.lateReview(state(), new Date()), null);
  open().saveJournal(yesterday, { reviewed: true, mood: 4, wins: ['a', 'b', 'c'], improve: 'Sleep' });
  assert.ok(!ticked(yesterday, 'Journal'), 'at five the day is closed');
  open({ ...state(), journal: {}, program: { ...state().program, judgeFrom: today } });
  setNow(today, '01:00');
  assert.equal(review.lateReview(state(), new Date()), null, 'not a day from before the app');
});

test('a workout still going', () => {
  const withSession = (x) => ({ sessions: x });
  const timeAt = (h, m = 0) => new Date(2027, 2, 10, h, m).getTime();
  assert.ok(!training.isTraining(undefined, timeAt(18)));
  assert.ok(!training.isTraining(withSession({}), timeAt(18)));
  assert.ok(training.isTraining(withSession({ [today]: { startedAt: timeAt(17), finished: false, exercises: [] } }), timeAt(18)));
  assert.ok(
    !training.isTraining(
      withSession({ [today]: { startedAt: timeAt(17), finished: true, finishedAt: timeAt(18), exercises: [] } }),
      timeAt(18, 5),
    ),
  );
  assert.ok(
    !training.isTraining(withSession({ [today]: { startedAt: timeAt(8), finished: false, exercises: [] } }), timeAt(18)),
    'forgotten since the morning',
  );
  assert.ok(
    training.isTraining(
      withSession({ [today]: { startedAt: timeAt(8), lastAt: timeAt(17, 50), finished: false, exercises: [] } }),
      timeAt(18),
    ),
  );
  assert.ok(!training.isTraining(withSession({ [today]: { finished: false, exercises: [] } }), timeAt(18)), 'only looked at');
  assert.ok(
    training.isTraining(
      withSession({ [yesterday]: { startedAt: new Date(2027, 2, 9, 23).getTime(), finished: false, exercises: [] } }),
      timeAt(0, 20),
    ),
    'over midnight',
  );
  assert.ok(selfTicks.needsGoal('Protein') && selfTicks.needsGoal('Macros') && !selfTicks.needsGoal('Journal'));
});
