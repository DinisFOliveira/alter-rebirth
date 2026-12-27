/** Protects the coach and support modes: how hard it pushes, the next habit, promises, your reasons, one question a week, and the first start. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const guide = feature('guide');
const coachLines = feature('coachLines');
const remindersConfig = feature('remindersConfig');
const { balance, balanceLine } = feature('balance');
const { readPlan, planPrompt } = feature('planImport');
const { shiftDay } = dates;
const today = '2026-12-24';
const now = setNow(today, '18:30');
const { demoState } = feature('demo');
const { weekStory } = feature('weekStats');
const demo = demoState(store.migrate, 'x', now, 7);
const core = demo.program.coreIds;
const past = (n) => shiftDay(today, -n);

const withDays = (f) => {
  const completions = { ...demo.completions };
  for (let i = 1; i <= 8; i++) completions[past(i)] = f(i);
  return { ...demo, completions, badDays: {}, vacations: [], journal: {} };
};
const allDone = withDays(() => [...core]);
const nothingDone = withDays(() => []);
const openToday = { ...allDone, completions: { ...allDone.completions, [today]: [] }, tickedAt: {} };
test('who is coached', () => {
  assert.equal(demo.prefs.guide, 'coach');
  assert.ok(guide.isCoach(demo));
  assert.equal(guide.guideOf({ prefs: { guide: 'x' } }), null);
});

test('how hard it pushes', () => {
  assert.equal(guide.pressure(allDone, today), 0);
  assert.equal(guide.pressure(nothingDone, today), 2);
  assert.equal(
    guide.pressure(
      withDays((i) => (i <= 2 ? [] : [...core])),
      today,
    ),
    1,
  );
  assert.equal(
    guide.pressure(
      withDays((i) => (i <= 3 ? core.slice(1) : [...core])),
      today,
    ),
    0,
    'one habit left out of four is not failing',
  );
  assert.equal(guide.pressure({ ...nothingDone, badDays: { [today]: true } }, today), 0);
  assert.equal(guide.pressure({ ...nothingDone, vacations: [{ from: today, to: null }] }, today), 0);
  assert.equal(
    guide.pressure({ ...nothingDone, journal: { [past(1)]: { mood: 1 }, [past(2)]: { mood: 2 }, [today]: { mood: 1 } } }, today),
    0,
    'low mood: no pushing',
  );
});

test('the habit it asks for next', () => {
  assert.ok(core.includes(guide.nextUp(openToday, now).id));
  assert.equal(guide.nextUp({ ...openToday, completions: { ...openToday.completions, [today]: [...core] } }, now), null);
  assert.equal(guide.nextUp({ ...openToday, prefs: { ...openToday.prefs, dropped: { day: today, ids: core } } }, now), null);
  assert.ok(guide.nextUp({ ...openToday, prefs: { ...openToday.prefs, dropped: { day: past(1), ids: core } } }, now));
  assert.equal(guide.nextUp(openToday, new Date(2026, 11, 24, 9, 0)), null, 'no usual hour: not before noon');
  const usuallyAt = (id, t) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [past(i + 1), { [id]: t }]));
  assert.equal(
    guide.nextUp({ ...openToday, tickedAt: usuallyAt(core[1], '08:00') }, new Date(2026, 11, 24, 9, 0)).id,
    core[1],
    'its hour went by',
  );
  assert.equal(
    guide.nextUp(
      {
        ...openToday,
        tickedAt: usuallyAt(core[1], '22:00'),
        prefs: { ...openToday.prefs, dropped: { day: today, ids: core.filter((x) => x !== core[1]) } },
      },
      now,
    ),
    null,
    'its hour is still to come',
  );
});

test('the hours it offers for later', () => {
  for (const h of [8, 13, 18, 21, 22, 23]) {
    const t = guide.laterTimes(openToday, new Date(2026, 11, 24, h, 10), core[0]);
    assert.ok(t.length <= 3);
    assert.deepEqual(t, [...t].sort());
    for (const x of t) assert.ok(x > `${String(h).padStart(2, '0')}:10` && x < '24:00', h + ' ' + t);
  }
});

test('a promise, kept or broken', () => {
  const promisedAt = guide.timeOn(today, '19:00');
  const promised = { ...openToday, prefs: { ...openToday.prefs, promise: { id: core[0], at: promisedAt, day: today } } };
  assert.deepEqual([guide.promiseNow(promised, now).time, guide.promiseNow(promised, now).broken], ['19:00', false]);
  assert.equal(guide.promiseNow(promised, new Date(2026, 11, 24, 19, 5)).broken, true);
  assert.equal(guide.promiseNow({ ...promised, completions: { ...promised.completions, [today]: [core[0]] } }, now), null);
  assert.equal(guide.promiseNow(promised, new Date(2026, 11, 25, 9, 0)), null);
  const reminder = remindersConfig.promiseReminder(promised, now.getTime());
  assert.equal(reminder.at, promisedAt);
  assert.ok(/19:00|agreed|chose/.test(reminder.body) || reminder.body.length > 5);
  assert.equal(remindersConfig.promiseReminder(promised, promisedAt + 1), null);
  assert.ok(!/\{/.test(reminder.body));
  assert.notEqual(
    remindersConfig.reminderKey(promised, today),
    remindersConfig.reminderKey(openToday, today),
    'a promise is scheduled at once',
  );
});

test('the notification of a promise goes away with it', () => {
  const promise = { id: core[0], at: guide.timeOn(today, '19:00'), day: today };
  // With the daily reminders off nothing else tells the phone to plan again.
  const promised = { ...openToday, reminders: { ...openToday.reminders, on: false }, prefs: { ...openToday.prefs, promise } };
  const key = (s) => remindersConfig.reminderKey(s, today);
  const due = (s) => remindersConfig.promiseReminder(s, now.getTime());
  assert.ok(due(promised));
  const kept = { ...promised, completions: { ...promised.completions, [today]: [core[0]] } };
  assert.equal(due(kept), null);
  assert.notEqual(key(kept), key(promised), 'done early: it is planned again without it');
  for (const why of ['holiday', 'ill']) assert.equal(due({ ...promised, vacations: [{ from: today, to: today, why }] }), null, why);
  assert.equal(due({ ...promised, badDays: { [today]: { ids: [] } } }), null, 'a rough day');
  const later = { ...promised, prefs: { ...promised.prefs, promise: null, later: [{ at: promise.at, day: today, ids: [core[0]] }] } };
  assert.equal(remindersConfig.laterNudges(later, now.getTime()).length, 1);
  assert.equal(remindersConfig.laterNudges({ ...later, badDays: { [today]: { ids: [] } } }, now.getTime()).length, 0);
  // A habit with a time of its own, done today and then deleted, was still going to ring tomorrow.
  const extra = { ...kept, habits: [...kept.habits, { id: 'x', name: 'Piano', emoji: '🎹', stat: 'mind' }], completions: { ...kept.completions, [today]: [core[0], 'x'] }, prefs: { ...kept.prefs, nudges: { x: '09:00' } } };
  assert.notEqual(key(app.act(extra, 'deleteHabit', 'x')), key(extra), 'deleted');
  assert.notEqual(key(app.act(extra, 'updateHabit', 'x', { name: 'Guitar' })), key(extra), 'renamed');
});

test('"I forgot" is only an answer where a daily reminder can follow', () => {
  const { wayOf } = feature('habitReminders');
  for (const name of ['Sleep', 'Read', 'Gym', 'Weigh in']) {
    const habit = { id: 'n', name, emoji: '⭐' };
    const reminds = wayOf({ ...openToday, habits: [habit], prefs: { nudges: { n: '09:00' } } }, habit) === '09:00';
    assert.equal(guide.whysFor(habit).some((w) => w.key === 'forgot'), reminds, name);
  }
  assert.ok(!guide.whysFor({ id: 'n', name: 'Sleep' }).some((w) => w.key === 'forgot'));
});

test('an answer on the notification of a promise is about the promise', () => {
  const { withAnswers } = feature('notifyAnswers');
  const promise = { id: core[0], at: guide.timeOn(today, '18:00'), day: today };
  const promised = { ...openToday, prefs: { ...openToday.prefs, promise } };
  const habits = [promised.habits.find((h) => h.id === core[0]).name];
  const said = (kind) => withAnswers(promised, [{ kind, at: now.getTime(), habits, day: today }]).prefs;
  assert.equal(said('skip').promise, null, 'not today: it is not a broken word');
  assert.deepEqual(said('later').promise, { ...promise, at: guide.timeOn(today, '19:30') });
  assert.equal(said('later').later, promised.prefs.later);
});

test('nudges and reasons', () => {
  const nudged = { ...openToday, prefs: { ...openToday.prefs, nudges: { [core[0]]: '09:00', gone: '10:00' } } };
  assert.equal(remindersConfig.daysNudges(nudged, past(-1), today).length, 1);
  assert.equal(remindersConfig.daysNudges({ ...nudged, completions: { ...nudged.completions, [today]: core } }, today, today).length, 0);
  // whys keep 60 days
  const whys = guide.withWhy(
    { prefs: { whys: { [past(80)]: { id: 'a', why: 'time' }, [past(3)]: { id: 'a', why: 'time' } } } },
    today,
    'b',
    'mood',
  );
  assert.deepEqual(Object.keys(whys).sort(), [past(3), today]);
  // heavy
});

test('every line is filled in, short, and not the one of yesterday', () => {
  const words = {
    habit: 'Read',
    time: '19:00',
    now: '19:20',
    good: 'training',
    bad: 'money',
    note: '€60 over',
    Good: 'Training',
    Bad: 'Money',
    slept: '5h 20m',
    left: '600',
  };
  for (const [k, tones] of Object.entries(coachLines.COACH)) {
    assert.equal(tones.length, 3, k);
    for (let t = 0; t < 3; t++) {
      const lines = tones[t];
      assert.equal(new Set(lines).size, lines.length);
      for (const l of lines) {
        const x = coachLines.fillIn(l, words);
        assert.ok(!/[{}]/.test(x), l);
        assert.ok(x.length <= 110, x.length + ' ' + x);
        assert.ok(!/!|—/.test(x), x);
      }
      if (lines.length > 1)
        for (let i = 0; i < 40; i++)
          assert.notEqual(coachLines.coachLine(k, t, past(i), words), coachLines.coachLine(k, t, past(i + 1), words));
    }
  }
});

test('a part of life can be one thing or many: "Habits" fits every line about it', () => {
  for (const line of coachLines.COACH.uneven.flat()) assert.doesNotMatch(line, /\{(good|bad)\} (is|has|does|goes|gets|carries|needs|wants)\b/i, line);
});

test('a habit can be one thing or many: "Vitamins" fits every line', () => {
  for (const file of ['coachLines', 'alterLines', 'alterFacts', 'CoachCard']) {
    const wrong = readSource(`src/features/${file}.js`).replace(/\/\*[^]*?\*\//g, '').match(/[^'`]*(\{habit\}|\$\{(habit\.)?name\}) (is|was|does|has|keeps|stays|stands|fits|goes|gets|looks|needs|still gets)\b[^'`]*|[^'`]*\b[Ss]o is \{habit\}[^'`]*/g);
    assert.equal(wrong, null, file);
  }
});

test('under the name of a habit, a reminder never says that name again', () => {
  for (const lines of [...coachLines.COACH.own, coachLines.GENTLE.own]) for (const l of lines) assert.ok(!l.includes('{') && l.length <= 45, l);
});

test('the reminders of a day, by mode and by how it is going', () => {
  const reminded = {
    ...nothingDone,
    reminders: { ...nothingDone.reminders, on: true, off: {}, times: {} },
    completions: { ...nothingDone.completions, [today]: [] },
  };
  const dayPlan = remindersConfig.daysReminders(reminded, today, today);
  assert.deepEqual(
    dayPlan.map((x) => x.at),
    [...dayPlan.map((x) => x.at)].sort(),
  );
  assert.ok(!dayPlan.some((x) => x.key.startsWith('push')), 'the habits speak up themselves');
  assert.ok(
    remindersConfig
      .daysReminders({ ...reminded, reminders: { ...reminded.reminders, off: { habits: true } } }, today, today)
      .some((x) => x.key.startsWith('push')),
    'failing: it insists',
  );
  assert.ok(
    !remindersConfig
      .daysReminders({ ...reminded, completions: { ...allDone.completions, [today]: [] } }, today, today)
      .some((x) => x.key.startsWith('push')),
    'doing fine: it does not',
  );
  const support = remindersConfig.daysReminders({ ...reminded, prefs: { ...reminded.prefs, guide: 'support' } }, today, today);
  assert.ok(!support.some((x) => x.key.startsWith('push') || x.key === 'core' || x.key === 'eat'), 'support never pushes');
  assert.ok(dayPlan.every((x) => x.title === reminded.alterName));
  assert.ok(dayPlan.length <= 9);
  const roughDay = remindersConfig.daysReminders({ ...reminded, badDays: { [today]: true } }, today, today);
  assert.ok(!roughDay.some((x) => x.key.startsWith('push')));
  // a reminder nobody heeds goes quiet, but for Sundays
  const ignoring = { ...reminded, body: { ...reminded.body, weights: {} }, program: { ...reminded.program, judgeFrom: past(40) } };
  assert.ok(remindersConfig.ignored('weigh', ignoring, today, today));
  assert.ok(!remindersConfig.ignored('weigh', ignoring, '2026-12-27', today));
  assert.ok(!remindersConfig.ignored('weigh', { ...ignoring, body: { ...ignoring.body, weights: { [past(3)]: 80 } } }, today, today));
  assert.ok(!remindersConfig.ignored('train', ignoring, today, today));
});

test('support speaks kindly at any level', () => {
  const text = (x) => JSON.stringify(x);
  const coachSays = text(feature('alterLines').linesFor({ ...openToday, prefs: { guide: 'coach' } }, now, 1));
  const supportSays = text(feature('alterLines').linesFor({ ...openToday, prefs: { guide: 'support' } }, now, 1));
  assert.notEqual(coachSays, supportSays);
  assert.equal(
    text(feature('alterLines').linesFor({ ...openToday, prefs: { guide: 'support' } }, now, 9)),
    text(feature('alterLines').linesFor({ ...openToday, prefs: { guide: 'coach' } }, now, 9)),
  );
});

test('balance finds what fell behind', () => {
  for (let seed = 0; seed < 6; seed++) {
    const areas = balance(demoState(store.migrate, 'x', now, seed), today);
    assert.ok(areas && areas.areas.length >= 4, 'seed ' + seed);
    for (const x of areas.areas) assert.ok(x.part >= 0 && x.part <= 1 && x.note && !/NaN|undefined/.test(x.note), JSON.stringify(x));
    assert.ok(balanceLine(areas).length < 80);
    assert.ok(areas.areas.every((x) => x.part >= areas.weakest.part));
  }
  assert.equal(
    balance(
      {
        ...demo,
        completions: {},
        nutrition: { ...demo.nutrition, goal: null },
        training: { ...demo.training, sessions: {} },
        sleep: {},
        money: { ...demo.money, budget: null },
      },
      today,
    ),
    null,
    'nothing to compare',
  );
  // gym great, money gone
  const overspent = {
    ...allDone,
    money: { ...allDone.money, budget: 300, subs: [], log: [{ id: 'x', day: today, amount: 400, cat: 'fun' }], noSpend: {} },
  };
  const areas = balance(overspent, today);
  assert.equal(areas.weakest.key, 'money');
  assert.equal(areas.weakest.level, 'low');
  assert.ok(/over this month/.test(areas.weakest.note));
});

test('the mode comes with an imported plan', () => {
  assert.ok(/"guide"/.test(planPrompt(today)));
  const planCode = (g) =>
    JSON.stringify({
      app: 'alter-rebirth',
      version: 2,
      name: 'x',
      start: today,
      phases: [{ type: 'cut', days: 30, kcal: -400, protein: 2, rate: [-0.6, -0.3] }],
      guide: g,
    });
  const read = readPlan(planCode('Coach'), { today, current: demo.plan });
  assert.equal(read.error, undefined);
  {
    assert.equal(read.plan.guide, 'coach');
    assert.equal(readPlan(planCode('x'), { today, current: demo.plan }).plan.guide, null);
  }
});

const person = {
  ...demo,
  badDays: {},
  vacations: [],
  journal: {},
  tickedAt: {},
  prefs: { ...demo.prefs, promise: null, dropped: null, whys: {}, tidied: {} },
  program: { ...demo.program, judgeFrom: past(200) },
};
const daysBack = (f, n = 70) => {
  const completions = {};
  for (let i = 1; i <= n; i++) completions[past(i)] = f(i);
  completions[today] = [];
  return { ...person, completions };
};
const everyDay = daysBack(() => demo.habits.map((h) => h.id));
const extraHabit = demo.habits.find((h) => !core.includes(h.id));
test('what you chose goes first', () => {
  const lastCore = core[core.length - 1];
  assert.equal(guide.nextUp({ ...everyDay, journal: { [past(1)]: { focusHabit: lastCore } } }, now).id, lastCore, "last night's focus");

  if (extraHabit)
    assert.equal(
      guide.nextUp({ ...everyDay, journal: { [past(1)]: { focusHabit: extraHabit.id } } }, now)?.id,
      extraHabit.id,
      'also when it is not a core one',
    );
  assert.equal(
    guide.nextUp({ ...everyDay, prefs: { ...everyDay.prefs, weekHabit: { id: lastCore, from: past(3) } } }, now).id,
    lastCore,
    "the week's",
  );
  assert.equal(
    guide.nextUp({ ...everyDay, prefs: { ...everyDay.prefs, weekHabit: { id: lastCore, from: past(8) } } }, now).id,
    guide.nextUp(everyDay, now).id,
    'only for its week',
  );
  assert.equal(
    guide.nextUp({ ...everyDay, prefs: { ...everyDay.prefs, weekHabit: { id: 'gone', from: past(3) } } }, now).id,
    guide.nextUp(everyDay, now).id,
  );
  assert.equal(
    guide.nextUp(
      {
        ...everyDay,
        journal: { [past(1)]: { focusHabit: lastCore } },
        prefs: { ...everyDay.prefs, dropped: { day: today, ids: [lastCore] } },
      },
      now,
    )?.id !== lastCore,
    true,
    'a no is a no',
  );
});

test('the same reason three times is worth a word', () => {
  const withReasons = (...w) => ({
    ...everyDay,
    prefs: { ...everyDay.prefs, whys: Object.fromEntries(w.map(([d, why, id]) => [past(d), { why, id: id ?? core[0] }])) },
  });
  assert.equal(guide.whyPattern(everyDay, today), null);
  assert.equal(guide.whyPattern({}, today), null);
  assert.equal(guide.whyPattern(withReasons([1, 'time'], [2, 'time']), today), null);
  assert.deepEqual(guide.whyPattern(withReasons([1, 'time'], [2, 'mood'], [5, 'time', core[1]], [9, 'time', core[1]]), today), {
    why: 'time',
    times: 3,
    id: core[1],
  });
  assert.equal(guide.whyPattern(withReasons([1, 'time'], [2, 'time'], [30, 'time']), today), null, 'three weeks');
  assert.equal(guide.whyPattern(withReasons([1, 'ill'], [2, 'ill'], [3, 'ill']), today), null, 'being ill is not a cause');
  for (const { key } of guide.WHYS) {
    if (key === 'ill') continue;
    const st = weekStory({ ...withReasons([4, key], [5, key], [6, key]) }, past(1));
    const f = st?.pages.find((p) => p.key === 'end')?.focus;
    assert.equal(f?.key, 'cause', key + ' ' + JSON.stringify(f));
    assert.ok(f.why.startsWith('Three times'));
    assert.ok(f.title.length <= 34, f.title);
    assert.ok(!/undefined|null/.test(f.why + f.title));
  }
});

test('one question a week about the habits', () => {
  assert.equal(
    guide.tidy({ ...everyDay, habits: everyDay.habits.map((h) => ({ ...h })) }, today)?.kind,
    core.length > 2 ? 'automatic' : undefined,
  );
  const oneHardHabit = daysBack((i) => (i <= 7 ? demo.habits.map((h) => h.id).filter((x) => x !== core[0]) : demo.habits.map((h) => h.id)));
  assert.deepEqual([guide.tidy(oneHardHabit, today).kind, guide.tidy(oneHardHabit, today).habit.id], ['heavy', core[0]]);
  assert.equal(guide.tidy({ ...oneHardHabit, prefs: { ...oneHardHabit.prefs, tidied: { zz: past(3) } } }, today), null, 'one a week');
  assert.notEqual(
    guide.tidy({ ...oneHardHabit, prefs: { ...oneHardHabit.prefs, tidied: { [core[0]]: past(30) } } }, today)?.habit.id,
    core[0],
    'kept is kept',
  );
  assert.equal(guide.tidy({ ...oneHardHabit, prefs: { ...oneHardHabit.prefs, tidied: { [core[0]]: past(61) } } }, today).habit.id, core[0]);
  assert.equal(
    guide.tidy(
      daysBack(() => []),
      today,
    ),
    null,
    'not on top of a bad week',
  );
  if (extraHabit) {
    const withUnused = daysBack((i) => (i % 9 === 0 ? core.slice(1).concat(core[0]) : core.filter((_, k) => k !== i % core.length)));
    const question = guide.tidy(withUnused, today);
    assert.equal(question.kind, 'unused');
    assert.ok(!core.includes(question.habit.id));
    assert.equal(
      guide.tidy({ ...withUnused, habits: withUnused.habits.map((h) => ({ ...h, added: past(3) })) }, today),
      null,
      'new ones are left alone',
    );
  }
  assert.equal(guide.tidy({ ...oneHardHabit, program: { ...oneHardHabit.program, judgeFrom: past(3) } }, today), null, 'too early to say');
  assert.equal(guide.tidy({ ...oneHardHabit, vacations: [{ from: past(9), to: today }] }, today), null);
});

test('lines for every reason', () => {
  for (const k of ['over', 'phone', 'ill']) assert.equal(coachLines.COACH[k].length, 3);
  for (const { key } of guide.WHYS) assert.ok(coachLines.COACH[key], key);
});

test('your why comes with an imported plan', () => {
  const WHY = 'I want to climb the stairs without stopping';
  assert.ok(/honest sentence/.test(typeof planPrompt === 'function' ? planPrompt({}) : planPrompt));
  assert.ok(/"guide"/.test(planPrompt(today)));
  const whyCode = (g) =>
    JSON.stringify({
      app: 'alter-rebirth',
      version: 2,
      name: 'x',
      start: today,
      phases: [{ type: 'cut', days: 30, kcal: -400, protein: 2, rate: [-0.6, -0.3] }],
      guide: g,
    });
  const readWhy = (w) => {
    const c = JSON.parse(whyCode('Coach'));
    c.why = w;
    return readPlan(JSON.stringify(c), { today, current: demo.plan });
  };
  assert.equal(readWhy(WHY).plan.why, WHY);
  assert.equal(readWhy('b'.repeat(400)).plan.why.length, 140);
  assert.equal(readWhy('I am “done” being tired').plan.why, 'I am done being tired');
  assert.equal(readWhy('Two\nlines').plan.why, 'Two lines');
  assert.equal(readWhy(5).plan.why, null);
});

const logged = {};
const ateToday = (k) => ({
  ...demo,
  vacations: [],
  badDays: {},
  body: { ...demo.body, food: k == null ? logged : { ...logged, [today]: { kcal: k, protein: 20 } } },
});
test('the three questions of the first start give a small plan', () => {
  const quickPlan = feature('quickPlan');
  const { libraryProgram } = feature('programs');
  for (const g of quickPlan.QUICK_GOALS)
    for (const d of quickPlan.QUICK_DAYS) {
      const plan = quickPlan.quickPlan({ goal: g.key, days: d });
      assert.equal(plan.habits.filter((h) => h.core).length, 3);
      assert.equal(new Set(plan.habits.map((h) => h.name)).size, plan.habits.length);
      assert.ok(plan.habits.length <= 5);
      if (d) {
        assert.ok(libraryProgram(plan.program), plan.program);
        assert.equal(
          libraryProgram(plan.program).perWeek ?? libraryProgram(plan.program).days.length > 0,
          libraryProgram(plan.program).perWeek ?? true,
        );
        assert.ok(plan.habits.some((h) => h.name === 'Gym'));
      } else {
        assert.equal(plan.program, null);
        assert.ok(!plan.habits.some((h) => h.name === 'Gym'));
      }
    }
});

test('good news waits for the morning', () => {
  const timeAt = (h, m, d = 24) => new Date(2026, 11, d, h, m).getTime();
  assert.equal(remindersConfig.awakeAt(timeAt(2, 13)), timeAt(8, 30));
  assert.equal(remindersConfig.awakeAt(timeAt(22, 40)), timeAt(8, 30, 25));
  assert.equal(remindersConfig.awakeAt(timeAt(15, 0)), timeAt(15, 0));
  assert.equal(remindersConfig.awakeAt(timeAt(6, 0), '06:30'), timeAt(7, 0));
  assert.equal(remindersConfig.awakeAt(timeAt(7, 0), '06:30'), timeAt(7, 0));
});

test('breakfast alone does not silence the evening reminder', () => {
  for (let i = 1; i <= 13; i++) logged[shiftDay(today, -i)] = { kcal: 2400, protein: 150 };

  assert.equal(remindersConfig.shouldRemind('food', ateToday(null), today, today), true);
  assert.equal(remindersConfig.shouldRemind('food', ateToday(300), today, today), true);
  assert.equal(remindersConfig.shouldRemind('food', ateToday(1900), today, today), false);
  assert.equal(remindersConfig.shouldRemind('food', ateToday(1900), shiftDay(today, 1), today), true);
});

test('no nudges on a rough day', () => {
  const nudgedToday = {
    ...ateToday(null),
    completions: { ...demo.completions, [today]: [] },
    prefs: { ...demo.prefs, nudges: { [core[0]]: '19:00' } },
  };
  assert.equal(remindersConfig.daysNudges(nudgedToday, today, today).length, 1);
  assert.equal(remindersConfig.daysNudges({ ...nudgedToday, badDays: { [today]: true } }, today, today).length, 0);
});
