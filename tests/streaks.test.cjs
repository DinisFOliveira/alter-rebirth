/** Protects streaks: days away and rough days let off, weekly habits, and two quits that reach the same milestone together. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const { shiftDay } = dates;
const habitStats = feature('habitStats');
const today = '2026-12-24';
const now = setNow(today, '00:00');
const daysAgo = (n) => shiftDay(today, -n);

const ticked = (ago, x) => {
  const completions = {};
  for (const n of ago) completions[daysAgo(n)] = ['h'];
  return { habits: [], completions, badDays: {}, vacations: [], ...x };
};
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const read = { id: 'h', name: 'Read' };
const streak = (s) => store.habitStreak(s, 'h', now);
const stats = (s) => habitStats.habitStats({ ...s, habits: [read], parts: {}, training: { sessions: {}, programs: [] } }, read, today);
test('every day, today still open, and days let off', () => {
  assert.equal(streak(ticked([])), 0);
  assert.equal(streak(ticked([0, 1, 2])), 3);
  assert.equal(streak(ticked([1, 2, 4])), 2, 'today is still open');
  assert.equal(streak(ticked([2, 3])), 0);
  // 20 days, 5 of vacation, back today
  const vacation = ticked([0, ...range(6, 25)], { vacations: [{ from: daysAgo(5), to: daysAgo(1) }] });
  assert.equal(streak(vacation), 21);
  assert.equal(stats(vacation).streak, 21);
  assert.equal(stats(vacation).best, 21, 'and the best is never less');
  assert.equal(streak(ticked(range(3, 9), { vacations: [{ from: daysAgo(2), to: null }] })), 7, 'still away');
  assert.equal(streak(ticked([0, 2, 3], { badDays: { [daysAgo(1)]: true } })), 3);
  assert.equal(streak(ticked([0, 3, 4], { badDays: { [daysAgo(1)]: true } })), 1, 'only the rough day is let off');
  assert.equal(streak(ticked([], { vacations: [{ from: daysAgo(400), to: null }] })), 0);
  assert.equal(stats(ticked([0, 1, 5, 6, 7])).best, 3);
});

test('once a week: a week with a vacation in it waits', () => {
  const weekly = { id: 'h', name: 'Clean', per: 'week' };
  const weeks = (s) => store.habitWeekStreak(s, 'h', now);
  assert.equal(weeks(ticked([1, 8, 15])), 3);
  assert.equal(weeks(ticked([1, 15])), 1);
  assert.equal(weeks(ticked([1, 15], { vacations: [{ from: daysAgo(11), to: daysAgo(6) }] })), 2);
  assert.equal(
    habitStats.habitStats(
      {
        ...ticked([1, 15], { vacations: [{ from: daysAgo(11), to: daysAgo(6) }] }),
        habits: [weekly],
        parts: {},
        training: { sessions: {}, programs: [] },
      },
      weekly,
      today,
    ).best,
    2,
  );
});

test('two quits from the same day both get their party', () => {
  const life = feature('life');
  const startedAt = now.getTime() - 7 * 864e5;
  const quits = [
    { id: 'a', name: 'Smoking', startedAt: startedAt },
    { id: 'b', name: 'Sugar', startedAt: startedAt },
  ];
  const opened = app.storeWith({ quits, habits: [], completions: {} });
  const first = life.quitToCheer(quits, now.getTime() + 1e3);
  opened.do.markQuitCheered(first.id, first.at);
  const second = life.quitToCheer(opened.state.quits, now.getTime() + 1e3);
  assert.equal(first.at, second.at);
  assert.notEqual(first.id, second.id);
});

test('a rough day never asks for a habit that is off, or for one of the week', () => {
  const wellbeing = feature('wellbeing');
  const { progression } = feature('progression');
  const habits = ['Weigh in', 'Log food', 'Read'].map((name) => ({ id: name, name, emoji: '⭐', stat: 'body' }));
  const ids = habits.map((h) => h.id);
  const core = { startDay: daysAgo(20), judgeFrom: daysAgo(20), coreIds: ids, coreHistory: [{ from: daysAgo(20), ids }] };
  const fresh = store.makeDefaultState();
  const person = { ...fresh, habits, completions: Object.fromEntries(range(1, 20).map((n) => [daysAgo(n), ids])), program: { ...fresh.program, ...core } };
  const { act } = app;
  assert.deepEqual(wellbeing.minimumIds(person, today), ['Weigh in', 'Log food']);

  const off = act(act(person, 'pauseHabit', 'Weigh in'), 'setBadDay', today, true);
  assert.equal(wellbeing.minimumNames(off), 'Log food');
  assert.equal(wellbeing.minimumNames(act(off, 'pauseHabit', 'Log food')), 'Read', 'the last one it asked for turned off too');
  const done = act(off, 'toggleHabit', 'Log food');
  assert.ok(progression(done, today).todayRest);
  const later = act(act(act(person, 'setBadDay', today, true), 'pauseHabit', 'Weigh in'), 'toggleHabit', 'Log food');
  setNow(shiftDay(today, 1), '09:00');
  assert.equal(progression(done, shiftDay(today, 1)).streak, 20, 'the streak waited');
  assert.equal(progression(later, shiftDay(today, 1)).streak, 20, 'also when it was turned off after calling the day rough');
  setNow(today, '00:00');

  assert.deepEqual(wellbeing.minimumIds(act(act(person, 'pauseHabit', 'Weigh in'), 'pauseHabit', 'Log food'), today), ['Read']);
  assert.deepEqual(wellbeing.minimumIds(act(person, 'setHabitTimes', 'Weigh in', 1), today), ['Log food']);
});

test('a rough day already done stays done when its habit is turned off or deleted after', () => {
  const { isRestDay } = feature('wellbeing');
  const habits = ['Weigh in', 'Read'].map((name) => ({ id: name, name, emoji: '⭐', stat: 'body' }));
  const fresh = store.makeDefaultState();
  const person = { ...fresh, habits, program: { ...fresh.program, startDay: daysAgo(20), judgeFrom: daysAgo(20), coreIds: ['Read'], coreHistory: [{ from: daysAgo(20), ids: ['Read'] }] } };
  const done = app.act(app.act(person, 'setBadDay', today, true), 'toggleHabit', 'Weigh in');
  for (const how of ['pauseHabit', 'deleteHabit']) {
    const after = app.act(done, how, 'Weigh in');
    assert.ok(isRestDay(after, today), how);
    setNow(shiftDay(today, 1), '09:00');
    assert.ok(isRestDay(after, today), `${how}, the next morning`);
    setNow(today, '00:00');
  }
});
