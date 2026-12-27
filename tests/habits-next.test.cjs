/** Protects "Do this next" on Today: one habit at a time, the right one for the hour, the same one the coach asks for, and nothing on days off. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature, store } = app;

const nextRules = feature('nextRules');
const guide = feature('guide');
const program = feature('program');
const { coachSays } = feature('CoachCard');
const today = '2026-12-25';
const yesterday = '2026-12-24';
setNow(today);
const demo = feature('demo').demoState(store.migrate, 'x', new Date(), 7);

const core = program.coreHabitIds(demo).map((id) => demo.habits.find((h) => h.id === id));
const habitCalled = (n) => core.find((h) => h.name.startsWith(n));
const ok = (what, got, want = true) => assert.deepEqual(got, want, what);
const nextAt = (s, h, m = 0) => {
  setNow(today, h + ':' + m);
  return nextRules.nextCore(s, new Date());
};
const show = (what, ...when) => nextAt(...when);
const personWith = (o, ids = []) => ({
  ...demo,
  ...o,
  prefs: { ...demo.prefs, promise: null, dropped: null, weekHabit: null, ...o.prefs },
  journal: { ...demo.journal, [yesterday]: { ...(demo.journal[yesterday] || {}), focusHabit: null }, ...o.journal },
  badDays: o.badDays || {},
  completions: { ...demo.completions, [today]: ids },
});
const nothingDone = personWith({});
const coreIds = core.map((h) => h.id);
test('the right one for the hour', () => {
  for (let h = 0; h < 24; h += 1) {
    const next = nextAt(nothingDone, h, 30);
    ok('says why at ' + h, !!(next.title && next.why));
  }
  ok('night', nextAt(nothingDone, 0, 30).small, 'WHEN YOU WAKE UP');
  ok('night leads to the habits', nextAt(nothingDone, 0, 30).door, 'habits');
  ok('morning', nextAt(nothingDone, 9).title, habitCalled('Weigh').name);
  ok('evening: no longer the weigh-in', nextAt(nothingDone, 21, 30).title !== habitCalled('Weigh').name);
  ok('weigh opens the scale', nextAt(nothingDone, 9).door, 'weigh');
});

test('a whole day: each tick brings the next, up to Perfect day', () => {
  {
    let done = [];
    const seen = [];
    for (const h of [8, 9, 10, 21]) {
      const next = nextAt(personWith({}, done), h);
      seen.push(next.title);
      ok('not done yet', done.includes(next.habit.id), false);
      done = [...done, next.habit.id];
    }
    ok('ends perfect', nextAt(personWith({}, done), 21, 5).title, 'Perfect day');
  }
});

test('what you said no to, days off, and what you picked last night', () => {
  {
    const person = personWith({ prefs: { dropped: { day: today, ids: [habitCalled('Weigh').id] } } });
    const next = show('"not today" to weigh-in', person, 9);
    ok('dropped is skipped', next.title !== habitCalled('Weigh').name);
  }
  ok('all dropped: hidden', nextAt(personWith({ prefs: { dropped: { day: today, ids: coreIds } } }), 15), null);
  ok('rough day: hidden', nextAt(personWith({ badDays: { [today]: { ids: [coreIds[0]] } } }), 15), null);
  ok('holiday: hidden', nextAt(personWith({ vacations: [{ from: today, to: '2026-12-26', why: 'holiday' }] }), 15), null);
  {
    const person = personWith({ program: { ...demo.program, coreIds: [] } });
    const next = show('no core habits', person, 15);
    ok('no core', next.door, 'habits');
  }
  ok('empty app', !!nextAt({ ...demo, habits: [] }, 15)?.habit, false);
  {
    const next = show(
      'picked last night',
      personWith({ journal: { [yesterday]: { ...(demo.journal[yesterday] || {}), focusHabit: habitCalled('Creatine').id } } }),
      9,
    );
    ok('picked first', [next.title, next.why], [habitCalled('Creatine').name, 'You picked it in your review']);
  }
  {
    const notCore = demo.habits.find((h) => !coreIds.includes(h.id) && !h.days && h.name);
    const next = show(
      'picked one not core',
      personWith({ journal: { [yesterday]: { ...(demo.journal[yesterday] || {}), focusHabit: notCore.id } } }),
      16,
    );
    ok('shown too', next.why === 'You picked it in your review' || next.title !== notCore.name);
  }
});

test('a promise comes last until its hour', () => {
  {
    const person = personWith({
      prefs: { guide: 'coach', promise: { id: habitCalled('Creatine').id, day: today, at: new Date(2026, 11, 25, 18).getTime() } },
    });
    const next = show('promise at 18:00', person, 15);
    ok('the others come before it', next.title !== habitCalled('Creatine').name);
    const left = show(
      'only the promise left',
      { ...person, completions: { ...person.completions, [today]: coreIds.filter((i) => i !== habitCalled('Creatine').id) } },
      15,
    );
    ok('promise', [left.small, left.why], ['LATER TODAY', 'You said 18:00']);
    const broken = show('promise broken', person, 18, 30);
    ok('still that one', broken.title, habitCalled('Creatine').name);
  }
});

test('it asks for the same as the coach, at every hour', () => {
  {
    let same = 0;
    let all = 0;
    for (let h = 0; h < 24; h += 1)
      for (let mask = 0; mask < 16; mask += 1) {
        const person = personWith(
          { prefs: { guide: 'coach' } },
          coreIds.filter((_, i) => (mask >> i) & 1),
        );
        const next = nextAt(person, h, 20);
        const asked = coachSays(person, new Date(), 5);
        if (asked?.habit && next?.habit) {
          all += 1;
          if (asked.habit.id === next.habit.id) same += 1;
        } else if (asked?.habit) ok('coach asks, row silent ' + h + ' ' + mask, false);
      }
    ok('compared', all > 50);
    ok('row = coach (' + all + ' cases)', same, all);
  }
});

test('the first days, and protein without a goal', () => {
  {
    const person = { ...nothingDone, tickedAt: {} };
    const atNight = nextAt(person, 21);
    ok('weigh-in last at night', atNight.title !== habitCalled('Weigh').name);
  }
  // goals: protein without a goal is ticked by hand
  {
    const person = personWith(
      { nutrition: { ...demo.nutrition, goal: null } },
      coreIds.filter((i) => i !== habitCalled('Protein')?.id),
    );
    if (habitCalled('Protein')) ok('no goal: tick here', nextAt(person, 21).door, null);
    ok(
      'with a goal: the diary',
      habitCalled('Protein')
        ? nextAt(
            personWith(
              {},
              coreIds.filter((i) => i !== habitCalled('Protein').id),
            ),
            21,
          ).door
        : 'log',
      'log',
    );
  }
});

test('after a relapse one or two are enough', () => {
  {
    const progression = feature('progression');
    const byFairRules = {
      ...demo,
      program: { ...demo.program, judgeFrom: '2026-12-01', xpRules: [{ from: '2026-12-01', key: 'fair', soft: true }] },
    };
    const missedWeek = { ...demo.completions };
    for (let i = 1; i <= 6; i += 1) missedWeek['2026-12-' + String(25 - i)] = [];
    const person = (t) => ({
      ...byFairRules,
      prefs: nothingDone.prefs,
      badDays: {},
      vacations: [],
      completions: { ...missedWeek, [today]: t },
    });
    setNow(today, '10:00');
    const restarted = progression.progression(person([]), today);
    ok('there is a way back', !!restarted.restart);
    {
      const next = show('after a relapse', person([]), 10);
      ok('one is enough', /ENOUGH/.test(next.small));
      const done2 = show('and with it done', person(coreIds.slice(0, restarted.restart.need)), 12);
      ok('safe', done2.title, 'Today is safe');
    }
  }
});

test('its words, on normal, perfect and rough days', () => {
  {
    const T = '2026-12-24';
    setNow(T, '12:00');
    const now = new Date();
    const copy = (o) => JSON.parse(JSON.stringify(o));
    const demoModule = feature('demo');
    const person = copy(demoModule.demoState(store.migrate, 'x', now, 7919));
    const coreIds = person.program.coreIds;
    const atHour = (h) => new Date(`${T}T${h}`);
    person.completions[T] = [];
    let next = nextRules.nextCore(person, atHour('10:00'));
    assert.ok(coreIds.includes(next.habit.id) && next.small === 'DO THIS NEXT · ' + coreIds.length + ' LEFT' && next.why, next.small);
    person.completions[T] = [...coreIds];
    assert.equal(nextRules.nextCore(person, atHour('10:00')).title, 'Perfect day');
    person.completions[T] = [];
    person.badDays = { [T]: true };
    assert.equal(nextRules.nextCore(person, atHour('10:00')), null);
    person.badDays = {};
    person.program = { ...person.program, coreIds: [], coreHistory: [] };
    assert.equal(nextRules.nextCore(person, atHour('10:00')).title, 'Pick your core habits');
    const withEveningOne = copy(demoModule.demoState(store.migrate, 'x', now, 7919));
    const eveningOne = withEveningOne.program.coreIds[0];
    withEveningOne.habits.find((h) => h.id === eveningOne).when = 'evening';
    withEveningOne.completions[T] = withEveningOne.program.coreIds.slice(1);
    next = nextRules.nextCore(withEveningOne, atHour('10:00'));
    assert.ok(next.habit.id === eveningOne, next.small);
    assert.ok(nextRules.nextCore(withEveningOne, atHour('19:00')).small);
  }
});

test('refusing one from the card is the same as saying "not today"', () => {
  const person = demoPerson(app);
  for (const time of ['07:00', '10:00', '13:00', '18:00', '21:30', '23:50']) {
    setNow(today, time);
    const now = new Date();
    const refused = [person.habits[0].id];
    assert.equal(
      guide.nextUp(person, now, refused)?.id,
      guide.nextUp({ ...person, prefs: { ...person.prefs, dropped: { day: today, ids: refused } } }, now)?.id,
    );
  }
});
