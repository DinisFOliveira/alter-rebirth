/** Protects the peace: someone who does everything right for six weeks, on any program, hears no complaint from any part of the app. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;

const training = feature('training');
const balance = feature('balance');
const insights = feature('insights');
const guide = feature('guide');
const missed = feature('missed');
const foodStats = feature('foodStats');
const weekStats = feature('weekStats');
const nutrition = feature('nutrition');
const habitWeek = feature('habitWeek');
const programs = feature('programs');
const program = feature('program');

const START = '2026-11-02';
const DAYS = 42;
const SPLIT = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
const complaints = new Map();
const heard = (k, w) => complaints.set(k, [...(complaints.get(k) || []), w]);
test('nothing to complain about', () => {
  for (const followed of programs.PROGRAMS) {
    setNow(START, '09:00');
    const mine = training.fromLibrary(followed.key, 'x');
    const demo = feature('demo').demoState((x) => ({ plan: feature('plan').DEFAULT_PLAN, ...x }), 1, new Date(2026, 11, 14, 21), 7);
    const gym = demo.habits.find(habitWeek.isGym);
    let person = {
      ...demo,
      habits: demo.habits.map((h) => (h === gym ? { ...h, times: followed.perWeek > 1 ? followed.perWeek : 1, before: undefined } : h)),
      completions: {},
      parts: {},
      journal: {},
      sleep: {},
      badDays: {},
      vacations: [],
      excuses: {},
      whys: {},
      training: { ...demo.training, sessions: {}, programs: [mine], programId: 'x' },
      money: { ...demo.money, log: [], subs: [], noSpend: {} },
      body: { ...demo.body, food: {}, weights: {} },
      nutrition: { ...demo.nutrition, diary: {} },
      program: { ...demo.program, startDay: START, judgeFrom: START },
      quits: [],
    };
    let turn = 0;
    const kg = (i) => Math.round((60 + i * 0.5) * 2) / 2;
    for (let i = 0; i < DAYS; i++) {
      const day = dates.dayKey(dates.addDays(dates.parseDay(START), i));
      const weekday = i % 7;
      const train = SPLIT[followed.perWeek].includes(weekday);
      setNow(day, '22:30');
      person = {
        ...person,
        completions: { ...person.completions },
        sleep: { ...person.sleep },
        journal: { ...person.journal },
        body: { ...person.body, food: { ...person.body.food }, weights: { ...person.body.weights } },
        training: { ...person.training, sessions: { ...person.training.sessions } },
        money: { ...person.money, log: [...person.money.log] },
      };
      person.completions[day] = person.habits
        .filter((h) =>
          !habitWeek.isGym(h) ? h.per !== 'week' || (habitWeek.weekOf(person, h, day).count < habitWeek.timesOf(h) && weekday >= 2) : train,
        )
        .map((h) => h.id);
      if (train) {
        const d = mine.days[turn++ % mine.days.length];
        const asSeen = training.makeSession(mine, d.id);
        asSeen.exercises.forEach((e, j) => {
          e.sets = Array.from({ length: d.exercises[j].sets }, () => ({ kg: kg(i), reps: 8, done: true }));
        });
        asSeen.finished = true;
        asSeen.startedAt = Date.now() - 5e6;
        asSeen.finishedAt = Date.now() - 1e6;
        person.training.sessions[day] = asSeen;
      }
      const t = nutrition.foodTargets(person, day);
      person.body.food[day] = {
        kcal: Math.round(nutrition.kcalGoal(person, day)),
        protein: Math.round(t.protein) + 3,
        carbs: t.carbs,
        fat: t.fat,
      };
      person.body.weights[day] = 70 + i * 0.03;
      person.sleep[day] = { bed: '23:00', wake: '07:15' };
      person.journal[day] = { mood: 4, saved: true, wins: 'x' };
      person.money.log.push({ id: 'l' + i, day, amount: 4, cat: 'food' });
      if (i < 14) continue;
      for (const hour of ['08:00', '13:00', '22:30']) {
        setNow(day, hour);
        // before the evening today isn't written yet
        const asSeen =
          hour === '22:30'
            ? person
            : {
                ...person,
                completions: { ...person.completions, [day]: [] },
                body: { ...person.body, food: { ...person.body.food, [day]: undefined } },
                training: {
                  ...person.training,
                  sessions: Object.fromEntries(Object.entries(person.training.sessions).filter(([d]) => d !== day)),
                },
                journal: { ...person.journal, [day]: undefined },
              };
        for (const x of insights.trendAlerts(asSeen, day)) heard(followed.key + ' alert ' + x.key + ' ' + x.text, day + ' ' + hour);
        const gap = missed.missedWorkout(asSeen, day);
        if (gap) heard(followed.key + ' missed ' + JSON.stringify(gap).slice(0, 90), day + ' ' + hour + ' wd' + weekday);
        const areas = balance.balance(asSeen, day);
        for (const x of areas?.areas || [])
          if (x.level !== 'good')
            heard(followed.key + ' balance ' + x.key + ' ' + x.level + ' ' + x.note, day + ' ' + hour + ' wd' + weekday);
        const tidy = guide.tidy(asSeen, day);
        if (tidy) heard(followed.key + ' tidy ' + tidy.kind + ' ' + (tidy.habit?.name || tidy.name || ''), day + ' ' + hour);
        const tip = foodStats.weekTip(asSeen, day);
        if (tip && !/^Right on/.test(tip)) heard(followed.key + ' food tip ' + JSON.stringify(tip).slice(0, 120), day + ' ' + hour);
        const status = program.programStatus(asSeen, day);
        if (status.strikes || status.missedYesterday) heard(followed.key + ' strikes', day + ' ' + hour);
      }
      if (weekday === 6) {
        const focus = (weekStats.weekStory(person, day)?.pages || weekStats.weekStory(person, day) || []).find?.(
          (x) => x.key === 'end',
        )?.focus;
        if (focus && focus.title !== 'The same again') heard(followed.key + ' week focus ' + focus.title + ' | ' + focus.why, day);
      }
    }
  }
  assert.deepEqual(
    [...complaints].map(([k, w]) => `${k} ×${w.length} ${w.slice(0, 2)}`),
    [],
  );
});
