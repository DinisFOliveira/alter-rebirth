/** Protects plans written by an AI: read right in any order and any wording, or refused with what to tell the AI. The goals of past days stay. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const app = createApp();
const { dates, feature, open, state, store } = app;
const nutrition = feature('nutrition');
const plans = feature('plan');
const planImport = feature('planImport');
const { shiftDay } = dates;
const today = '2026-12-28';
setNow(today);

const body = { sex: 'male', age: 24, heightCm: 178, weightKg: 82, maintenance: 2650 };

const code = (phases, x = {}) => ({ app: 'alter-rebirth-plan', name: 'T', start: today, phases, body, ...x });
const check = (phases, x) => planImport.checkPlan(code(phases, x), { today });
const readOne = (p, x) => {
  const r = check([{ days: 56, ...p }], x);
  assert.ok(r.plan, r.error);
  return { ...r.plan.phases[0], w: r.warnings.join('|'), start: r.plan.start };
};
const asked = [
  ['maintain', 28, 0],
  ['cut', 56, -450],
  ['maintain', 28, 0],
  ['build', 112, 300],
  ['cut', 56, -450],
].map(([type, days, kcal]) => ({ type, days, kcal }));
test('phases in any order', () => {
  {
    const r = check(asked);
    assert.equal(r.warnings.length, 0);
    assert.deepEqual(
      plans.planPhases({ firstStart: today, phases: r.plan.phases }).map((p) => p.key + p.since),
      ['maintain2026-12-28', 'cut2027-01-25', 'maintain2027-03-22', 'build2027-04-19', 'cut2027-08-09'],
    );
  }
});

test('the many words for a cut, a build and maintaining', () => {
  for (const [w, t] of Object.entries({
    BULK: 'build',
    'lean bulk': 'build',
    volume: 'build',
    corte: 'cut',
    'mini cut': 'cut',
    'fat loss': 'cut',
    'cut (keep muscle)': 'cut',
    'lose fat, keep muscle': 'cut',
    Definição: 'cut',
    manutenção: 'maintain',
    deload: 'maintain',
    'reverse diet': 'maintain',
    'diet break': 'maintain',
    recomp: 'maintain',
    'maintenance after cut': 'maintain',
    'post-bulk maintenance': 'maintain',
  }))
    assert.equal(readOne({ type: w, kcal: t === 'build' ? 300 : t === 'cut' ? -300 : 0 }).type, t, w);
  assert.equal(readOne({ type: 'peak', kcal: -400 }).type, 'cut');
  assert.match(readOne({ type: 'peak', kcal: -400 }).w, /its calories make it a Cut/);
});

test('how long a phase is, said in days, weeks, months or dates', () => {
  for (const [x, d] of [
    [{ days: '8 weeks' }, 56],
    [{ days: undefined, weeks: 8 }, 56],
    [{ days: undefined, duration: '8 weeks' }, 56],
    [{ days: undefined, durationWeeks: '8' }, 56],
    [{ days: undefined, duration: '2 months' }, 61],
    [{ days: '56 dias' }, 56],
    [{ days: undefined, start: '2026-12-28', end: '2027-01-24' }, 28],
  ])
    assert.equal(readOne({ type: 'cut', kcal: -300, ...x }).days, d, JSON.stringify(x));
  {
    const r = check([
      { type: 'cut', kcal: -300, start: '2026-12-28', end: '2027-01-25' },
      { type: 'maintain', start: '2027-01-25', end: '2027-02-22' },
    ]);
    assert.deepEqual(
      r.plan.phases.map((p) => p.days),
      [28, 29],
    );
  }
});

test('a phase it can not read stops everything, and says which', () => {
  for (const bad of [
    { type: 'cut', kcal: -300 },
    { type: 'cut', days: 0, kcal: -300 },
    { type: 'cut', duration: 8, kcal: -300 },
    { type: 'peak', days: 28 },
    { type: 'build', days: 730, kcal: 300 },
  ]) {
    const r = check([asked[0], asked[1], bad, asked[3]]);
    assert.match(r.error, /can't read phase 3 of 4/, JSON.stringify(bad));
    assert.match(r.tell, /phase 3 of the code.*exactly "build", "cut" or "maintain"/);
  }
  assert.match(check([]).error, /no phases/);
  assert.ok(check(Array.from({ length: 26 }, (_, i) => ({ type: i % 2 ? 'maintain' : 'cut', days: 14, kcal: i % 2 ? 0 : -300 }))).plan);
  assert.match(check(Array.from({ length: 27 }, () => ({ type: 'maintain', days: 14 }))).error, /27 phases/);
  assert.match(check([1, 2, 3].map(() => ({ type: 'build', days: 400, kcal: 200 }))).error, /1200 days/);
});

test('calories said in any way', () => {
  for (const [x, k, w] of [
    [{ kcal: '-300 kcal' }, -300],
    [{ caloriesPerDay: 1900 }, -750],
    [{ kcal: '1.900' }, -750],
    [{ kcal: '2,200 kcal' }, -450],
    [{ kcal: '-300 to -400' }, -350],
    [{ kcal: '-15%' }, -400],
    [{ deficit: 400 }, -400],
    [{ kcal: 450 }, -450, /read as -450/],
    [{}, -500, /no calories/],
    [{ kcal: 0 }, -500, /no calories/],
    [{ rate: [-0.5, -0.3] }, -440, /from its weekly change/],
    [{ kcal: 3000 }, -500, /over your maintenance/],
  ]) {
    const p = readOne({ type: 'cut', ...x });
    assert.equal(p.kcal, k, JSON.stringify(x));
    if (w) assert.match(p.w, w);
    else assert.equal(p.w, '');
  }
  assert.equal(readOne({ type: 'build', kcal: -300 }).kcal, 300);
  assert.equal(readOne({ type: 'maintain' }).w, '');
  assert.equal(readOne({ type: 'cut', kcal: -300, protein: '2,2 g/kg' }).protein, 2.2);
  assert.equal(readOne({ type: 'cut', kcal: -300, proteinPerDay: 200, protein: '164 g' }).protein, 2);
  {
    const w = check([
      { type: 'cut', days: 14 },
      { type: 'maintain', days: 14 },
      { type: 'cut', days: 14 },
    ]).warnings;
    assert.equal(w.length, 1);
    assert.match(w[0], /^Phases 1 and 3 \(Cut\)/);
  }
});

test('the weekly change follows the calories it ended up with', () => {
  {
    const f = { sex: 'female', age: 30, heightCm: 165, weightKg: 60, maintenance: 1450 };
    const p = readOne({ type: 'cut', kcal: -400, rate: [-0.5, -0.3] }, { body: f });
    assert.equal(p.kcal, -250);
    assert.deepEqual(p.rate, [-0.35, -0.15]);
  }
  assert.deepEqual(readOne({ type: 'cut', kcal: -450, rate: [-0.6, -0.3] }).rate, [-0.6, -0.3]);
  assert.match(readOne({ type: 'cut', kcal: -900, rate: [-0.1, -0.05] }).w, /didn't go with its calories/);
});

test('the day it starts', () => {
  assert.match(readOne({ type: 'cut', kcal: -300 }, { start: '2027-02-30' }).w, /"2027-02-30"\) can't be read/);
  assert.equal(readOne({ type: 'cut', kcal: -300 }, { start: '4 January 2027' }).start, '2027-01-04');
  assert.equal(readOne({ type: 'cut', kcal: -300 }, { start: '4 de janeiro de 2027' }).start, '2027-01-04');
  assert.match(readOne({ type: 'cut', kcal: -300 }, { start: '01/04/2027' }).w, /read as 1 April 2027/);
  {
    const p = readOne({ type: 'cut', days: 14, kcal: -300 }, { start: '2026-12-01' });
    assert.equal(p.start, today);
    assert.match(p.w, /over already/);
  }
  assert.match(readOne({ type: 'cut', kcal: -300 }, { body: { ...body, age: 15 } }).w, /under 18/);
});

test('the text around the plan, and codes cut short or written by hand', () => {
  const text = JSON.stringify(code(asked), null, 2);
  const read = (t) => planImport.readPlan(t, { today });
  const prompt = planImport.planPrompt(today, 'pt-PT');
  assert.match(read(prompt).error, /That’s the prompt/);
  {
    const ex = prompt.slice(prompt.indexOf('{\n  "app"'), prompt.indexOf('\n}\n', prompt.indexOf('{\n  "app"')) + 2);
    assert.match(read(ex).error, /example from the prompt/);
    assert.ok(
      read(ex.replace('PLAN NAME', 'Lean by summer').replace('YYYY-MM-DD', '2027-01-04').replace('"weightKg": 82', '"weightKg": 91')).plan,
      'a real plan with that name',
    );
  }
  assert.equal(read(prompt + '\n\nHere it is:\n```json\n' + text + '\n```').plan?.phases.length, 5, 'the whole chat');
  assert.equal(read(JSON.stringify(code([asked[0]])) + '\nCorrected:\n' + text).plan.phases.length, 5, 'the last one');
  {
    const r = read(text + '\nCorrected:\n' + JSON.stringify(code([{ type: 'cut' }])));
    assert.match(r.error, /can't read phase 1/, 'a correction it can not read never falls back to the old plan');
  }
  for (const t of [
    text.replace(/"/g, "'"),
    text.replace(/"([^"]*)"/g, '«$1»'),
    text.replace('"days": 56,', '"days": 56, /* 8 weeks */'),
    text.replace('"kcal": -450', '"kcal": -450, "protein": 2,2'),
    text
      .replace('"phases"', '"fases"')
      .replace(/"type"/g, '"tipo"')
      .replace(/"days"/g, '"dias"'),
  ])
    assert.equal(read(t).plan?.phases.length, 5, t.slice(0, 60));
  assert.match(read(text.slice(0, -2)).error, /cut off/);
  assert.ok(planImport.looksLikePlan(text.slice(0, -2)) && !planImport.looksLikePlan('olá') && !planImport.looksLikePlan(prompt));
  assert.ok(read('olá').missing && read('olá').tell);
});

test('the next phase starts from what the weight taught', () => {
  const plan0 = check(asked).plan;
  open(store.makeDefaultState()).applyPlan(plan0);
  {
    const w = {};
    let kg = 82;
    for (let i = 0; i < 170; i++) {
      const d = shiftDay(today, i);
      const t = plans.dayTargets({ ...state(), body: { ...state().body, weights: { ...w } } }, d);
      w[d] = Math.round(kg * 100) / 100;
      kg += (t.kcal - 2350) / 7700;
    }
    const s = { ...state(), body: { ...state().body, weights: w } };
    const k = (d) => plans.dayTargets(s, d).kcal;
    assert.equal(k(today), 2650);
    const end1 = k('2027-01-24');
    assert.ok(end1 < 2650);
    assert.equal(k('2027-01-25'), end1 - 450, 'the cut starts from what the first phase taught');
    const maintenance = plans.maintenanceOn(s, '2027-01-26');
    assert.equal(maintenance.source, 'learned');
    assert.equal(maintenance.value, end1);
    assert.equal(k('2027-03-22') - k('2027-03-21'), 450);
    assert.ok(k('2027-06-01') >= 1500);
    assert.equal(plans.phasePreview(s, 2, '2027-03-20').kcal, k('2027-03-22'), 'what is announced is what comes');
  }
});

test('175 cm is a height like any other once it was given', () => {
  {
    const s = (h, given) => ({
      ...state(),
      plan: {
        ...state().plan,
        heightCm: h,
        heightGiven: given,
        phases: [{ type: 'cut', days: 200, kcal: -450, protein: 2, rate: [-0.5, -0.3] }],
      },
      body: { ...state().body, weights: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [shiftDay(today, i), 52])) },
    });
    assert.ok(plans.dayTargets(s(174, true), '2027-02-05').lightest);
    assert.ok(plans.dayTargets(s(175, true), '2027-02-05').lightest);
    assert.ok(!plans.dayTargets(s(175, false), '2027-02-05').lightest);
    assert.ok(state().plan.heightGiven);
  }
});

test('another plan leaves the days before as they were, and undo goes back', () => {
  {
    const before = nutrition.kcalGoal(state(), '2026-12-30');
    setNow('2027-02-10');
    const old = nutrition.kcalGoal(state(), '2027-02-09');
    assert.equal(old, 2200);
    const nextPlan = planImport.checkPlan(
      { ...code([{ type: 'build', days: 90, kcal: 300 }]), name: 'B', start: '2027-02-10' },
      { today: '2027-02-10' },
    ).plan;
    open().applyPlan(nextPlan);
    assert.equal(nutrition.kcalGoal(state(), '2027-02-10'), 2950);
    assert.equal(nutrition.kcalGoal(state(), '2027-02-09'), 2200);
    assert.equal(nutrition.kcalGoal(state(), '2026-12-30'), before);
    open().applyPlan({ ...nextPlan, name: 'C' });
    assert.equal(state().nutrition.past.length, 1);
    open().undoPlan();
    assert.equal(state().plan.name, 'T');
    assert.equal(nutrition.kcalGoal(state(), '2027-02-10'), 2200);
    assert.ok(!state().nutrition.past?.length);
    setNow('2027-02-20');
    open().backToYearPlan();
    assert.equal(nutrition.kcalGoal(state(), '2027-02-19'), 2200);
    assert.equal(state().nutrition.past.length, 1);
    setNow('2027-03-01');
    open().setNutritionGoal({
      mode: 'custom',
      set: '2027-03-01',
      aim: 'maintain',
      weekly: 0,
      sex: 'male',
      weightKg: 80,
      heightCm: 180,
      age: 30,
      activity: 1.5,
    });
    assert.equal(state().nutrition.past.length, 2);
    assert.equal(nutrition.kcalGoal(state(), '2027-02-19'), 2200);
    const n = state().nutrition.past.length;
    setNow('2027-03-09');
    open().setNutritionGoal({ ...state().nutrition.goal, adjusts: [{ day: '2027-03-09', kcal: 100 }] });
    assert.equal(state().nutrition.past.length, n, 'a step of the same goal is not another goal');
  }
});

test('the money of a plan', () => {
  const today = '2026-12-23';
  const prompt = planImport.planPrompt(today, 'pt-PT');
  const code = planImport.findPlanCode(prompt);
  assert.ok(code);
  assert.deepEqual(code.money.fixed.length, 2);
  code.name = 'Mine';
  code.start = '2026-12-28';
  let read = planImport.checkPlan(code, { today });
  assert.deepEqual(read.plan.money, {
    income: 900,
    budget: 400,
    fixed: [
      { name: 'Gym', amount: 30, dayOfMonth: 1 },
      { name: 'Phone', amount: 15, dayOfMonth: 8 },
    ],
    goals: [{ name: 'Driving licence', target: 700, saved: 100, by: '2027-07-01' }],
  });
  const moneyOf = (x) => planImport.checkPlan({ ...code, money: x }, { today }).plan.money;
  assert.equal(moneyOf(null), null);
  assert.equal(moneyOf({ fixed: [], goals: null }), null);
  assert.deepEqual(
    moneyOf({
      budget: '350',
      fixed: [{ name: 'Netflix', cost: '8,99', day: 40 }, { name: 'netflix', amount: 3 }, { amount: 3 }, 7],
      goals: [
        { name: 'Trip', target: -1 },
        { name: 'Car', amount: 5000, by: 'someday' },
      ],
    }),
    {
      income: null,
      budget: 350,
      fixed: [{ name: 'Netflix', amount: 8.99, dayOfMonth: 31 }],
      goals: [{ name: 'Car', target: 5000, saved: 0, by: null }],
    },
  );
  assert.ok(!/\b(password|key)s? .*(give|tell) me/i.test(prompt));
});

test('numbers with their unit, and times and decimals as they are written in Portugal', () => {
  const { plan } = check([{ type: 'maintain', days: 56 }], {
    training: { daysPerWeek: '4 dias', time: '18h', lifts: [{ exercise: 'Bench press', kg: '62,5 kg', reps: '8 reps' }, { exercise: 'Squat', weight: '176 lb', reps: 5 }] },
    sleep: { wake: '07:30:00', bed: '23h' },
    habits: [{ name: 'Read', core: 'sim' }, { name: 'Cardio', times: '2x' }],
    quits: [{ name: 'Smoking', since: '20/12/2026', perDay: '4,50 €' }],
    money: {
      income: '1.250 €',
      budget: '400€',
      fixed: [{ name: 'Gym', amount: '29,90 €', day: 'dia 8' }, { name: 'Insurance', amount: '1.200,00 €', every: 'year', next: '15/03/2027' }],
      goals: [{ name: 'Car', target: '1 500 €', saved: '100,50' }],
    },
  });
  assert.deepEqual([plan.training.daysPerWeek, plan.training.time, plan.sleep], [4, '18:00', { wake: '07:30', bed: '23:00' }]);
  assert.deepEqual(plan.training.lifts, [{ name: 'Bench press', kg: 62.5, reps: 8 }, { name: 'Squat', kg: 80, reps: 5 }]);
  assert.deepEqual(plan.habits.map((h) => [h.name, h.core, h.times]), [['Read', true, undefined], ['Cardio', false, 2]]);
  assert.equal(plan.quits[0].perDay, 4.5);
  const { income, budget, fixed, goals } = plan.money;
  assert.deepEqual([income, budget], [1250, 400]);
  assert.deepEqual(fixed, [{ name: 'Gym', amount: 29.9, dayOfMonth: 8 }, { name: 'Insurance', amount: 1200, dayOfMonth: 15, month: 3 }]);
  assert.deepEqual([goals[0].target, goals[0].saved], [1500, 100.5]);
  // How long isn't when, and a range starts at its start.
  const other = check([{ type: 'maintain', days: 56 }], { training: { time: '18:00-19:30' }, sleep: { wake: '7h', sleep: '8h' } }).plan;
  assert.deepEqual([other.training.time, other.sleep], ['18:00', { wake: '07:00', bed: null }]);
});

test('lifting weights is the gym, not stepping on the scale', () => {
  const nameOf = (name) => check([{ type: 'maintain', days: 56 }], { habits: [name] }).plan.habits[0].name;
  for (const name of ['Weight training', 'Lift weights', 'Weights', 'Weightlifting']) assert.equal(nameOf(name), 'Gym', name);
  for (const name of ['Weigh myself', 'Log weight', 'Morning weigh-in', 'Weight check']) assert.equal(nameOf(name), 'Weigh in', name);
});

test('the example of the prompt, and the quits of a plan', () => {
  const today = '2026-12-23';
  const prompt = planImport.planPrompt(today, 'pt-PT');
  const from = prompt.indexOf('{\n  "app"');
  const example = prompt
    .slice(from, prompt.indexOf('\n}\n', from) + 2)
    .replace('PLAN NAME', 'Mine')
    .replace('YYYY-MM-DD', '2027-01-11')
    .replace('82, "fatPct"', '81, "fatPct"');
  const read = planImport.readPlan(example, { today });
  assert.ok(read.plan, JSON.stringify(read).slice(0, 300));
  assert.deepEqual(read.plan.quits, [{ name: 'Smoking', since: '2026-12-20', perDay: 4.5 }]);
  assert.deepEqual([read.plan.money.budget, read.plan.money.fixed.length, read.plan.money.goals[0].by], [400, 2, '2027-07-01']);
  assert.equal(read.plan.alterName, 'Atlas');
  const quitsOf = (quits) => planImport.checkPlan({ ...JSON.parse(example), quits }, { today }).plan.quits;
  assert.deepEqual(
    quitsOf([
      'Smoking',
      'smoking',
      { name: 'Sugar', since: '2027-01-05', perDay: -2 },
      { name: 'Soda', since: '20/11/2026', perDay: '3,5' },
      {},
      null,
      7,
    ]),
    [
      { name: 'Smoking', since: null, perDay: null },
      { name: 'Sugar', since: null, perDay: null },
      { name: 'Soda', since: '2026-11-20', perDay: 3.5 },
    ],
  );
});

test('a gym fee on its own, as older plans had it, is one of the fixed costs', () => {
  const code = planImport.findPlanCode(planImport.planPrompt(today, 'pt-PT'));
  const read = (money) => planImport.checkPlan({ ...code, name: 'Mine', start: '2026-12-28', money }, { today }).plan.money.fixed;
  assert.deepEqual(read({ gymMonthly: 30 }), [{ name: 'Gym', amount: 30, dayOfMonth: 1 }]);
  assert.equal(read({ gymMonthly: 30, fixed: [{ name: 'Gym', amount: 30, day: 1 }] }).length, 1, 'once');
});

test('undoing an import takes only what the plan brought', () => {
  const today = '2026-12-23';
  setNow(today);
  const read = planImport.checkPlan({ ...planImport.findPlanCode(planImport.planPrompt(today, 'pt-PT')), name: 'Mine', start: today }, { today });
  assert.ok(read.plan, read.errors?.join());
  const start = store.makeDefaultState();
  const s = app.storeWith({
    ...start,
    habits: [{ id: 'mine', name: 'Juggle', emoji: '🤹', stat: 'mind' }],
    quits: [{ id: 'old', name: 'Chess at night', startedAt: 1, resets: 0 }],
  });
  const before = JSON.parse(JSON.stringify(s.state));
  s.do.applyPlan(read.plan);
  assert.ok(s.state.habits.length > 1 && s.state.money.goals.length && s.state.money.subs.length, 'the plan brought things');
  // The rest of the day goes on: a new habit, a slip, a goal, a cost, and a habit of the plan's thrown out.
  s.do.addHabit('Piano', '🎹', 'mind');
  s.do.toggleHabit(s.state.habits.find((h) => h.name === 'Piano').id, today);
  s.do.resetQuit('old');
  s.do.addGoal({ name: 'Bike', target: 100 });
  s.do.addSub({ name: 'Phone', amount: 10, day: 3 });
  s.do.deleteHabit(s.state.habits.find((h) => !['Juggle', 'Piano'].includes(h.name)).id);
  s.do.undoPlan();
  const after = s.state;
  assert.deepEqual(after.habits.map((h) => h.name), ['Juggle', 'Piano']);
  assert.deepEqual(after.completions[today], [after.habits[1].id]);
  assert.equal(after.quits.map((q) => `${q.name} ${q.resets}`).join(), 'Chess at night 1');
  assert.deepEqual(after.money.goals.map((g) => g.name), ['Bike']);
  assert.deepEqual(after.money.subs.map((x) => x.name), ['Phone']);
  assert.deepEqual(after.program.coreIds, before.program.coreIds);
  assert.equal(after.archivedHabits.length, 0, 'what the plan brought is not left in the archive');
  assert.deepEqual([after.plan.name, after.money.budget, after.training.programs ?? []], [before.plan.name, before.money.budget, before.training.programs ?? []]);
});

test('a number with other words around it is not taken for something else', () => {
  const plan = (x) => check([{ type: 'cut', days: 56, kcal: -400 }], x).plan;
  const habit = (times) => plan({ habits: [{ name: 'Yoga flow', core: true, times }] }).habits.find((h) => h.name === 'Yoga flow');
  for (const times of ['1/day', '2 per day', '2x a day', '6:30', '2x por dia']) assert.deepEqual([habit(times).times, habit(times).core], [undefined, true], times);
  assert.deepEqual(['3x', '3 per week', '3 days a week'].map((t) => habit(t).times), [3, 3, 3]);
  const lift = (weight) => plan({ training: { daysPerWeek: 3, lifts: [{ exercise: 'Bench press', weight, reps: 5 }] } }).training.lifts[0]?.kg;
  assert.deepEqual(['80 kg (176 lb)', '176 lb (80 kg)', '176 lb', '62,5 kg', '80 kg x 5', '3x5 @ 80', 'bodyweight x 8'].map(lift), [80, 80, 80, 62.5, 80, undefined, undefined]);
  const perDay = (v) => plan({ quits: [{ name: 'Smoking', perDay: v }] }).quits[0].perDay;
  assert.deepEqual([4.5, '4,50 €', '1 pack (5 €)', '€5', '20 cigarettes'].map(perDay), [4.5, 4.5, 5, 5, null]);
  assert.deepEqual(['1.5k €', '2k', '1,5 mil', '1.500 €'].map((income) => plan({ money: { income } }).money.income), [1500, 2000, 1500, 1500]);
  assert.deepEqual(['6:30-7:30 pm', '18:00-19:00', '7 pm - 8 pm'].map(planImport.timeOf), [null, '18:00', '19:00']);
  assert.ok(plan({ habits: [{ name: 'Bodyweight training' }] }).habits.some((h) => h.name === 'Gym'));
  for (const name of ['Weight', 'Weigh in', 'Log weight', 'Morning weight']) assert.ok(!plan({ habits: [{ name }] }).habits.some((h) => h.name === 'Gym'), name);
});
