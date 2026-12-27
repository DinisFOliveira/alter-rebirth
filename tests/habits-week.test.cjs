/** Protects habits asked for N times a week: the count, the day that still matters, streaks by week, changing how many, and that XP never moves. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource, needs } = require('./harness.cjs');

const app = createApp();
const { feature, store } = app;
const habitWeek = feature('habitWeek');
const guide = feature('guide');
setNow('2026-12-24', '12:00');

const alterLines = feature('alterLines');
const habitStats = feature('habitStats');
const progression = feature('progression');
const remindersConfig = feature('remindersConfig');
const gym = { id: 'g', name: 'Gym', emoji: 'x', stat: 'body', xp: 10, per: 'week', times: 4 };
const onceAWeek = { id: 'm', name: 'Meal prep', emoji: 'x', stat: 'body', xp: 10, per: 'week' };
const daily = { id: 'd', name: 'Read', emoji: 'x', stat: 'mind', xp: 10 };
const stateWith = (c, x = {}) => ({
  habits: [gym, onceAWeek, daily],
  archivedHabits: [],
  completions: c,
  journal: {},
  prefs: {},
  program: {
    startDay: '2026-11-01',
    judgeFrom: '2026-11-01',
    coreIds: ['d'],
    coreHistory: [{ from: '2026-11-01', ids: ['d'] }],
    xpRules: [{ from: '2026-11-01', key: 'work' }],
  },
  training: { sessions: {} },
  ...x,
});

const fourTimes = { '2026-12-21': ['g'], '2026-12-22': ['g'], '2026-12-23': ['g'], '2026-12-24': ['g'] };
const weeks = (n, k, from = '2026-11-30') => {
  const ticks = {};
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k; j++) {
      const d = new Date(2026, 10, 30 + i * 7 + j, 12);
      ticks[feature('dates').dayKey(d)] = ['g'];
    }
  return ticks;
};
const noon = new Date(2026, 11, 24, 12);
const fiveTimes = habitWeek.withTimes(gym, 5, '2026-12-24');
const fourAWeek = {};
const plainGym = { id: 'g', name: 'Gym', emoji: 'x', stat: 'body', xp: 10 };
test('the count of a week, and the day it can still be saved', () => {
  assert.deepEqual(
    habitWeek.weekOf(stateWith({ '2026-12-21': ['g'], '2026-12-22': ['g'], '2026-12-20': ['g'] }), gym, '2026-12-24'),
    { count: 2, times: 4, met: false, today: false, due: false },
    'Thursday: 2 of 4, Sunday before is another week',
  );
  const weekOfGym = (c, d, h = gym) => habitWeek.weekOf(stateWith(c), h, d);
  assert.equal(weekOfGym({ '2026-12-21': ['g'], '2026-12-22': ['g'] }, '2026-12-25').due, false, 'Friday, 2 left of 3 days');
  assert.equal(weekOfGym({ '2026-12-21': ['g'], '2026-12-22': ['g'] }, '2026-12-26').due, true, 'Saturday: both needed');
  assert.equal(weekOfGym({ '2026-12-21': ['g'], '2026-12-22': ['g'], '2026-12-26': ['g'] }, '2026-12-26').due, false, 'done today');
  assert.equal(weekOfGym({ '2026-12-21': ['g'] }, '2026-12-27').due, false, 'too late: no guilt');
  assert.equal(weekOfGym({}, '2026-12-27', onceAWeek).due, true);
  assert.equal(weekOfGym({}, '2026-12-26', onceAWeek).due, false);
  assert.equal(weekOfGym({}, '2026-12-24').due, true, 'four left, four days');
  assert.equal(weekOfGym({}, '2026-12-25').due, false);
});

test('done on a day', () => {
  assert.ok(habitWeek.habitDone(stateWith(fourTimes), gym, '2026-12-26'));
  assert.ok(!habitWeek.habitDone(stateWith({ '2026-12-21': ['g'] }), gym, '2026-12-22'), 'yesterday is not today');
  assert.ok(habitWeek.habitDone(stateWith({ '2026-12-21': ['m'] }), onceAWeek, '2026-12-25'));
  assert.ok(!habitWeek.habitDone(stateWith({ '2026-12-21': ['d'] }), daily, '2026-12-22'));
});

test('streaks are counted in whole weeks', () => {
  assert.equal(store.habitWeekStreak(stateWith(weeks(3, 4)), 'g', noon), 3, 'three full weeks, this one open');
  assert.equal(store.habitWeekStreak(stateWith(weeks(3, 3)), 'g', noon), 0, 'three of four is not the week');
  assert.equal(store.habitWeekStreak(stateWith({ ...weeks(3, 4), ...fourTimes }), 'g', noon), 4);
  assert.equal(store.habitWeekStreak(stateWith({ '2026-12-21': ['m'], '2026-12-15': ['m'] }), 'm', noon), 2, 'once a week as before');
});

test('asking for more keeps the weeks behind', () => {
  assert.equal(fiveTimes.times, 5);
  assert.equal(habitWeek.timesOf(fiveTimes, '2026-12-18'), 4);
  assert.equal(habitWeek.timesOf(fiveTimes, '2026-12-21'), 5);
  assert.equal(
    store.habitWeekStreak({ ...stateWith(weeks(3, 4)), habits: [fiveTimes] }, 'g', noon),
    3,
    'a harder aim does not take the past',
  );
  const changedAgain = habitWeek.withTimes(habitWeek.withTimes(fiveTimes, 6, '2026-12-24'), 3, '2026-12-25');
  assert.equal(changedAgain.before.length, 1);
  assert.equal(habitWeek.timesOf(changedAgain, '2026-12-18'), 4);
  const everyDay = habitWeek.withTimes(fiveTimes, 7, '2026-12-24');
  assert.ok(!('per' in everyDay) && !('times' in everyDay) && !('before' in everyDay));
  assert.equal(habitWeek.timesOf(everyDay), 7);
  const nowWeekly = habitWeek.withTimes(daily, 1, '2026-12-24');
  assert.deepEqual([nowWeekly.per, nowWeekly.times, nowWeekly.before], ['week', undefined, undefined]);
});

test('the numbers of a weekly habit', () => {
  const stats = habitStats.habitStats(stateWith(weeks(3, 4)), gym, '2026-12-20');
  assert.equal(stats.unit, 'week');
  assert.equal(stats.best, 3);
  assert.equal(stats.times, 4);
  assert.equal(stats.streak, 3);
  assert.ok(stats.strength > 20);
  for (let i = 0; i < 200; i++) {
    const d = new Date(2026, 5, 1 + i, 12);
    const k = feature('dates').dayKey(d);
    if ([1, 2, 4, 5].includes(d.getDay())) fourAWeek[k] = ['g'];
  }
  const stats2 = habitStats.habitStats(stateWith(fourAWeek), gym, '2026-12-17');
  assert.ok(stats2.strength >= 95, 'four a week is full strength: ' + stats2.strength);
  assert.equal(stats2.stage, 4);
  assert.deepEqual(
    stats2.weekdays.map((x) => Math.round(x.done / x.of)),
    [1, 1, 0, 1, 1, 0, 0],
  );
});

test('how often a new habit is asked for, and Gym follows its program', () => {
  assert.equal(habitWeek.timesForNew({ name: 'Gym' }, 4), 4);
  assert.equal(habitWeek.timesForNew({ name: 'Gym' }, 0), 7);
  assert.equal(habitWeek.timesForNew({ name: 'Read' }, 4), 7);
  assert.equal(habitWeek.timesForNew({ name: 'Read', times: 3 }, 4), 3);
  assert.equal(habitWeek.timesForNew({ name: 'Meal prep', per: 'week' }, 4), 1);
  assert.equal(habitWeek.gymFollows([gym, daily], 4, 5, '2026-12-24')[0].times, 5);
  assert.equal(habitWeek.gymFollows([{ ...gym, times: 2 }], 4, 5, '2026-12-24')[0].times, 2, 'your own number stays');
  assert.equal(habitWeek.gymFollows([gym], 4, 7, '2026-12-24')[0].times, 4);
});

test('the alter only brings it up when the week needs today', () => {
  const missing = (c, t) => alterLines.missingHabits(stateWith(c), t).map((h) => h.name);
  assert.deepEqual(missing({ '2026-12-21': ['g'], '2026-12-24': ['d'] }, noon), []);
  assert.deepEqual(missing({ '2026-12-24': ['d'] }, noon), ['Gym']);
  assert.deepEqual(
    alterLines
      .missingHabits(stateWith({ '2026-12-21': ['g'], '2026-12-24': ['d'] }, { journal: { '2026-12-23': { focusHabit: 'g' } } }), noon)
      .map((h) => h.name),
    ['Gym'],
    'picked last night',
  );
});

test('the question about how often you go to the gym', () => {
  const ticks = {};
  for (let i = 0; i < 25; i++) ticks[feature('dates').shiftDay('2026-12-23', -i)] = ['d'];
  const training = {
    sessions: { '2026-12-20': { finished: true, exercises: [] } },
    programs: [{ id: 'p', days: [], perWeek: 4 }],
    programId: 'p',
  };
  let question = guide.tidy(stateWith(ticks, { habits: [plainGym, daily], training: training }), '2026-12-24');
  assert.deepEqual([question?.kind, question?.times], ['rest', 4]);
  assert.equal(guide.tidy(stateWith(ticks, { habits: [gym, daily], training: training }), '2026-12-24')?.kind, undefined);
  assert.notEqual(
    guide.tidy(stateWith(ticks, { habits: [plainGym, daily], training: { ...training, sessions: {} } }), '2026-12-24')?.kind,
    'rest',
    'only if you train here',
  );
  assert.equal(
    guide.tidy(stateWith(ticks, { habits: [plainGym, daily], training: training, prefs: { tidied: { g: '2026-12-10' } } }), '2026-12-24')
      ?.kind,
    undefined,
  );
});

test('its reminder stops once the week is met', () => {
  const nudges = (k) => remindersConfig.daysNudges(stateWith(k, { prefs: { nudges: { g: '18:00' } } }), '2026-12-26', '2026-12-24').length;
  assert.equal(nudges(fourTimes), 0);
  assert.equal(nudges({ '2026-12-21': ['g'] }), 1);
});

test('how often it asks for changes no XP', () => {
  const xpWith = (h) =>
    progression.progression(stateWith({ ...fourAWeek, ...weeks(3, 4) }, { habits: [h, onceAWeek, daily] }), '2026-12-24').xp;
  assert.equal(xpWith(gym), xpWith(plainGym));
  assert.equal(xpWith(gym), xpWith(fiveTimes));
  // the plan code
  assert.ok(/"times": 2/.test(readSource('src/features/planImport.js')));
});

const gym2 = { id: 'g', name: 'Gym', emoji: 'x', stat: 'body', xp: 10, per: 'week', times: 4 };
const mealPrep = { id: 'm', name: 'Meal prep', emoji: 'x', stat: 'body', xp: 10, per: 'week' };
const read = { id: 'd', name: 'Read', emoji: 'x', stat: 'mind', xp: 10 };
const fullWeek = (c) => ({
  habits: [gym2, mealPrep, read],
  archivedHabits: [],
  completions: c,
  journal: {},
  prefs: {},
  plan: feature('plan').DEFAULT_PLAN,
  program: {
    startDay: '2026-11-01',
    judgeFrom: '2026-11-01',
    coreIds: ['d'],
    coreHistory: [{ from: '2026-11-01', ids: ['d'] }],
    xpRules: [{ from: '2026-11-01', key: 'work' }],
  },
  training: { sessions: {} },
  water: {},
  body: { weights: {}, food: {}, inbody: [] },
  sleep: {},
  money: feature('money').EMPTY_MONEY,
  nutrition: feature('nutrition').EMPTY_NUTRITION,
});
const today = '2026-12-24';
const twoDays = { '2026-12-21': ['g', 'm'], '2026-12-22': ['g'] };
test('the dots of the widget', needs('src/features/widgetData.js'), () => {
  const dots = (c) =>
    Object.fromEntries(
      feature('widgetData')
        .habitGroups(fullWeek(c), today, null)
        .flatMap((g) => g.habits.map((h) => [h.key, [g.title, h.done, h.progress]])),
    );
  assert.deepEqual(dots(twoDays).g, ['This week', false, 0.5]);
  assert.deepEqual(dots(twoDays).m, ['This week', true, 0]);
  assert.deepEqual(dots({ ...twoDays, [today]: ['g'] }).g, ['This week', true, 0.75]);
  assert.deepEqual(dots({ ...twoDays, '2026-12-23': ['g'], '2026-12-20': ['g'], [today]: [] }).g, ['This week', false, 0.75]);
});

test('a workout from Apple Health ticks Gym', needs('src/features/healthData.js'), () => {
  const counts = { day: today, steps: 0, water: 0, strength: 62, cardio: 0, stretch: 0, mindful: 0, daylight: 0 };
  assert.deepEqual(feature('healthData').reachedIds(fullWeek(twoDays), counts), ['g'], 'a workout on the watch ticks Gym');
});

test('ticked from the watch', needs('src/features/watchData.js'), () => {
  const watchData = feature('watchData');
  const act = (done) => JSON.stringify({ type: 'habit', key: 'g', done, day: today });
  let heard = watchData.withWatchActions(fullWeek(twoDays), [act(true)], today);
  assert.deepEqual(heard.completions[today], ['g'], 'today has a tick of its own');
  assert.deepEqual(heard.completions['2026-12-22'], ['g']);
  heard = watchData.withWatchActions(fullWeek({ ...twoDays, [today]: ['g'] }), [act(false)], today);
  assert.deepEqual(heard.completions[today], []);
  assert.deepEqual(heard.completions['2026-12-22'], ['g'], 'the other days stay');
  heard = watchData.withWatchActions(fullWeek(twoDays), [JSON.stringify({ type: 'habit', key: 'm', done: false, day: today })], today);
  assert.ok(!heard.completions['2026-12-21'].includes('m'), 'once a week as before');
});
