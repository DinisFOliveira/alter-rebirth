/** Made-up people for the tests: one with a bit of everything, the app's own demo person, and four who live differently. */
const { setNow } = require('./harness.cjs');

/** Numbers that look random and are the same on every run. */
const random = (seed) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Forty days with something in every part of the app, small enough to check by hand. Call it with the clock on `today`. */
function fullState(app, today = '2026-12-23') {
  const { migrate, makeDefaultState } = app.store;
  const ago = (days) => app.dates.shiftDay(today, -days);
  const byDay = (list, valueOf) => Object.fromEntries(list.map((i) => [ago(i), valueOf(i)]));
  const upTo = (length, from = 0) => Array.from({ length }, (_, i) => i + from);
  const fresh = migrate({ ...makeDefaultState(), habits: [] });
  const workout = {
    finished: true,
    name: 'Upper',
    startedAt: 1,
    finishedAt: 2,
    exercises: [{ name: 'Bench press', planned: 3, sets: [{ kg: 60, reps: 8, done: true }] }],
  };
  const eggs = { id: 'x', name: 'Egg', serving: '1', kcal: 78, protein: 6, carbs: 1, fat: 5, servings: 3, at: '08:00', meal: 'breakfast' };
  return {
    ...fresh,
    habits: [
      ['a', 'Protein', '🥩'],
      ['b', 'Gym', '🏋️'],
      ['c', 'Sleep 7+ h', '😴'],
      ['d', 'Read', '📖'],
    ].map(([id, name, emoji]) => ({ id, name, emoji, stat: 'body', xp: 10 })),
    archivedHabits: [],
    completions: byDay(upTo(40), (i) => (i % 7 ? ['a', 'b', 'c'] : ['a'])),
    quits: [{ id: 'q', name: 'Smoking', startedAt: Date.now() - 2e9, costPerDay: 3, best: 1e9, resets: 1 }],
    journal: byDay([1, 2, 3], () => ({ mood: 3, wins: 'x', saved: true })),
    program: { ...fresh.program, startDay: ago(40), judgeFrom: ago(40), coreIds: ['a', 'b'], planCore: true },
    sleep: byDay([0, 1, 2, 3], () => ({ bed: '23:45', wake: '07:30' })),
    nutrition: {
      ...fresh.nutrition,
      goal: { mode: 'custom', aim: 'gain', weekly: 0.25, weightKg: 75, heightCm: 172, age: 31, activity: 1.5, sex: 'm', set: ago(20), goalKg: 80 },
      diary: { [today]: [eggs] },
    },
    body: {
      ...fresh.body,
      weights: byDay(upTo(40), (i) => 75 + i / 40),
      food: byDay(upTo(30, 1), () => ({ kcal: 2600, protein: 150 })),
      inbody: [{ day: ago(30), weight: 75, muscle: 35, fat: 12 }],
    },
    training: { sessions: byDay([1, 3, 5, 8], () => structuredClone(workout)) },
    money: {
      ...fresh.money,
      budget: 300,
      income: 900,
      log: [
        { id: '1', day: ago(1), amount: 5, cat: 'food' },
        { id: '2', day: ago(40), amount: 15, cat: 'fun', note: 'x' },
      ],
      subs: [{ id: 's', name: 'Music', amount: 8, dayOfMonth: 5, since: ago(60) }],
      goals: [{ id: 'g', name: 'Car', target: 500, saved: 50 }],
      wishes: [{ id: 'w', name: 'Shoes', price: 90, added: ago(20), done: null }],
    },
    focus: { [ago(1)]: 2 },
    social: { log: [{ day: ago(2), key: 'x', ok: true }] },
    haircut: ago(30),
    vacations: [],
    timer: null,
    lastBackupAt: null,
  };
}

/** The app's own made-up person (src/features/demo.js), about 75% consistent, on the evening of `day`: the same one on every run. Moves the clock there. */
const demoPerson = (app, day = '2026-12-25', seed = 7) =>
  app.feature('demo').demoState(app.store.migrate, `demo ${day}`, setNow(day, '22:30'), seed);

/** The state as it was on `day` at `time`: nothing later. Ticks without a time count as done in the evening (20:00). */
function asOf(state, day, time = '23:59') {
  const before = (days, includingToday) =>
    Object.fromEntries(Object.entries(days || {}).filter(([key]) => (includingToday ? key <= day : key < day)));
  const times = state.tickedAt?.[day] || {};
  const done = (state.completions[day] || []).filter((id) => (times[id] || '20:00') <= time);
  const eaten = (state.nutrition?.diary?.[day] || []).filter?.((entry) => entry.at <= time);
  const morning = time >= '08:30';
  return {
    ...state,
    completions: { ...before(state.completions, false), ...(done.length ? { [day]: done } : {}) },
    journal: { ...before(state.journal, false), ...(time >= '23:00' && state.journal[day] ? { [day]: state.journal[day] } : {}) },
    badDays: before(state.badDays, true),
    sleep: before(state.sleep, morning),
    bedTaps: before(state.bedTaps, true),
    lateNights: before(state.lateNights, true),
    focus: before(state.focus, false),
    tickedAt: before(state.tickedAt, false),
    parts: before(state.parts, false),
    body: { ...state.body, weights: before(state.body.weights, morning), food: before(state.body.food, time >= '22:00') },
    nutrition: {
      ...state.nutrition,
      diary: { ...before(state.nutrition?.diary, false), ...(eaten?.length ? { [day]: eaten } : {}) },
    },
    training: { ...state.training, sessions: before(state.training?.sessions, time >= '20:00') },
  };
}

/**
 * Four made-up people over the same dates: `demo` (the app's own), `hard` (struggling, with three heavy stretches),
 * `fresh` (started 30 days ago) and `steady` (eats the same breakfast and lunch most days).
 */
function people(app, { today = '2026-12-25', seed = 1 } = {}) {
  const { shiftDay } = app.dates;
  const demo = demoPerson(app, today, seed);
  const base = () => structuredClone(demo);
  const idOf = (state, name) => state.habits.find((habit) => habit.name === name)?.id;
  const totals = (entries) =>
    entries.reduce((sum, e) => ({ kcal: sum.kcal + e.kcal * e.servings, protein: sum.protein + e.protein * e.servings }), { kcal: 0, protein: 0 });
  /** The day's calories and protein, added up again after the diary changed. */
  const withTotals = (state) => {
    const food = {};
    for (const [day, entries] of Object.entries(state.nutrition.diary)) {
      if (!entries.length) continue;
      const { kcal, protein } = totals(entries);
      food[day] = { kcal: Math.round(kcal), protein: Math.round(protein) };
    }
    state.body.food = food;
    return state;
  };

  const hard = () => {
    const s = base();
    const next = random(seed * 77 + 5);
    const from = shiftDay(today, -134);
    const stretch = (ago, spread, days, more) => {
      const start = shiftDay(today, -ago + Math.floor(next() * spread));
      return [start, shiftDay(start, days + Math.floor(next() * more) - 1)];
    };
    const stretches = [stretch(88, 10, 3, 5), stretch(48, 8, 4, 6), stretch(14, 5, 4, 5)];
    const isLow = (day) => stretches.some(([a, b]) => day >= a && day <= b);
    const [weighIn, logFood, protein, gym] = ['Weigh in', 'Log food', 'Protein', 'Gym'].map((name) => idOf(s, name));
    const [completions, tickedAt, journal, sessions, diary, weights, sleep] = Array.from({ length: 7 }, () => ({}));
    for (let day = from; day <= today; day = shiftDay(day, 1)) {
      const low = isLow(day);
      const chance = low ? 0.3 : 0.62;
      const all = s.nutrition.diary[day] || [];
      if (next() < (low ? 0.45 : 0.75) && all.length)
        diary[day] = next() < 0.5 ? all : all.filter((e) => e.meal === 'breakfast' || (e.meal === 'lunch' && next() < 0.6));
      if (s.body.weights[day] != null && next() < chance) weights[day] = s.body.weights[day];
      const eaten = diary[day] ? totals(diary[day]).protein : 0;
      const kept = (s.completions[day] || []).filter((id) => {
        if (id === weighIn) return weights[day] != null;
        if (id === logFood) return !!diary[day]?.length;
        if (id === protein) return eaten >= 120;
        return next() < (id === gym ? chance * 0.7 : chance);
      });
      if (kept.length) {
        completions[day] = kept;
        tickedAt[day] = Object.fromEntries(kept.map((id) => [id, s.tickedAt[day]?.[id] || '21:00']));
      }
      if (s.training.sessions[day] && kept.includes(gym)) sessions[day] = s.training.sessions[day];
      const entry = s.journal[day] || (low ? { reviewed: true, energy: 2, wins: [] } : null);
      if (entry && next() < (low ? 0.85 : 0.6)) {
        const mood = low ? 1 + Math.floor(next() * 2) : next() < 0.18 ? 2 : 3 + Math.floor(next() * 2);
        journal[day] = { ...entry, mood, wins: low ? [] : entry.wins };
      }
      if (next() < 0.6) sleep[day] = { bed: next() < 0.5 ? '01:30' : '02:15', wake: '08:00' };
    }
    const state = withTotals({
      ...s,
      completions,
      tickedAt,
      journal,
      sleep,
      badDays: {},
      vacations: [],
      parts: {},
      body: { ...s.body, weights },
      training: { ...s.training, sessions },
      nutrition: { ...s.nutrition, diary },
      program: { ...s.program, startDay: from, judgeFrom: from },
    });
    return Object.assign(state, { stretches });
  };

  const fresh = () => {
    const s = base();
    const from = shiftDay(today, -30);
    const keep = (days) => Object.fromEntries(Object.entries(days || {}).filter(([day]) => day >= from));
    return {
      ...s,
      completions: keep(s.completions),
      tickedAt: keep(s.tickedAt),
      journal: keep(s.journal),
      sleep: keep(s.sleep),
      badDays: {},
      vacations: [],
      parts: keep(s.parts),
      focus: keep(s.focus),
      body: { ...s.body, weights: keep(s.body.weights), food: keep(s.body.food), inbody: [] },
      training: { ...s.training, sessions: keep(s.training.sessions) },
      nutrition: { ...s.nutrition, diary: keep(s.nutrition.diary), goal: { ...s.nutrition.goal, set: from } },
      program: {
        ...s.program,
        startDay: from,
        judgeFrom: from,
        coreHistory: [{ from, ids: s.program.coreIds }],
        xpRules: [{ from, key: 'work', soft: true }],
      },
      quits: [],
    };
  };

  const steady = () => {
    const s = base();
    const next = random(seed * 31 + 9);
    const meals = {
      breakfast: ['08:20', ['Oats with milk', '1 bowl', 390, 17], ['Banana', '1', 105, 1]],
      lunch: ['13:10', ['Chicken, rice and salad', '1 plate', 720, 52]],
    };
    const swap = (day, meal) => {
      const entries = s.nutrition.diary[day];
      if (!entries.some((e) => e.meal === meal)) return;
      const [at, ...foods] = meals[meal];
      const usual = foods.map(([name, serving, kcal, protein], i) => ({ id: `steady-${day}-${meal}-${i}`, meal, at, name, serving, servings: 1, kcal, protein, carbs: 0, fat: 0 }));
      s.nutrition.diary[day] = [...entries.filter((e) => e.meal !== meal), ...usual];
    };
    for (const day of Object.keys(s.nutrition.diary)) {
      if (next() < 0.75) swap(day, 'breakfast');
      if (next() < 0.6) swap(day, 'lunch');
    }
    return withTotals(s);
  };

  return { demo: base(), hard: hard(), fresh: fresh(), steady: steady() };
}

/**
 * 80 days of habits, sleep, moods, training, food and money on top of `state`, ending on `today`.
 * hard: the last week went badly. sched: whether the hours of sleep were set in Settings.
 */
function eightyDays(state, { today = '2026-12-20', seed = 7, hard = false, sched = true } = {}) {
  let last = seed;
  const next = () => {
    last = (last * 16807) % 2147483647;
    return last / 2147483647;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const [year, month, date] = today.split('-').map(Number);
  const ago = (days) => {
    const d = new Date(year, month - 1, date - days);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const clock = (minutes) => {
    const m = ((minutes % 1440) + 1440) % 1440;
    return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  };
  const scale = (value) => Math.max(1, Math.min(5, Math.round(value)));
  const core = ['a', 'd', 'e'];
  const person = {
    ...state,
    habits: [
      ['a', 'Protein', '🥩', 'body'],
      ['b', 'Gym', '🏋️', 'body'],
      ['c', 'Sleep 7+ h', '😴', 'body'],
      ['d', 'Read', '📖', 'mind'],
      ['e', 'Meditate', '🧘', 'spirit'],
    ].map(([id, name, emoji, stat]) => ({ id, name, emoji, stat, xp: 10 })),
    archivedHabits: [],
    completions: {},
    journal: {},
    sleep: {},
    focus: {},
    focusTime: {},
    vacations: [],
    badDays: {},
    prefs: { ...state.prefs, weekSeen: null },
    program: { ...state.program, startDay: ago(80), judgeFrom: ago(80), coreIds: core, coreHistory: [{ from: ago(80), ids: core }] },
    reminders: { ...state.reminders, schedule: sched ? { bed: '23:30', wake: '07:15' } : undefined },
  };
  const [sessions, food, weights, noSpend] = [{}, {}, {}, { ...state.money.noSpend }];
  const log = [];
  const exercise = (name, kg, sets = 4, reps = 8) => ({
    name,
    planned: sets,
    sets: Array.from({ length: sets }, () => ({
      kg: Math.round((kg + next() * 3) / 2.5) * 2.5,
      reps: reps + Math.floor(next() * 3),
      done: true,
    })),
  });

  for (let i = 80; i >= 0; i--) {
    const day = ago(i);
    const low = hard && i < 7;
    const bed = Math.round((23 * 60 + 30 + (next() - 0.35) * (low ? 200 : 110)) / 15) * 15;
    const slept = Math.round((7.4 * 60 + (next() - 0.55) * 130 - (low ? 70 : 0)) / 15) * 15;
    if (next() > 0.07) person.sleep[day] = { bed: clock(bed), wake: clock(bed + slept) };

    const done = [];
    if (next() > (low ? 0.7 : 0.12)) done.push('a');
    if (next() > (low ? 0.75 : 0.2)) done.push('d');
    if (next() > (low ? 0.85 : 0.28)) done.push('e');
    const weekday = new Date(`${day}T12:00`).getDay();
    const trained = [1, 2, 4, 6].includes(weekday) && next() > (low ? 0.8 : 0.12);
    if (trained) {
      done.push('b');
      const kg = 60 + (80 - i) / 6;
      sessions[day] = {
        finished: true,
        name: weekday % 2 ? 'Upper' : 'Lower',
        startedAt: 1,
        finishedAt: 3600000,
        exercises:
          weekday % 2
            ? [exercise('Bench press', kg), exercise('Barbell row', kg - 5), exercise('Lat pulldown', kg - 10, 3, 10)]
            : [exercise('Squat', kg + 20), exercise('Leg press', kg + 70, 4, 10), exercise('Leg curl', kg - 20, 3, 12)],
      };
    }
    if (slept >= 420) done.push('c');
    person.completions[day] = done;

    const good = (slept >= 420 ? 1 : 0) + (trained ? 0.5 : 0) + (done.length > 3 ? 0.4 : 0);
    if (next() > 0.18 && i !== 0)
      person.journal[day] = {
        reviewed: true,
        mood: scale(2.7 + good + (next() - 0.5) * 1.6 - (low ? 1 : 0)),
        energy: scale(2.6 + good + (next() - 0.5) * 2),
        time: next() > 0.4 ? ['work', ...(next() > 0.6 ? ['outdoors'] : [])] : [],
        wins: next() > 0.5 ? [['helped', 'learned', 'grateful', 'offline'][Math.floor(next() * 4)]] : [],
      };
    food[day] = { kcal: Math.round(2750 + (next() - 0.5) * 700), protein: Math.round(150 + (next() - 0.35) * 50) };
    weights[day] = Math.round((74 + (80 - i) / 45 + (next() - 0.5) * 0.6) * 10) / 10;
    if (next() > 0.35) log.push({ id: `m${i}`, day, amount: Math.round(next() * 14 * 100) / 100, cat: 'food' });
    else noSpend[day] = true;
    if (next() > 0.8) {
      person.focus[day] = 2;
      person.focusTime[day] = 70;
    }
  }
  return {
    ...person,
    training: { ...state.training, sessions, daysPerWeek: 4 },
    body: { ...state.body, food, weights },
    money: { ...state.money, noSpend, log, budget: 350 },
    nutrition: { ...state.nutrition, diary: {}, goal: { ...state.nutrition.goal, weightKg: 74 } },
  };
}

module.exports = { asOf, demoPerson, fullState, people, random, eightyDays };
