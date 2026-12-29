/**
 * Made-up data for trying the app out in development (Expo Go and localhost): four and a half months of someone
 * who sticks to about three quarters of it, or to nearly all (GREAT). Nobody real is behind these numbers. It never goes into a build, see
 * saved.js. Everything agrees with everything else: a ticked Gym has its workout, a hit Protein has its food.
 *
 * A new feature that needs data to be seen adds it here, and DEMO_VERSION goes up so everyone gets it.
 */
import { stageIndexFor } from './alter';
import { myScores, withMembers } from './board';
import { fromMin, toMin } from './clock';
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { EXERCISES } from './exercises';
import { ALL_HABITS, DEFAULT_CORE, PLAN_HABITS, PRESETS_VERSION, SKINCARE, SLEEP_HABIT, STEPS_HABIT, WATER_HABIT } from './habitPresets';
import { milestoneAt } from './habitStats';
import { challengeToCheer } from './insights';
import { SOCIAL_LADDER } from './life';
import { entryTotals, foodTargets } from './nutrition';
import { NEW_RULES, levelInfo, progression } from './progression';
import { SLEEP_GOAL_MIN, sleepMinutes } from './sleep';
import { placesOf, pointsFor, pointsIn, worth } from './strongest';
import { exerciseInfo, fromLibrary, makeSession, weekStart } from './training';
import { STEPS, walletTotal } from './wallet';

export const DEMO_VERSION = 41;

const DAYS = 135;
const GOOD = 0.75; // of the days; on the others some things still get done, which makes it about 75% in all
export const GREAT = 0.97; // the other person you can ask for: every level reached, so every alter is there to see
const DAY_MS = 24 * 60 * 60 * 1000;

/** A group for the leaderboard: three friends who do most of the same lifts, one stronger and two getting there. */
function demoBoard(training, today, name) {
  const mine = myScores(training, today);
  const at = parseDay(today).getTime();
  /** How someone got from one number to another, in `n` steps: some weeks nothing, some weeks a jump. */
  const climb = (seed, from, to, n) => {
    const { chance, between } = dice(seed);
    const steps = Array.from({ length: n - 1 }, () => (chance(0.4) ? 0 : between(0.3, 1)));
    const all = steps.reduce((a, b) => a + b, 0) || 1;
    return [0, ...steps].map((_, i, list) => from + ((to - from) * list.slice(0, i + 1).reduce((a, b) => a + b, 0)) / all);
  };
  const best = Object.fromEntries(Object.entries(mine.lifts).map(([lift, set]) => [lift, worth(lift, set)]));
  // `on`: the sets of each day of the week, from Monday. `lead`: always this many ahead of you instead, so that your next workout
  // passes them. `does`: their exercises, and how strong next to you.
  const friend = (id, who, { seed, on, lead, does, gain, weeks, records }) => {
    const by = mine.week.by.map((_, i) => on.slice(0, i + 1).reduce((a, b) => a + b, 0));
    const total = mine.week.sets + (lead || 0);
    if (lead) by.forEach((n, i) => (by[i] = i === by.length - 1 ? total : Math.min(n, total)));
    const days = on.slice(0, by.length).filter(Boolean).length;
    const lifts = Object.fromEntries(
      Object.entries(does).map(([lift, part], i) => {
        const { step, equip } = EXERCISES[lift];
        if (equip === 'bodyweight') return [lift, [0, Math.round(10 * part)]];
        const reps = 8 + ((i * 3) % 4);
        // As many kilos as give that part of your points.
        const points = (pointsIn(best, placesOf(lift)[0])?.points || 70) * part;
        const max = points / pointsFor(lift, 1);
        return [lift, [Math.max(step, Math.round(max / (1 + reps / 30) / step) * step), reps]];
      })
    );
    const past = Object.fromEntries(Object.entries(lifts).map(([lift, set], i) => [lift, climb(seed + i, worth(lift, set) * (1 - gain), worth(lift, set), 12).map((v) => Math.round(v * 10) / 10)]));
    const week = { from: mine.week.from, days, sets: by[by.length - 1], kg: days * Math.round(5200 * Object.values(does)[0]), by };
    const date = Number(today.slice(8));
    const monthBy = climb(seed + 50, 0, (records * date) / 25, date).map(Math.round);
    const last = Object.entries(lifts)
      .slice(0, Math.min(2, monthBy[monthBy.length - 1]))
      .map(([lift, [kg, reps]], i) => [lift, shiftDay(today, -1 - i * 3 - (seed % 2)), kg, reps, kg ? kg - EXERCISES[lift].step : 0, kg ? reps : reps - 1])
      .filter((x) => x[1].slice(0, 7) === today.slice(0, 7));
    return { id, name: who, at, scores: { lifts, past, week, weeks, records: { month: today.slice(0, 7), by: monthBy, last } } };
  };
  const members = [
    { id: 'demo-me', name, at, scores: mine },
    friend('demo-b1', 'Rui', {
      seed: 11, on: [16, 0, 18, 0, 17, 0, 0], lead: 7, gain: 0.05, records: 17, weeks: [48, 50, 0, 51, 49, 52, 50, 51],
      does: { 'Bench press': 1.05, 'Incline bench press': 0.92, 'Overhead press': 0.94, 'T-bar row': 0.9, 'Lat pulldown': 0.9, 'Barbell shrug': 1.08, 'EZ-bar curl': 0.94, 'Skull crusher': 0.9, 'Machine lateral raise': 0.86, Squat: 0.88, 'Leg press': 0.9, 'Leg curl': 0.86, 'Rope hammer curl': 1.06, 'Machine crunch': 0.9 },
    }),
    friend('demo-b2', 'Marta', {
      seed: 23, on: [18, 17, 0, 16, 0, 18, 0], gain: 0.24, records: 44, weeks: [30, 44, 47, 52, 55, 34, 68, 69],
      does: { 'Hip thrust': 1.08, 'Bulgarian split squat': 0.94, 'Romanian deadlift': 0.98, 'Dumbbell shoulder press': 0.7, 'Lateral raise': 1.04, 'Lat pulldown': 0.74, 'Machine chest press': 0.6, 'Triceps pushdown': 0.72, 'Machine curl': 0.68, 'Seated calf raise': 1.05, 'Cable woodchop': 1.05, 'Cable crunch': 0.9 },
    }),
    friend('demo-b3', 'Tiago', {
      seed: 37, on: [0, 17, 0, 0, 15, 0, 14], gain: 0.14, records: 31, weeks: [58, 45, 60, 30, 46, 31, 47, 32],
      does: { 'Incline dumbbell press': 0.97, 'Dumbbell bench press': 0.9, 'Pull-up': 1.1, 'Barbell row': 1.05, 'Arnold press': 0.88, 'Hammer curl': 0.9, 'Close-grip bench press': 1.04, 'Front squat': 0.85, Deadlift: 0.88, 'Rear delt fly': 1.05, 'Hanging leg raise': 1 },
    }),
  ];
  return { ...withMembers({ code: 'DEM2AB34', id: 'demo-me', name }, members, '', today, at), sample: true };
}

/** Random numbers that come out the same for the same seed (mulberry32). */
function dice(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (p) => next() < p,
    between: (low, high) => low + next() * (high - low),
    whole: (low, high) => Math.floor(low + next() * (high - low + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    /** Around `mid`, rarely further than `spread`. */
    around: (mid, spread) => mid + ((next() + next() + next()) / 1.5 - 1) * spread,
  };
}

const r2 = (n) => Math.round(n * 100) / 100;

// ---------- Food: [name, serving, kcal, protein, carbs, fat] ----------

const BREAKFASTS = [
  [['Oats with milk', '1 bowl', 390, 17, 58, 10], ['Banana', '1', 105, 1, 27, 0]],
  [['Eggs on toast', '2 eggs', 340, 19, 28, 16], ['Orange juice', '1 glass', 110, 2, 26, 0]],
  [['Greek yogurt with granola', '1 bowl', 360, 22, 42, 11]],
  [['Ham and cheese toast', '1', 380, 21, 36, 16], ['Coffee with milk', '1', 60, 3, 5, 3]],
];
const LUNCHES = [
  [['Chicken and rice', '1 plate', 690, 48, 78, 18]],
  [['Tuna pasta', '1 plate', 710, 41, 88, 19]],
  [['Grilled turkey with potatoes', '1 plate', 640, 46, 60, 21]],
  [['Beef and beans', '1 plate', 720, 47, 62, 28]],
  [['Vegetable soup', '1 bowl', 140, 4, 22, 4], ['Chicken wrap', '1', 520, 33, 48, 21]],
];
const SNACKS = [
  [['Skyr', '200 g', 125, 21, 8, 0], ['Apple', '1', 80, 0, 21, 0]],
  [['Peanut butter toast', '1', 260, 10, 24, 14]],
  [['Mixed nuts', '30 g', 185, 6, 6, 16], ['Banana', '1', 105, 1, 27, 0]],
  [['Cottage cheese on crackers', '1 plate', 230, 20, 22, 6]],
];
const DINNERS = [
  [['Salmon and potatoes', '1 plate', 680, 42, 52, 32]],
  [['Omelette with salad', '3 eggs', 520, 32, 14, 36], ['Bread', '1 roll', 140, 5, 28, 1]],
  [['Pork loin with rice', '1 plate', 700, 45, 70, 25]],
  [['Cod with chickpeas', '1 plate', 610, 44, 48, 25]],
  [['Spaghetti bolognese', '1 plate', 740, 38, 86, 25]],
];
const TREATS = [
  [['Pizza', '4 slices', 1080, 44, 124, 42]],
  [['Burger and fries', '1 menu', 1120, 41, 108, 56]],
  [['Sushi', '16 pieces', 780, 34, 116, 18]],
];
const SHAKE = ['Whey shake', '1 scoop', 125, 25, 3, 2];

// ---------- Money: [place, category, from, to] ----------

const SPENDS = [
  ['Supermarket', 'food', 14, 46], ['Supermarket', 'food', 6, 22], ['Bakery', 'food', 1.5, 5], ['Lunch out', 'food', 8, 14],
  ['Coffee', 'out', 1, 3.5], ['Dinner with friends', 'out', 14, 28], ['Drinks', 'out', 6, 18], ['Bus', 'transport', 2, 6],
  ['Fuel', 'transport', 20, 40], ['Pharmacy', 'care', 5, 18], ['Haircut', 'care', 12, 15], ['Creatine and whey', 'gym', 18, 36],
  ['T-shirt', 'clothes', 12, 30], ['Cinema', 'fun', 7, 11], ['Game on sale', 'fun', 8, 25], ['Book', 'fun', 9, 18],
];

// Where each exercise starts (kg) and how much it grows in four and a half months.
const LIFTS = {
  'Bench press': [55, 0.24], 'Barbell row': [50, 0.24], 'Overhead press': [32.5, 0.2], 'Lat pulldown': [45, 0.24], 'Lateral raise': [7, 0.35],
  'Biceps curl': [10, 0.3], 'Triceps pushdown': [20, 0.3], 'Hammer curl': [10, 0.3], 'Overhead triceps extension': [15, 0.3], 'Chest fly': [12.5, 0.3], Squat: [65, 0.36], 'Romanian deadlift': [60, 0.36], 'Leg press': [110, 0.4], 'Leg curl': [32.5, 0.3],
  'Calf raise': [50, 0.35], 'Cable crunch': [30, 0.35], 'Incline dumbbell press': [18, 0.3], 'Seated cable row': [45, 0.24],
  'Dumbbell shoulder press': [14, 0.3], 'Hip thrust': [70, 0.45], 'Bulgarian split squat': [12, 0.4], 'Leg extension': [37.5, 0.3],
};

const LIFT_NOTES = { 'Leg press': 'Seat on 4, feet high', 'Lat pulldown': 'Thumbs over the bar' };

/** The habits: how often each gets done on a good and on a bad day, and at what time. The plan's own come from the logs. */
const HABITS = {
  [PLAN_HABITS.weighIn]: { good: 1, bad: 0.4, at: '07:35' },
  [PLAN_HABITS.logFood]: { at: '08:20' },
  [PLAN_HABITS.protein]: { at: '20:50' },
  Creatine: { good: 1, bad: 0.5, at: '08:05' },
  [PLAN_HABITS.gym]: { at: '19:40' },
  [SLEEP_HABIT]: { at: '07:40' },
  [WATER_HABIT]: { good: 0.86, bad: 0.4, at: '19:10' },
  [STEPS_HABIT]: { good: 0.8, bad: 0.45, at: '20:15' },
  Read: { good: 0.84, bad: 0.35, at: '22:20' },
  Meditate: { good: 0.78, bad: 0.25, at: '07:50' },
  [SKINCARE]: { good: 0.88, bad: 0.45, at: '22:45' },
};
/** Counted by the week: how many times, and the days (0: Sunday) with their chances. */
const COUNTED = { Cardio: { times: 2, at: '18:30', days: { 3: 0.86, 6: 0.72, 0: 0.2 } } };
/** What they ask for, apart from how often (see habitGoals.js). */
const GOALS = { [WATER_HABIT]: { kind: 'water', goal: 3000 }, [SLEEP_HABIT]: { kind: 'sleep', goal: 420 }, [STEPS_HABIT]: { kind: 'steps', goal: 8000 } };
const TIMES = { [PLAN_HABITS.gym]: 4, Cardio: COUNTED.Cardio.times };
const WEEKLY = { 'Meal prep': 0, 'Call family': 6 }; // the day of the week each tends to happen (0: Sunday)

/** The one turned off for a week (see pauses.js). */
const OFF_HABIT = 'Meditate';

const presets = Object.fromEntries(ALL_HABITS.map((h) => [h[0], h]));
const habitOf = (name) => {
  const [, emoji, stat, options] = presets[name] || [name, '✅', 'discipline'];
  return { id: `demo-${name}`, name, emoji, stat, xp: 10, ...GOALS[name], ...(name === SKINCARE ? { parts: 'skincare' } : {}), ...(options?.per ? { per: options.per } : {}), ...(TIMES[name] ? { per: 'week', times: TIMES[name] } : {}) };
};

/** The plain saved state, as if the app had written it: `now` decides how much of today has happened. */
function makeUp(seed, now, share) {
  const { chance, between, whole, pick, around } = dice(seed);
  /** How often something gets done on a good day: with GREAT, it is missed ten times less. */
  const often = (p) => (share < GREAT ? p : 1 - (1 - p) / 10);
  const today = dayKey(now);
  const first = shiftDay(today, 1 - DAYS);
  const minute = now.getHours() * 60 + now.getMinutes();
  const msAt = (day, min) => parseDay(day).getTime() + min * 60000;
  const past = (day, min) => day < today || min <= minute;
  let ids = 0;
  const id = (kind) => `demo-${kind}${(ids += 1)}`;

  // The days: weekends are harder, one week went badly, and there was a holiday.
  const badWeek = whole(35, 60);
  const holiday = { from: shiftDay(first, whole(70, 85)) };
  holiday.to = shiftDay(holiday.from, 5);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const day = shiftDay(first, i);
    const weekday = parseDay(day).getDay();
    const p = i >= badWeek && i < badWeek + 6 ? 0.3 : weekday === 6 ? 0.66 : weekday === 0 ? 0.74 : 0.87;
    return { day, i, weekday, share: i / (DAYS - 1), luck: p - between(0, 1), away: day >= holiday.from && day <= holiday.to };
  });
  const enough = days.map((d) => d.luck).sort((a, b) => b - a)[Math.round(DAYS * share)];
  for (const d of days) d.good = d.luck > enough || d.i >= DAYS - 3;

  const habits = [...Object.keys(HABITS), ...Object.keys(COUNTED), ...Object.keys(WEEKLY)].map(habitOf);
  const coreIds = DEFAULT_CORE.map((name) => habitOf(name).id);
  const completions = {};
  const tickedAt = {};
  const parts = {};
  const tick = (day, name, min) => {
    if (!past(day, min)) return;
    const habit = habitOf(name).id;
    (completions[day] ||= []).push(habit);
    (tickedAt[day] ||= {})[habit] = fromMin(Math.round(min) % 1440);
  };
  const timeOf = (name, spread = 40) => {
    const [h, m] = HABITS[name].at.split(':').map(Number);
    return around(h * 60 + m, spread);
  };

  // ----- Body and food -----
  const startKg = r2(between(69, 74));
  const goal = {
    mode: 'custom', aim: 'gain', activity: 'light', weekly: 0.25, sex: 'male', age: 25, heightCm: 178, weightKg: Math.round(startKg * 10) / 10,
    goalKg: Math.round(startKg + 7), split: 'balanced', set: first,
  };
  const weights = {};
  const food = {};
  const diary = {};
  for (const { day, good, away, share } of days) {
    if (away) continue;
    const kg = Math.round(around(startKg + 4.4 * share, 0.6) * 10) / 10;
    const weighAt = timeOf(PLAN_HABITS.weighIn, 25);
    if ((good || chance(HABITS[PLAN_HABITS.weighIn].bad)) && past(day, weighAt)) {
      weights[day] = kg;
      tick(day, PLAN_HABITS.weighIn, weighAt);
    }
    if (!good && chance(0.5)) continue; // nothing logged

    // A copy: what is worked out from a day's weights is kept for as long as they are, and more are still to come.
    const target = foodTargets({ nutrition: { goal }, body: { weights: { ...weights }, food: {}, inbody: [] } }, day);
    const plates = [
      ['breakfast', around(495, 30), pick(BREAKFASTS)],
      ['lunch', around(790, 35), !good && chance(0.4) ? pick(TREATS) : pick(LUNCHES)],
      ['snacks', around(1035, 40), pick(SNACKS)],
      ['dinner', around(1240, 35), !good && chance(0.5) ? pick(TREATS) : pick(DINNERS)],
    ];
    if (!good) plates.splice(whole(0, 2), 1); // a meal that never got logged
    const entry = ([name, serving, kcal, protein, carbs, fat], meal, at, servings = 1) => ({ id: id('food'), meal, at: fromMin(Math.round(at)), name, serving, servings, kcal, protein, carbs, fat });
    const list = plates.flatMap(([meal, at, dish]) => dish.map((x) => entry(x, meal, at)));
    const sum = (key) => list.reduce((n, e) => n + entryTotals(e)[key], 0);
    if (good) {
      // Bigger plates until the day's calories are about there, and a shake while protein isn't.
      const grow = Math.max(1, Math.min(1.75, (target.kcal * between(0.93, 1.03) - 125) / sum('kcal')));
      for (const e of list) if (e.meal === 'lunch' || e.meal === 'dinner') e.servings = Math.round((1 + (grow - 1) * 1.5) * 4) / 4;
      while (sum('protein') < target.protein) list.push(entry(SHAKE, 'snacks', around(1180, 20)));
    }
    const eaten = list.filter((e) => past(day, Number(e.at.slice(0, 2)) * 60 + Number(e.at.slice(3)))).sort((a, b) => (a.at < b.at ? -1 : 1));
    if (!eaten.length) continue;
    diary[day] = eaten;
    const totals = eaten.map(entryTotals).reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: r2(a.protein + e.protein) }), { kcal: 0, protein: 0 });
    food[day] = totals;
    const [h, m] = eaten[0].at.split(':').map(Number);
    tick(day, PLAN_HABITS.logFood, h * 60 + m + 3);
    if (totals.protein >= target.protein) tick(day, PLAN_HABITS.protein, Math.max(timeOf(PLAN_HABITS.protein, 30), 1200));
  }
  // The body is measured about once a month.
  const inbody = [4, 36, 67, 99, 128].map((i) => ({ day: days[i].day, fatPct: Math.round(around(17.5 - (i / DAYS) * 1.4, 0.4) * 10) / 10, weight: weights[days[i].day] ?? Math.round((startKg + (4.4 * i) / DAYS) * 10) / 10 }));

  // ----- Sleep -----
  const sleep = {};
  for (const { day, good, weekday } of days) {
    if (!chance(good ? often(0.94) : 0.75)) continue;
    const free = weekday === 0 || weekday === 6;
    const up = around(free ? 530 : 440, 28);
    const slept = good ? around(462, share < GREAT ? 45 : 20) : around(395, 60);
    const wake = Math.round(up / 5) * 5;
    const night = { bed: fromMin((((Math.round((up - slept) / 5) * 5) % 1440) + 1440) % 1440), wake: fromMin(wake) };
    if (!past(day, wake + 10)) continue;
    sleep[day] = night;
    if (sleepMinutes(night) >= SLEEP_GOAL_MIN) tick(day, SLEEP_HABIT, wake + 10);
  }

  // ----- Workouts: upper / lower, four days a week. Today's is left for you. -----
  const program = fromLibrary('ul4', 'demo-program');
  const sessions = {};
  let turn = 0;
  for (const { day, good, away, weekday, share } of days) {
    const planned = [1, 2, 4, 5].includes(weekday);
    if (day === today || away || !(planned ? chance(good ? often(0.9) : 0.45) : weekday === 6 && chance(0.18))) continue;
    const plan = program.days[turn % program.days.length];
    turn += 1;
    const w = makeSession(program, plan.id);
    const from = msAt(day, around(1095, 40));
    const skipped = chance(0.15) ? 1 : 0; // short on time: the last exercise stays undone
    const exercises = w.exercises.slice(0, w.exercises.length - skipped).map((ex) => {
      const info = exerciseInfo(ex.name, { sessions: {} });
      const [low, high] = ex.reps || info.reps;
      const [kg0, growth] = LIFTS[ex.name] || [0, 0];
      const step = info.step || 2.5;
      // Grows a little slower every month, and in steps, like plates do.
      const exact = kg0 * (1 + growth * Math.pow(share, 0.8));
      const kg = kg0 ? Math.floor(exact / step) * step : 0;
      const ready = kg0 ? (exact - kg) / step : share; // close to the next plate: more reps
      const top = Math.round(low + (high - low) * ready + between(-0.6, 0.8));
      return { ...ex, ...(LIFT_NOTES[ex.name] ? { note: LIFT_NOTES[ex.name] } : {}), sets: ex.sets.map((_, n) => ({ kg, reps: Math.max(1, Math.min(high, top - (n > 1 ? whole(0, 2) : 0) - (good ? 0 : 1))), done: true })) };
    });
    const until = from + (48 + exercises.length * 2.5 + between(-5, 9)) * 60000;
    // Most of them had the watch on too: Apple's Workout app timed it, a little less than here.
    const minutes = Math.round((until - from) / 60000) - 2;
    const watch = turn % 5 ? { watch: { from: from + 60000, to: until, minutes, kcal: Math.round(minutes * (5.1 + (turn % 4) * 0.3)), bpm: 112 + ((turn * 7) % 15) } } : {};
    sessions[day] = { ...w, exercises, finished: true, startedAt: from, lastAt: until, finishedAt: until, ...watch };
    tick(day, PLAN_HABITS.gym, (until - parseDay(day).getTime()) / 60000);
  }

  // ----- The other habits -----
  for (const { day, good, away, weekday } of days) {
    for (const name of ['Creatine', WATER_HABIT, 'Read', 'Meditate', SKINCARE]) {
      const { good: up, bad: down } = HABITS[name];
      const at = timeOf(name);
      if (!chance((good ? often(up) : down) * (away ? 0.6 : 1))) continue;
      if (name === 'Creatine' && day === today) continue; // left for you: the tick that can make today perfect
      if (name === SKINCARE) {
        if (past(day, at)) parts[day] = { [habitOf(name).id]: ['am', 'pm'] };
        else if (past(day, 490)) parts[day] = { [habitOf(name).id]: ['am'] };
      }
      tick(day, name, at);
    }
    for (const name in COUNTED) {
      const { at, days: on } = COUNTED[name];
      if (chance((on[weekday] ?? 0) * (away ? 0.3 : 1) * (good ? 1 : 0.6))) tick(day, name, around(toMin(at), 40));
    }
    for (const name in WEEKLY) if (weekday === WEEKLY[name] && day !== today && chance(often(0.78))) tick(day, name, around(1020, 90));
  }
  // Water: the days with the habit ticked got to its goal, the others stopped short. Dice of its own, so the rest stays as it was.
  const water = {};
  const sips = dice(seed + 1);
  const goalMl = GOALS[WATER_HABIT].goal;
  const drinks = shiftDay(today, -25);
  for (const { day, good, away } of days) {
    const ticked = completions[day]?.includes(habitOf(WATER_HABIT).id);
    // A little more since the tip about it, see tipsSince below.
    const more = day > drinks ? 1 : 0;
    const all = goalMl + (ticked ? sips.whole(0, 1) + 2 * more : -Math.max(1, sips.whole(1, good ? 4 : 7) - more)) * 250;
    // Today it goes down glass by glass from breakfast on.
    const part = day === today && !ticked ? Math.min(1, Math.max(0, (minute - 450) / 720)) : 1;
    const ml = Math.floor((all * part) / 250) * 250;
    if (ml && (ticked || !away)) water[day] = ml;
  }
  // Steps: dice of its own too.
  const walk = dice(seed + 2);
  for (const { day, good, away } of days) {
    const { good: up, bad: down, at } = HABITS[STEPS_HABIT];
    if (walk.chance((good ? often(up) : down) * (away ? 0.8 : 1))) tick(day, STEPS_HABIT, walk.around(toMin(at), 70));
  }
  // Read is one tick away from its next milestone: ticking it today brings the party.
  const read = habitOf('Read').id;
  const readDays = days.map((d) => d.day).filter((d) => d !== today && completions[d]?.includes(read));
  const extra = readDays.length + 1 - milestoneAt(readDays.length + 1).last;
  for (const d of [...readDays.slice(0, extra), today]) {
    completions[d] = (completions[d] || []).filter((x) => x !== read);
    delete tickedAt[d]?.[read];
  }

  // One of them is off for a week and comes back by itself.
  const off = habitOf(OFF_HABIT).id;
  const pause = { from: shiftDay(today, -2), to: shiftDay(today, 4) };
  for (let d = pause.from; d <= today; d = shiftDay(d, 1)) {
    completions[d] = (completions[d] || []).filter((x) => x !== off);
    delete tickedAt[d]?.[off];
  }

  // ----- What the watch recorded besides the gym: a run on the cardio days, and today's walk -----
  const exercise = {};
  days.forEach(({ day }, i) => {
    const ran = completions[day]?.includes(habitOf('Cardio').id);
    const [name, kcal, minutes, at] = ran ? ['Running', 236 + ((i * 37) % 60), 24 + (i % 6), '18:35'] : ['Walking', 187, 43, '17:20'];
    if (ran || (day === today && past(day, 1090))) exercise[day] = [{ id: `h${msAt(day, 1040)}`, name, kcal, minutes, at, from: 'health' }];
  });

  // ----- Reviews: how a day felt goes with how it went -----
  const journal = {};
  for (const { day, good, away, weekday } of days) {
    if (day === today || !(day === shiftDay(today, -1) || chance(good ? 0.82 : 0.5))) continue;
    const slept = sleepMinutes(sleep[day]);
    const trained = !!sessions[day];
    const mood = Math.max(1, Math.min(5, Math.round(around(good ? 4.1 : 2.8, 1.1) + (trained ? 0.3 : 0) + (slept != null && slept < 380 ? -0.6 : 0))));
    const energy = Math.max(1, Math.min(5, Math.round(around(slept != null && slept < 400 ? 2.4 : 3.6, 1))));
    const working = weekday > 0 && weekday < 6 && !away;
    const time = [working ? 'work' : 'rest', trained && 'exercise', chance(0.4) && 'people', chance(0.25) && 'outdoors', chance(0.3) && 'chores', chance(0.35) && 'tv', !good && chance(0.6) && 'social'].filter(Boolean);
    const wins = [good && chance(0.6) && 'promise', trained && 'moved', good && chance(0.5) && 'ate', chance(0.3) && 'learned', chance(0.2) && 'helped', chance(0.25) && 'grateful'].filter(Boolean);
    journal[day] = {
      reviewed: true, mood, energy, time, wins,
      ...(slept != null ? { sleep: slept < 300 ? 'lt5' : slept < 360 ? '5-6' : slept < 420 ? '6-7' : slept < 480 ? '7-8' : slept < 540 ? '8-9' : '9+' } : {}),
      ...(!good && chance(0.5) ? { improve: pick(['Go to bed earlier', 'Prepare lunch the night before', 'Leave the phone in the other room', 'Start the day with the hardest thing']) } : {}),
    };
  }

  // ----- Focus -----
  const focus = {};
  const focusTime = {};
  for (const { day, good, away, weekday } of days) {
    if (away || day === today) continue;
    const blocks = weekday === 0 || weekday === 6 ? (chance(0.25) ? 1 : 0) : good ? whole(1, 4) : whole(0, 1);
    if (blocks) {
      focus[day] = blocks;
      focusTime[day] = blocks * 25;
    }
  }

  // ----- Scrolling: the last three weeks, within the limit on most good days -----
  const screen = { limit: 60, days: {}, heard: {}, ticked: {} };
  for (const { day, good } of days.slice(-21)) {
    const share = day === today ? Math.min(1, minute / 1380) : 1;
    const min = (good ? between(28, 58) : between(62, 125)) * share;
    screen.days[day] = { TikTok: Math.round(min * 0.6), Instagram: Math.round(min * 0.4) };
  }
  screen.heard = { TikTok: now.getTime() - 48 * 60000, Instagram: now.getTime() - 3.2 * 60 * 60000 };

  // ----- Money -----
  const log = [];
  const noSpend = {};
  for (const { day, weekday } of days) {
    const times = chance(0.24) ? 0 : weekday === 6 ? whole(1, 3) : whole(1, 2);
    if (!times && day !== today) noSpend[day] = true;
    for (let n = 0; n < times; n += 1) {
      const [note, cat, low, high] = pick(SPENDS);
      if (past(day, between(540, 1260))) log.push({ id: id('spend'), day, amount: high < 8 ? Math.round(between(low, high) * 20) / 20 : r2(Math.round(between(low, high)) - (chance(0.5) ? 0.01 : 0)), cat, note });
    }
  }
  const at = msAt(today, 0) - 9 * 60 * 60000;
  const accounts = [
    { id: 'demo-bank', name: 'Bank', kind: 'bank', value: r2(between(1500, 2100)), at },
    { id: 'demo-card', name: 'Revolut', kind: 'card', app: 'revolut', value: r2(between(60, 240)), at },
    { id: 'demo-savings', name: 'Savings', kind: 'savings', value: whole(48, 60) * 50, at },
    { id: 'demo-fund', name: 'World index fund', kind: 'broker', value: r2(between(1300, 1800)), at },
    {
      id: 'demo-kraken',
      name: 'Kraken',
      kind: 'kraken',
      sample: true, // no key behind it, so it doesn't try to update
      value: 268.4,
      at,
      positions: [
        { coin: 'btc', symbol: 'BTC', name: 'Bitcoin', amount: 0.0035, value: 158.1 },
        { coin: 'sol', symbol: 'SOL', name: 'Solana', amount: 1.52, value: 84.9 },
        { coin: 'EUR', symbol: 'EUR', name: 'Euros', amount: 25.4, value: 25.4 },
      ],
    },
  ];
  const total = walletTotal({ accounts });
  const worth = {};
  // Three years of saving before that, a little every week, with the summers it went out again.
  const saved = 160;
  const old = daysBetween(days[0].day, today);
  for (let w = 1; w <= saved; w += 1) {
    const grown = 0.62 * (1 - w / (saved + 12));
    worth[shiftDay(today, -old - w * 7)] = r2(total * Math.max(0.04, grown + 0.035 * Math.sin(w / 4)) + around(0, 30));
  }
  // Some of it is invested, so it moves nearly every day.
  let drift = 0;
  for (const { day, i, share } of days) {
    drift = drift * 0.86 + around(0, total * 0.012);
    if (i % 7 !== 3) worth[day] = r2(total * (0.62 + 0.374 * share) + drift * (1 - 0.8 * share));
  }
  worth[today] = total;
  // Each account's own part of it: what is invested moves, a bank account goes down and up again every month, and savings only
  // now and then. Every day they add up to the total.
  const newest = Object.keys(worth).sort().reverse();
  const swing = { t212: 0.05, kraken: 0.05, broker: 0.05 };
  for (const a of accounts) a.past = {};
  for (const [i, day] of newest.entries()) {
    const put = worth[newest[Math.min(newest.length - 1, Math.ceil(i / 9) * 9)]] / total;
    const parts = accounts.map((a, n) => (a.kind === 'savings' ? put * a.value : (worth[day] / total) * a.value * (1 - (swing[a.kind] ?? 0.16) * Math.sin(i / (4 + n)))));
    const sum = (kept) => parts.reduce((n, part, k) => ((accounts[k].kind === 'savings') === kept ? n + part : n), 0);
    const fit = Math.max(0, worth[day] - sum(true)) / sum(false);
    for (const [k, a] of accounts.entries()) a.past[day] = i === 0 ? a.value : r2(a.kind === 'savings' ? parts[k] : parts[k] * fit);
  }
  // And a few times today.
  const ticks = [];
  for (let ms = at + 7.5 * 60 * 60000; ms < now.getTime() - 20 * 60000; ms += whole(35, 80) * 60000) ticks.push([ms, r2(total * (1 - 0.006 * (1 - ticks.length / 14)) + around(0, total * 0.0022))]);
  ticks.push([now.getTime() - 9 * 60000, total]);
  const goals = [
    { id: 'demo-trip', name: 'Trip to Japan', target: 1800, saved: whole(60, 95) * 10, by: shiftDay(today, 200) },
    { id: 'demo-fund-goal', name: 'Emergency fund', target: 3000, saved: whole(40, 52) * 50, by: null },
  ];

  // ----- MB WAY: linked to the card. Friends pay their share back, and get theirs -----
  const heard = [];
  for (const { day } of days) {
    if (day === today || !chance(0.16)) continue;
    const [who, cat] = pick([['Ana', 'out'], ['Rui', 'out'], ['Marta', 'food'], ['Tiago', 'transport']]);
    heard.push({ id: id('mbway'), day, at: msAt(day, whole(660, 1380)), amount: r2(whole(8, 44) / 2), note: who, src: 'mbway', acc: 'demo-card', ...(chance(0.6) ? { back: true } : { cat }) });
  }
  for (const e of log) e.acc = ['food', 'out', 'transport'].includes(e.cat) ? 'demo-card' : 'demo-bank';
  log.push(...heard.filter((e) => e.cat));
  log.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  for (const e of log) delete noSpend[e.day];
  const got = heard.filter((e) => e.back);
  const ways = [{ app: 'mbway', acc: 'demo-card', heard: got.reduce((n, e) => Math.max(n, e.at), 0), tapped: heard.reduce((n, e) => (e.cat ? Math.max(n, e.at) : n), 0) }];

  const training = { sessions, programs: [program], programId: program.id, rests: { 'Romanian deadlift': 150 } };

  return {
    demo: null, // set by demoState
    presetsVersion: PRESETS_VERSION,
    habits,
    archivedHabits: [],
    completions,
    tickedAt: Object.fromEntries(Object.entries(tickedAt).filter(([d]) => d > shiftDay(today, -120))),
    parts,
    alterName: 'Nova',
    program: { startDay: first, judgeFrom: first, planCore: true, coreIds, coreHistory: [{ from: first, ids: coreIds }], xpRules: [{ from: first, key: NEW_RULES, soft: true }] },
    body: { weights, food, inbody },
    nutrition: { goal, diary, exercise, foods: [], recent: [], done: Object.fromEntries(days.filter((d) => d.day !== today && d.good && diary[d.day]).map((d) => [d.day, true])), notes: {} },
    training,
    board: demoBoard(training, today, 'Alex'),
    tips: {
      Skincare: [{ id: 'demo-tip-1', name: 'Humidifier', text: 'On in winter while I sleep. My face stopped peeling in January.', part: 'Night' }],
      Gym: [{ id: 'demo-tip-2', name: 'Bench', text: 'Feet back and shoulder blades together before I unrack it.' }],
    },
    tipsDone: {
      Skincare: ['Morning/Moisturizer', 'Morning/SPF', 'Night/Cleanser', 'Going further/Pillowcase'],
      Gym: ['The basics/A little more each time', 'The basics/Rest', 'The basics/All the way'],
      Creatine: ['The basics/3 to 5 g, every day', 'The basics/Plain monohydrate'],
      Water: ['The basics/Check the colour', 'The basics/Tied to things'],
      Sleep: ['The basics/Same hours', 'The basics/Cold, dark, quiet'],
    },
    tipsSince: {
      Skincare: { 'Morning/Moisturizer': first, 'Morning/SPF': first, 'Night/Cleanser': first, 'Going further/Pillowcase': shiftDay(today, -8) },
      Water: { 'The basics/Check the colour': first, 'The basics/Tied to things': drinks },
      Sleep: { 'The basics/Same hours': first, 'The basics/Cold, dark, quiet': shiftDay(today, -31) },
    },
    sleep,
    water,
    journal,
    focus,
    focusTime,
    screen,
    vacations: [{ ...holiday, why: 'holiday' }],
    pauses: { [off]: [pause] },
    badDays: { [days[badWeek + 2].day]: { ids: [PLAN_HABITS.weighIn, PLAN_HABITS.logFood].map((name) => habitOf(name).id) } },
    quits: [
      { id: 'demo-q1', name: 'Energy drinks', startedAt: now.getTime() - 47.3 * DAY_MS, bestMs: 47.3 * DAY_MS, cleanMs: 31 * DAY_MS, resets: 1, perDay: 2, kept: 62, plan: { pull: 'tired', instead: 'Cold sparkling water' } },
      { id: 'demo-q2', name: 'Late scrolling', startedAt: now.getTime() - 9.6 * DAY_MS, bestMs: 18 * DAY_MS, cleanMs: 26 * DAY_MS, resets: 2, plan: { pull: 'bed', instead: 'Phone in another room' } },
    ],
    money: {
      log, got, ways, noSpend, budget: 520, income: 1150, goals, accounts, worth, ticks, movedKept: 0, stepSeen: Math.max(...STEPS.filter((s) => s <= total)),
      subs: [
        { id: 'demo-s1', name: 'Gym', amount: 29.9, dayOfMonth: 1, since: first },
        { id: 'demo-s2', name: 'Music', amount: 7.99, dayOfMonth: 12, since: first },
        { id: 'demo-s3', name: 'Phone', amount: 14.99, dayOfMonth: 20, since: first },
        { id: 'demo-s4', name: 'Guitar lesson', amount: 12, weeks: 2, from: '2026-01-07', since: first },
        { id: 'demo-s5', name: 'Cloud storage', amount: 19.99, dayOfMonth: 9, month: 3, since: first },
      ],
      wishes: [
        { id: 'demo-w1', name: 'Headphones', price: 129, added: shiftDay(today, -12), done: null, doneDay: null },
        { id: 'demo-w2', name: 'Smart watch', price: 219, added: shiftDay(today, -50), done: 'skipped', doneDay: shiftDay(today, -21) },
      ],
    },
    meals: [{ id: 'demo-m1', name: 'Chicken and rice', kcal: 690, protein: 48 }, { id: 'demo-m2', name: 'Oats with milk', kcal: 390, protein: 17 }],
    social: { from: shiftDay(weekStart(today), -28), swaps: [{ day: shiftDay(weekStart(today), -20), key: 'message-2' }], log: days.filter((d) => d.weekday === 0 && d.day !== today).map((d, n) => ({ day: d.day, key: SOCIAL_LADDER[n % SOCIAL_LADDER.length].key, ok: chance(0.75) })).filter(() => chance(0.7)) },
    haircut: shiftDay(today, -whole(12, 24)),
    // Nothing made up ever sends a notification or covers the screen at night. On the way to an earlier bedtime.
    reminders: { on: false, times: {}, off: {}, nightOff: true, schedule: { bed: '23:45', wake: '07:30', goal: '23:00', since: shiftDay(today, -1), moved: true } },
    lastBackupAt: now.getTime() - 2 * DAY_MS,
    prefs: { coreOnly: false, alterStyle: 'default', guide: 'coach' },
  };
}

/** Everything already reached counts as celebrated, so the app opens without a queue of old parties. `share`: of the days that go well. */
export function demoState(migrate, stamp, now = new Date(), seed = Math.floor(Math.random() * 2 ** 32), share = GOOD) {
  const today = dayKey(now);
  const state = { ...migrate(makeUp(seed, now, share)), demo: stamp };
  const times = {};
  for (const list of Object.values(state.completions)) for (const id of list) times[id] = (times[id] || 0) + 1;
  state.habits = state.habits.map((h) => ({ ...h, cheered: milestoneAt(times[h.id] || 0).last }));
  const challengesCheered = [];
  for (let won; (won = challengeToCheer({ ...state, prefs: { ...state.prefs, challengesCheered } }, today)); ) challengesCheered.push(won.key);
  const stage = stageIndexFor(levelInfo(progression(state, today).xp).level);
  return { ...state, prefs: { ...state.prefs, challengesCheered }, seenStage: stage, bestStage: stage };
}
