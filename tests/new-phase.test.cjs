/** Protects the screen of a new phase (build, cut, maintain): when it is offered, its numbers, the habits that help, and no scolding for a lift in a cut. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const newPhase = feature('newPhase');
const nutrition = feature('nutrition');
const planCheck = feature('planCheck');
const plans = feature('plan');
const training = feature('training');
const { shiftDay } = dates;
const { phaseOffer } = newPhase;

/** The made-up person on the morning of `day`. They go by a goal of their own: here they follow the plan. */
const onPlan = (day, seed = 7, more = {}) => {
  const demo = demoPerson(app, day, seed);
  setNow(day, '10:00');
  return { ...demo, nutrition: { ...demo.nutrition, goal: { mode: 'plan' } }, ...more };
};
const noScans = (state) => ({ ...state, body: { ...state.body, inbody: [] } });
const withGoal = (state, goal) => ({ ...state, nutrition: { ...state.nutrition, goal } });
const outOfCore = (state, ...names) => {
  const out = state.habits.filter((h) => names.includes(h.name)).map((h) => h.id);
  return { ...state, program: { ...state.program, coreIds: state.program.coreIds.filter((id) => !out.includes(id)) } };
};
const without = (state, ...names) => ({
  ...outOfCore(state, ...names),
  habits: state.habits.filter((h) => !names.includes(h.name)),
});
const MARCH = '2027-03-01';

test('the day of the cut comes and stays: it never slips to tomorrow for ever', () => {
  for (const [day, due] of [
    ['2027-01-10', false],
    ['2027-02-27', false],
    ['2027-02-28', false],
    ['2027-03-01', true],
    ['2027-03-20', true],
    ['2027-04-25', true],
  ]) {
    const state = noScans(onPlan(day));
    const cut = plans.cutRecommendation(state, day);
    assert.equal(cut.due, due, day);
    assert.ok(cut.best > day, 'never in the past');
    assert.equal(!!plans.nextPhaseChange(state, day).due, due);
    assert.equal(planCheck.comingUp(state, day) === '', due);
    assert.equal(phaseOffer(state, day)?.way, due ? 'start' : undefined);
  }
  for (const seed of [7, 42, 99])
    for (const day of ['2027-02-01', '2027-03-05', '2027-04-01']) {
      const state = onPlan(day, seed);
      const cut = plans.cutRecommendation(state, day);
      if (cut.enough) assert.ok(cut.from <= cut.to && cut.from > day);
      assert.equal(!!phaseOffer(state, day), cut.due);
    }
});

test('its numbers are the ones of the plate once the phase starts', () => {
  for (const seed of [7, 42]) {
    const state = noScans(onPlan(MARCH, seed));
    const phase = newPhase.newPhase(state, MARCH);
    const before = plans.dayTargets(state, MARCH);
    const started = app.act(state, 'startCut', MARCH);
    const after = plans.dayTargets(started, MARCH);
    assert.equal(after.phase.key, 'cut');
    assert.deepEqual(phase.kcal, [before.kcal, after.kcal]);
    assert.deepEqual(phase.protein, [before.protein, after.protein]);
    assert.ok(phase.kcal[1] < phase.kcal[0] - 600);
    assert.deepEqual([phase.way, phase.from, phase.key], ['start', 'build', 'cut']);
    assert.deepEqual(phase.range, plans.PHASE_INFO.cut.range);
    assert.deepEqual([phase.ends.day, phase.ends.sure], ['2027-05-31', true]);
    // Thirteen weeks at the middle of the range.
    assert.ok(Math.abs(plans.weekAverage(state.body, MARCH).kg - phase.ends.kg - 13.14 * 0.325) < 0.05);
    // Started by hand, so it was read already.
    assert.equal(phaseOffer(started, MARCH), null);
    assert.equal(newPhase.newPhase(started, MARCH), null);
    assert.equal(phaseOffer(started, shiftDay(MARCH, 2)), null);
  }
});

test('it can be opened from the first day a cut may start, and offers nothing before it is due', () => {
  assert.equal(newPhase.newPhase(onPlan('2027-01-03'), '2027-01-03'), null);
  assert.ok(newPhase.newPhase(onPlan('2027-01-04'), '2027-01-04'));
  assert.equal(phaseOffer(onPlan('2027-01-04'), '2027-01-04'), null);
});

test('a phase that began by itself is said once, for a week, until seen', () => {
  const day = '2027-04-26';
  const state = noScans(onPlan(day));
  const phase = phaseOffer(state, day);
  assert.deepEqual([phase.way, phase.from, phase.key, phase.since, phase.id], ['began', 'build', 'cut', day, `cut ${day}`]);
  assert.deepEqual(phase.kcal, [plans.dayTargets(state, shiftDay(day, -1)).kcal, plans.dayTargets(state, day).kcal]);
  for (const [daysIn, said] of [
    [1, true],
    [6, true],
    [7, false],
    [20, false],
  ]) {
    setNow(shiftDay(day, daysIn));
    assert.equal(!!phaseOffer(state, shiftDay(day, daysIn)), said, `${daysIn} days in`);
  }
  setNow(day);
  const seen = (id) => ({ ...state, prefs: { ...state.prefs, phaseSeen: id } });
  assert.equal(phaseOffer(seen(phase.id), day), null);
  assert.ok(phaseOffer(seen('maintain 2026-06-01'), day), 'an older one was seen');
  assert.ok(phaseOffer({ ...state, prefs: undefined }, day), 'old data');
  assert.equal(phaseOffer({ ...state, program: { ...state.program, startDay: day } }, day), null, 'here since today');
  const past = [{ until: day, goal: { mode: 'plan' }, plan: state.plan }];
  assert.equal(phaseOffer({ ...state, nutrition: { ...state.nutrition, past } }, day), null, 'another plan the day before');
  assert.equal(phaseOffer(demoPerson(app, day, 7), day), null, 'a goal of your own');
  setNow(day);
  assert.equal(phaseOffer(withGoal(state, null), day), null, 'no goal');
});

test('the phases after the cut, and the very first one', () => {
  let state = noScans(onPlan('2027-06-01'));
  let phase = phaseOffer(state, '2027-06-01');
  assert.deepEqual([phase.from, phase.key, phase.ends.day, phase.ends.sure], ['cut', 'maintain', '2027-08-31', true]);
  assert.ok(phase.kcal[1] > phase.kcal[0]);
  assert.ok(Math.abs(phase.ends.kg - plans.weekAverage(state.body, '2027-06-01').kg) < 1e-6);

  phase = phaseOffer(noScans(onPlan('2027-09-01')), '2027-09-01');
  assert.deepEqual([phase.from, phase.key], ['maintain', 'build']);
  assert.ok(phase.kcal[1] > phase.kcal[0]);
  assert.deepEqual([phase.ends.sure, phase.ends.kg], [false, null], 'no weight for a date that is a guess');

  state = onPlan('2026-12-02');
  assert.equal(state.plan.firstStart, '2026-12-01');
  assert.equal(phaseOffer(state, '2026-12-02'), null, 'the first phase is nothing new');
});

test('a plan of your own', () => {
  const block = (type, days, kcal, rate, protein = 2.2) => ({ type, days, kcal, protein, rate });
  const phases = [
    block('build', 28, 300, [0.2, 0.3]),
    block('cut', 42, -400, [-0.5, -0.3], 2.4),
    block('cut', 21, -150, [-0.2, -0.1]),
    block('maintain', 14, 0, [-0.1, 0.1]),
  ];
  const own = (day, firstStart, list) =>
    onPlan(day, 7, { plan: { ...plans.DEFAULT_PLAN, kind: 'custom', name: 'Spring', firstStart, startWeight: 75, phases: list } });
  const START = '2027-01-04';
  const offer = (day) => phaseOffer(own(day, START, phases), day);

  const first = offer(START);
  assert.deepEqual([first.from, first.key], ['maintain', 'build'], 'it waited for its first day at maintenance');
  const cut = offer('2027-02-01');
  assert.deepEqual([cut.way, cut.from, cut.key, cut.ends.day], ['began', 'build', 'cut', '2027-03-14']);
  assert.deepEqual(cut.range, [-0.5, -0.3]);
  const softer = offer('2027-03-15');
  assert.deepEqual([softer.from, softer.key], ['cut', 'cut']);
  assert.ok(softer.kcal[1] >= softer.kcal[0] + 50);
  assert.equal(offer('2027-04-05').key, 'maintain');

  const END = '2027-04-19';
  const last = offer(END);
  assert.ok(last === null || Math.abs(last.kcal[1] - last.kcal[0]) >= 50, 'said only when the calories change');
  const over = phaseOffer(own(END, shiftDay(END, -28), phases.slice(0, 1)), END);
  assert.deepEqual([over.after, over.from, over.key, over.ends], [true, 'build', 'maintain', null]);
  for (const day of ['2027-01-02', '2027-01-20', '2027-02-10']) assert.equal(offer(day), null, day);
  assert.equal(newPhase.newPhase(own('2027-01-20', START, phases), '2027-01-20').way, 'began', 'no cut to start by hand');
});

test('what nobody knows is left out', () => {
  const state = noScans(onPlan(MARCH));
  const read = (more) => newPhase.newPhase({ ...state, ...more }, MARCH);
  const body = { weights: {}, food: {}, inbody: [] };
  const neverWeighed = read({ body });
  assert.equal(neverWeighed.protein, null);
  assert.equal(neverWeighed.ends.kg, null);
  assert.ok(neverWeighed.kcal);
  assert.ok(read({ body, plan: { ...state.plan, startWeight: 82 } }).protein, 'you said what you weigh');

  const noGoal = newPhase.newPhase(withGoal(state, null), MARCH);
  assert.deepEqual([noGoal.kcal, noGoal.protein, noGoal.range, noGoal.ends.kg], [null, null, null, null]);

  const eatsLittle = read({
    body: { ...state.body, food: {}, weights: { [shiftDay(MARCH, -1)]: 75 } },
    plan: { ...state.plan, maintenance: 1600 },
  });
  assert.equal(eatsLittle.kcal[1], 1500, 'never under the least that is healthy');
  assert.equal(eatsLittle.range, null, 'and that is slower than the phase wants');

  const alreadyLight = read({ plan: { ...state.plan, heightCm: 215, heightGiven: true } });
  assert.equal(alreadyLight.lightest, true);
  assert.equal(alreadyLight.range, null);
});

test('the habits it offers: only the missing ones, never too many, and any of a pair is enough', () => {
  const state = onPlan(MARCH);
  const nobody = { ...state, habits: [], program: { ...state.program, coreIds: [] } };
  // A star for the ones that belong in the core.
  const offered = (person, key = 'cut') => newPhase.phaseHabits(person, key, MARCH).map((h) => h.name + (h.core ? '*' : ''));
  assert.deepEqual(offered(state), []);
  assert.deepEqual(offered(without(state, 'Protein', 'Steps')), ['Protein*', 'Steps']);
  assert.deepEqual(offered(outOfCore(state, 'Protein')), ['Protein*']);
  assert.deepEqual(offered(outOfCore(state, 'Weigh in')), [], 'Log food does it');
  assert.deepEqual(offered(outOfCore(state, 'Weigh in', 'Log food')), ['Weigh in*']);
  assert.deepEqual(offered(outOfCore(without(state, 'Weigh in'), 'Log food')), ['Log food*']);
  assert.deepEqual(offered(without(state, 'Weigh in', 'Log food')), ['Weigh in*']);
  assert.deepEqual(offered(outOfCore(state, 'Weigh in', 'Log food'), 'maintain'), []);
  assert.deepEqual(offered(without(state, 'Steps'), 'build'), []);
  assert.deepEqual(offered(nobody), ['Protein*', 'Weigh in*', 'Steps']);
  assert.deepEqual(offered(nobody, 'maintain'), ['Weigh in']);

  const noProtein = outOfCore(state, 'Protein');
  const protein = state.habits.find((h) => h.name === 'Protein').id;
  const paused = { ...noProtein, pauses: { [protein]: [{ from: shiftDay(MARCH, -1), to: shiftDay(MARCH, 5) }] } };
  assert.deepEqual(offered(paused), [], 'off because you said so');
  const weekly = { ...noProtein, habits: state.habits.map((h) => (h.id === protein ? { ...h, per: 'week', times: 5 } : h)) };
  assert.deepEqual(offered(weekly), []);
  const others = state.habits.filter((h) => !h.per && h.id !== protein && !noProtein.program.coreIds.includes(h.id));
  const six = [...noProtein.program.coreIds, ...others.map((h) => h.id)].slice(0, 6);
  assert.equal(six.length, 6);
  assert.deepEqual(offered({ ...noProtein, program: { ...noProtein.program, coreIds: six } }), [], 'six is plenty');
  const walks = without(state, 'Steps');
  walks.habits = [...walks.habits, { id: 'w', name: '8k steps', emoji: '🚶', stat: 'body' }];
  assert.deepEqual(offered(walks), []);
});

test('each habit is one tap, and so is having read it', () => {
  const start = without(onPlan(MARCH), 'Protein');
  const added = app.act(start, 'addHabits', [{ name: 'Protein', emoji: '🥩', stat: 'body' }]);
  assert.equal(added.habits.length, start.habits.length + 1);
  assert.deepEqual(newPhase.phaseHabits(added, 'cut', MARCH), [{ name: 'Protein', core: true }]);
  const inCore = app.act(added, 'toggleCore', added.habits.find((h) => h.name === 'Protein').id);
  assert.deepEqual(newPhase.phaseHabits(inCore, 'cut', MARCH), []);
  const read = app.act(inCore, 'setPref', 'phaseSeen', 'cut 2027-04-26');
  assert.equal(store.migrate(JSON.parse(JSON.stringify(read))).prefs.phaseSeen, 'cut 2027-04-26');
});

test('in a cut, the same weight again is enough', () => {
  const day = '2027-03-05';
  const state = onPlan(day);
  assert.equal(nutrition.isCutting(state, day), false);
  assert.equal(nutrition.isCutting({ ...state, plan: plans.withCutStart(state.plan, MARCH) }, day), true);
  assert.equal(nutrition.isCutting(withGoal(state, null), day), false);
  assert.equal(nutrition.isCutting(withGoal(state, { mode: 'custom', aim: 'lose' }), day), true);
  const bench = training.exerciseInfo('Bench press');
  for (const sets of [[{ reps: 8, done: true }], [{ kg: 60, reps: 8, done: true }]])
    for (const cutting of [true, false])
      assert.equal(/^Match/.test(training.suggestion('Bench press', { sets }, bench, { cutting }).text), cutting);
  assert.ok(newPhase.lifts(state));
  assert.equal(newPhase.lifts({ ...state, training: { ...state.training, sessions: {} }, habits: [] }), false);
});
