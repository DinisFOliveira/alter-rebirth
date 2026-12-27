/** Protects what reminders say: the workout by its name when it is sure, eating more only when it helps, and plans made for quitting something. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { asOf, demoPerson, people } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const { shiftDay } = dates;
const remindersConfig = feature('remindersConfig');
const training = feature('training');
const quitRules = feature('quitRules');
const selfTicks = feature('selfTicks');
const today = '2026-12-25';

test('the gym reminder has the name of the workout, and the right one', () => {
  const said = new Set();
  for (const who of ['demo', 'fresh']) {
    let sent = 0;
    let named = 0;
    let right = 0;
    let wrong = 0;
    let ahead = 0;
    let aheadNamed = 0;
    let aheadRight = 0;
    for (const seed of [1, 2, 3]) {
      const person = people(app, { seed })[who];
      for (let i = who === 'fresh' ? 29 : 60; i >= 1; i--) {
        const day = shiftDay(today, -i);
        setNow(day, '09:00');
        const morning = { ...asOf(person, day, '09:00'), reminders: { on: true }, prefs: { ...person.prefs, guide: null } };
        const workout = person.training.sessions[day];
        const reminder = remindersConfig.daysReminders(morning, day, day).find((x) => x.key === 'train');
        if (reminder) {
          sent++;
          if (reminder.title.includes('today')) {
            named++;
            said.add(`${reminder.title} | ${reminder.body}`);
            const name = reminder.title.replace(/^🏋️ | today$/gu, '');
            const done = training.activeProgram(person.training).days.find((x) => x.id === workout?.day)?.name;
            if (workout && done === name) right++;
            else if (workout) wrong++;
          }
        }
        // The same text written the day before, for someone who doesn't open the app that day
        const tomorrow = shiftDay(day, 1);
        if (tomorrow > today) continue;
        const eveningBefore = remindersConfig
          .daysReminders({ ...asOf(person, day, '21:30'), reminders: { on: true }, prefs: { ...person.prefs, guide: null } }, tomorrow, day)
          .find((x) => x.key === 'train');
        if (eveningBefore) {
          ahead++;
          if (eveningBefore.title.includes('today')) {
            aheadNamed++;
            const tomorrowsWorkout = person.training.sessions[tomorrow];
            if (
              tomorrowsWorkout &&
              training.activeProgram(person.training).days.find((x) => x.id === tomorrowsWorkout.day)?.name ===
                eveningBefore.title.replace(/^🏋️ | today$/gu, '')
            )
              aheadRight++;
            else if (tomorrowsWorkout) wrong++;
          }
        }
      }
    }
    assert.ok(
      sent > 10 && named > sent / 2 && right > 0 && ahead > 10 && aheadNamed > 0 && aheadRight > 0,
      `${who}: ${[sent, named, right, ahead, aheadNamed, aheadRight]}`,
    );
    assert.ok(wrong <= right / 10, `${who}: the wrong name ${wrong} times, the right one ${right}`);
  }
  assert.ok(
    [...said].every((x) => x.length < 110),
    'short enough for the lock screen',
  );
});

test('someone who never trained, and with the coach', () => {
  {
    const person = demoPerson(app, today, 1);
    person.training.sessions = {};
    person.training.baseline = {};
    setNow(today, '09:00');
    const reminder = remindersConfig
      .daysReminders({ ...person, reminders: { on: true }, prefs: { ...person.prefs, guide: null } }, today, today)
      .find((x) => x.key === 'train');
    assert.ok(
      reminder.title.includes('today') && !reminder.body.includes('Last time'),
      `never trained: "${reminder.title} | ${reminder.body}"`,
    );
    const morning = remindersConfig
      .daysReminders({ ...person, reminders: { on: true }, prefs: { ...person.prefs, guide: 'coach' } }, today, today)
      .find((x) => x.key === 'train');
    assert.ok(morning.title === person.alterName, 'with the coach: its name on top, the workout in the text');
  }
});

test('"eat more" only once dinner is in, and only when gaining', () => {
  {
    const person = demoPerson(app, today, 1);
    setNow(today, '21:00');
    const meal = (at, kcal) => ({ id: 'e' + at, meal: 'dinner', at, name: 'x', servings: 1, kcal, protein: 30 });
    const eating = (x, list, days = {}) => ({
      ...person,
      ...days,
      reminders: { on: true },
      prefs: { ...person.prefs, guide: null },
      body: { ...person.body, food: { ...person.body.food, [today]: { kcal: list.reduce((n, y) => n + y.kcal, 0), protein: 60 } } },
      nutrition: { ...person.nutrition, goal: { ...person.nutrition.goal, ...x }, diary: { ...person.nutrition.diary, [today]: list } },
    });
    const asksToEat = (st) => remindersConfig.daysReminders(st, today, today).find((x) => x.key === 'eat');
    const lunch = meal('13:10', 700);
    const dinner = meal('20:40', 600);
    assert.ok(!asksToEat(eating({}, [lunch])), 'gaining, only lunch logged: quiet (it came every single day before)');
    const morning = asksToEat(eating({}, [lunch, dinner]));
    assert.ok(
      morning?.at === '21:30' && /kcal still to eat/.test(morning.body),
      `dinner in, far behind: "${morning?.at} ${morning?.body}"`,
    );
    assert.ok(!asksToEat(eating({}, [lunch, meal('20:40', 1700)])), 'dinner in, close enough: quiet');
    assert.ok(!asksToEat(eating({ aim: 'lose', weekly: -0.5 }, [lunch, dinner])), 'losing weight: never');
    assert.ok(!asksToEat(eating({ aim: 'maintain', weekly: 0 }, [lunch, dinner])), 'holding: never');
    const p = { ...eating({}, [lunch, dinner]) };
    p.nutrition = { ...p.nutrition, goal: { mode: 'plan' } };
    assert.ok(!asksToEat(p) || /kcal/.test(asksToEat(p).body));
  }
});

test('the plan for a craving: tomorrow, once you are up', () => {
  setNow(today, '20:15');
  const person = demoPerson(app);
  const quitting = (plan) => ({
    ...person,
    reminders: { ...person.reminders, on: true },
    quits: [{ id: 'q', name: 'Snacks', startedAt: Date.now() - 3600e3, ...(plan ? { plan } : {}) }],
  });
  // a plan made after its hour still plans tomorrow's reminder
  assert.notEqual(
    remindersConfig.reminderKey(quitting(), today),
    remindersConfig.reminderKey(quitting({ pull: 'meals', instead: 'Walk' }), today),
  );
  assert.notEqual(
    remindersConfig.reminderKey(quitting({ pull: 'meals', instead: 'Walk' }), today),
    remindersConfig.reminderKey(quitting({ pull: 'meals', instead: 'Read' }), today),
  );
  // "In the morning" waits until you are up
  const morningPlan = (wake) =>
    quitRules.roughReminder(
      {
        ...quitting({ pull: 'morning', instead: 'Walk' }),
        reminders: { ...person.reminders, schedule: wake ? { bed: '23:00', wake } : null },
      },
      '2026-12-26',
    )?.at;
  assert.ok(morningPlan('07:30') && morningPlan(null));
  assert.equal(morningPlan('09:00'), '09:00');
  assert.ok(morningPlan('05:30') >= '05:30');
});

test('what counts as breakfast', () => {
  const eaten = (t, kcal = 400) => ({ at: t, kcal, servings: 1 });
  assert.equal(selfTicks.hadBreakfast([eaten('00:30')]), false);
  assert.equal(selfTicks.hadBreakfast([eaten('05:10')]), true);
  assert.equal(selfTicks.hadBreakfast([eaten('08:00', 100), eaten('02:00', 400)]), false);
  assert.equal(selfTicks.hadBreakfast([eaten('12:30')]), false);
});
