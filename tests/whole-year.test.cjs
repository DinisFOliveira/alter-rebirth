/** Protects a whole year: a made-up person lives 400 days, and every page of the app has numbers and words that make sense. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;
const plan = feature('plan');
const progression = feature('progression');
const program = feature('program');
const insights = feature('insights');
const money = feature('money');
const life = feature('life');
const sleep = feature('sleep');
const remindersConfig = feature('remindersConfig');
const nutrition = feature('nutrition');
const review = feature('review');

const START = '2026-12-01';
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const person = {
  alterName: 'Nova',
  habits: ['Weigh in', 'Log food', 'Protein', 'Read', 'Walk'].map((n, i) => ({
    id: 'h' + i,
    name: n,
    emoji: '⭐',
    xp: 10,
    stat: 'body',
    ...(i === 4 ? { per: 'week' } : {}),
  })),
  archivedHabits: [],
  completions: {},
  journal: {},
  body: { weights: {}, food: {}, inbody: [] },
  training: { sessions: {}, programs: [] },
  program: { startDay: START, judgeFrom: START, coreIds: ['h0', 'h1', 'h2'], coreHistory: [{ from: START, ids: ['h0', 'h1', 'h2'] }] },
  quits: [{ id: 'q', name: 'Smoking', startedAt: setNow('2026-12-01', '10:00').getTime(), bestMs: 0, resets: 0, perDay: 4 }],
  money: {
    ...money.EMPTY_MONEY,
    budget: 450,
    income: 900,
    log: [],
    subs: [{ id: 's', name: 'Music', amount: 7.99, dayOfMonth: 31, since: START }],
  },
  haircut: START,
  focus: {},
  vacations: [],
  social: { log: [] },
  plan: plan.DEFAULT_PLAN ? { ...plan.DEFAULT_PLAN, firstStart: START } : { firstStart: START },
  prefs: {},
  habitTimers: {},
  nutrition: { ...nutrition.EMPTY_NUTRITION },
  sleep: {},
  badDays: {},
  reminders: { on: true, times: {}, schedule: { bed: '23:30', wake: '07:30' } },
  timer: null,
  xpBank: 0,
};
const NO_LIMIT = /rules\.(missCap|relapseMax)$|protein$/; // Infinity on purpose: no limit, and no goal set yet
const problems = [];
const look = (v, where, depth = 0) => {
  if (depth > 5 || v == null) return;
  if (typeof v === 'number') {
    if (!Number.isFinite(v) && !NO_LIMIT.test(where)) problems.push(where + ' = ' + v);
  } else if (typeof v === 'string') {
    if (/undefined|NaN|Invalid|\[object/.test(v)) problems.push(where + ' "' + v.slice(0, 80) + '"');
  } else if (typeof v === 'object') for (const k in v) look(v[k], where + '.' + k, depth + 1);
};
const check = (name, f) => {
  try {
    look(f(), name);
  } catch (e) {
    problems.push(name + ' THROWS ' + e.message);
  }
};

test('400 days, one at a time', () => {
  let day = START;
  let checked = 0;
  const phases = [];
  const levels = [];
  for (let i = 0; i < 400; i++) {
    day = dates.dayKey(dates.addDays(dates.parseDay(START), i));
    if (i && dates.daysBetween(START, day) !== i) problems.push('days ' + day);
    if (random() < 0.9) person.completions[day] = ['h0', 'h1', 'h2', 'h3'].filter(() => random() < 0.93);
    if (random() < 0.8) person.body.weights[day] = 78 + i * 0.01 + random() * 0.6;
    if (random() < 0.85) person.body.food[day] = { kcal: 2400 + Math.round(random() * 1200), protein: 110 + Math.round(random() * 80) };
    if (random() < 0.7) person.journal[day] = { reviewed: true, mood: 1 + Math.floor(random() * 5), energy: 3, wins: ['ate'] };
    if (random() < 0.8) person.sleep[day] = { bed: '23:45', wake: '07:15' };
    if (random() < 0.6) person.money.log.push({ id: 'm' + i, day: day, amount: Math.round(random() * 3000) / 100, cat: 'food' });
    if (i % 3) continue;
    checked++;
    const now = setNow(day, '09:00');
    check(day + ' prog', () => {
      const p = progression.progression(person, day);
      if (!i || i % 30 === 0) levels.push(day.slice(0, 7) + ':' + p.level);
      const sum = Object.values(p.earned).reduce((x, y) => x + y, 0);
      return { ...p, sum };
    });
    check(day + ' status', () => {
      const s = program.programStatus(person, day);
      if (phases[phases.length - 1] !== s.phase.name) phases.push(s.phase.name);
      return s;
    });
    check(day + ' phase', () => plan.phaseFor(person.plan, day));
    check(day + ' trend', () => plan.trendStatus(person, day));
    check(day + ' inbody', () => plan.nextInbody(person, day));
    check(day + ' avg', () => plan.weekAverage(person.body, day));
    check(day + ' sum', () => insights.weekSummary(person, day));
    check(day + ' alerts', () => insights.trendAlerts(person, day));
    check(day + ' mood', () => insights.alterMood(person, day, false, true));
    check(day + ' money', () => money.daySummary(person, day));
    check(day + ' month', () => money.monthDays(person, day));
    check(day + ' control', () => money.controlRun(person, day));
    check(day + ' charges', () => money.nextCharges(person, day));
    check(day + ' chargesOn', () => money.chargesOn(person, day));
    check(day + ' target', () => nutrition.foodTargets(person, day));
    check(day + ' remain', () => nutrition.remaining(person, day));
    check(day + ' social', () => life.socialThisWeek(person, day));
    check(day + ' hair', () => life.haircutStatus(person, day));
    check(day + ' quit', () => life.nextQuitMilestone(person.quits[0], now.getTime()));
    check(day + ' guess', () => sleep.scheduleGuess(person, now));
    check(day + ' revrun', () => review.reviewRun(person.journal, day));
    for (const r of remindersConfig.REMINDERS)
      check(day + ' rem ' + r.key, () => [
        String(remindersConfig.shouldRemind(r.key, person, day, day)),
        remindersConfig.reminderBody(r, person, day, day),
        remindersConfig.reminderTitle(r, person.reminders),
      ]);
    check(day + ' key', () => remindersConfig.reminderKey(person, day));
  }
  assert.deepEqual(problems, []);
  assert.equal(checked, 134);
  assert.ok(phases.length >= 4, phases.join());
  assert.ok(+levels.at(-1).split(':')[1] > +levels[0].split(':')[1]);
});
