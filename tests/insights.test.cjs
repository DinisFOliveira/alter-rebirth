/** Protects what the app points out: challenges, the week to look back on, and no complaints about the weeks of a vacation. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { fullState } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const insights = feature('insights');
const { DEFAULT_PLAN } = feature('plan');
const { shiftDay } = dates;
const today = '2026-12-23';
setNow(today);
const ago = (n) => shiftDay(today, -n);

test('14 days of weighing in is said once, close to when it happens', () => {
  const weighed = (n, skip, prefs = {}) => ({
    program: { startDay: ago(60) },
    body: { weights: Object.fromEntries(Array.from({ length: n }, (_, i) => [ago(i + skip), 80])), food: {}, inbody: [] },
    training: { sessions: {}, programs: [] },
    plan: { ...DEFAULT_PLAN },
    prefs,
    nutrition: {},
    habits: [],
  });
  const challenge = (...x) => insights.challengeToCheer(weighed(...x), today)?.key ?? null;
  assert.equal(challenge(13, 0), null);
  assert.equal(challenge(14, 0), 'weigh14');
  assert.equal(challenge(14, 1), 'weigh14');
  assert.equal(challenge(15, 0), 'weigh14');
  assert.equal(challenge(16, 0), null);
  assert.equal(challenge(14, 2), null);
  assert.equal(challenge(14, 0, { challengesCheered: ['weigh14'] }), null);
});

test('the week to look back on, from Sunday evening to Monday', () => {
  const startedOn = (start, rev = [], x = {}) => ({
    plan: { ...DEFAULT_PLAN },
    body: { weights: {}, food: {}, inbody: [] },
    training: { sessions: {}, custom: {}, programs: [] },
    nutrition: {},
    money: { ...feature('money').EMPTY_MONEY },
    journal: Object.fromEntries(rev.map((d) => [d, { reviewed: true }])),
    habits: [],
    completions: {},
    program: { startDay: start, coreIds: [] },
    prefs: {},
    ...x,
  });
  const weekToReview = (s, d, h = 19) => insights.weekToReview(s, d, new Date(...d.split('-').map((n, i) => (i === 1 ? n - 1 : +n)), h));
  let person = startedOn('2026-12-22', ['2026-12-22', '2026-12-24']);
  assert.equal(weekToReview(person, '2026-12-27', 10), null, 'the week is not over');
  let review = weekToReview(person, '2026-12-27');
  assert.deepEqual([review.monday, review.week.days, review.week.reviews, review.up], ['2026-12-21', 6, 2, {}]);
  review = weekToReview(person, '2026-12-28', 9);
  assert.deepEqual([review.monday, review.week.days], ['2026-12-21', 6]);
  assert.equal(weekToReview({ ...person, prefs: { weekSeen: '2026-12-21' } }, '2026-12-28'), null);
  assert.equal(weekToReview(person, '2026-12-29'), null);
  assert.equal(weekToReview(startedOn('2026-12-28'), '2026-12-28'), null, 'started today');
  review = weekToReview(startedOn('2026-12-14', ['2026-12-14', '2026-12-15', '2026-12-22']), '2026-12-27');
  assert.deepEqual([review.week.days, review.up.reviews, review.up.perfect], [7, -1, 0]);
});

test('no complaints about the weeks of a vacation', () => {
  const full = fullState(app);
  const personWith = (vac) => ({
    ...full,
    vacations: vac,
    training: { sessions: { [ago(30)]: full.training.sessions[Object.keys(full.training.sessions)[0]] } },
    body: { ...full.body, weights: { [ago(20)]: 75 } },
    sleep: {},
    program: { ...full.program, startDay: ago(40) },
  });
  const alerts = (vac) => insights.trendAlerts(personWith(vac), today).map((x) => x.key);
  assert.ok(alerts([]).includes('train'));
  assert.deepEqual(alerts([{ from: ago(12), to: ago(3) }]), []);
});
