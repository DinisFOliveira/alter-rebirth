import React, { createContext, useContext, useDeferredValue, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { shareText } from './backup';
import { addDays, dayKey, parseDay } from './dates';
import { NEW_RULES, levelInfo, progression } from './progression';
import { quickPlan } from './quickPlan';
import { BREAKFAST_HABIT, DEFAULT_CORE, HABIT_PARTS, MACROS_HABIT, PLAN_HABITS, PRESETS_VERSION, SKINCARE, SLEEP_HABIT, WEEK_REVIEW_HABIT, isWeekly, nameKey, withShortNames } from './habitPresets';
import { askedOf, edited, goalOf, habitKey, kindOf, reachedOn, sleepGoal, withGoal, withGoals, withValue } from './habitGoals';
import { withFinished, withToggled, without } from './habitTimers';
import { tipsOf } from './habitTips';
import { gymFollows, timesForNew, timesOf, withTimes } from './habitWeek';
import { withTickTimes } from './tickTimes';
import { DEFAULT_PLAN, EMPTY_BODY, cycleFor, isCustomPlan, shortDate, withCutStart } from './plan';
import { forgetCopies, keepCopy, loadSaved, readUnread, save } from './saved';
import { habitLike, merged } from './sameHabit';
import { withCheered } from './strength';
import { EMPTY_TRAINING, activeProgram, closed, exerciseInfo, fromLibrary, meantExercises, newExercise, reopened, sessionsPerWeek } from './training';
import { todaysWorkout, withHurt, withNote, withoutHurt } from './workoutToday';
import { EXERCISES } from './exercises';
import { shiftTime } from './clock';
import { everyOf, movesCharges, nextCharge } from './costDays';
import { followNights, sleepMinutes, stepBedtime } from './sleep';
import { EMPTY_MONEY, autoSaved, guessCat, subCharges, withCare } from './money';
import { newRules, withGentle } from './gentle';
import { focusTimeOn, moneySaved, socialStart, withBlock } from './life';
import { blockHours, withLeft } from './focusRules';
import { withMembers } from './board';
import { dropGroup } from './boardApi';
import { cleanBefore } from './quitRules';
import { EMPTY_SCREEN } from './screenTime';
import { withChecked, withoutSource, withSource } from './cryptoData';
import { forgetKraken } from './kraken';
import { forgetT212 } from './t212';
import { addWater } from './water';
import { withWatch } from './watchWorkout';
import { counts, kindInfo, walletTotal, withWorth } from './wallet';
import { forgetAccount, withCard, withChanged, withEntries, withoutEntry } from './payFrom';
import { EMPTY_NUTRITION, QUICK_ADD, bodyKg, entryTime, entryTotals, foodTargets, kcalGoal, mealForTime } from './nutrition';
import { focusTicks, hadBreakfast, macrosHit, reviewTicks } from './selfTicks';
import { withHealthExercise, withoutExercise } from './healthExercise';
import { NIGHT_ENDS } from './review';
import { withPause, withoutPause } from './pauses';
import { withBadDay, withTimeOff, withoutTimeOff } from './wellbeing';
import { withTaps } from './widgetTicks';

export { addDays, dayKey };

const DEFAULT_HABIT_XP = 10;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const makeHabit = ([name, emoji, stat]) => ({
  id: uid(),
  name,
  emoji,
  stat: stat || 'discipline',
  added: dayKey(),
  xp: DEFAULT_HABIT_XP,
  ...(nameKey(name) === nameKey(SKINCARE) ? { parts: 'skincare' } : {}),
});

export { isWeekly };

/** The day this week (Monday to `day`) a habit was last done, or null. */
export function weeklyDoneDay(state, habitId, day = dayKey()) {
  for (let d = day, i = 0; i < 7; i += 1) {
    if ((state.completions[d] || []).includes(habitId)) return d;
    if (parseDay(d).getDay() === 1) break; // Monday: the week starts here
    d = dayKey(addDays(parseDay(d), -1));
  }
  return null;
}

/** The parts of a habit done in parts (see HABIT_PARTS), or null. */
export const habitParts = (habit) => (habit.parts ? HABIT_PARTS[habit.parts] || null : null);


/** Core habit ids for the default core habits that exist in a list. */
const defaultCoreIds = (habits) =>
  habits.filter((h) => DEFAULT_CORE.some((n) => nameKey(n) === nameKey(h.name))).map((h) => h.id);

/**
 * The run: startDay (perfect days count from here), judgeFrom (penalties count from here) and the
 * core habits, with a history so changing them never re-judges old days.
 */
const makeProgram = (startDay, coreIds) => ({
  startDay,
  judgeFrom: dayKey(),
  planCore: true,
  coreIds,
  coreHistory: [{ from: startDay, ids: coreIds }],
  xpRules: newRules(startDay),
});

/** New core habits from today on; today's earlier change (if any) is replaced. */
function withCore(program, coreIds) {
  const today = dayKey();
  const history = (program.coreHistory || []).filter((e) => e.from < today);
  return { ...program, coreIds, coreHistory: [...history, { from: today, ids: coreIds }] };
}

/**
 * A habit (by name) back from the archive with its id, so its history and streak come back too;
 * otherwise a new one. `workouts`: how many a week your program has, for Gym.
 */
function reviveOrMake(archived, habit, workouts) {
  const old = archived.find((h) => nameKey(h.name) === nameKey(habit.name));
  return { ...(old || withTimes(makeHabit([habit.name, habit.emoji, habit.stat]), timesForNew(habit, workouts), dayKey())), ...askedOf(habit) };
}

/** A fresh install starts with no habits: you pick them from the suggestions on Today. */
function makeDefaultState() {
  const habits = [];
  return {
    habits,
    archivedHabits: [], // deleted habits, kept so their past XP, stats and history stay right
    completions: {}, // { 'YYYY-MM-DD': [habitId, ...] }
    quits: [], // [{ id, name, startedAt, bestMs, cleanMs, resets, cheered, perDay, kept, plan }], see quitRules.js
    journal: {}, // daily reviews: { 'YYYY-MM-DD': entry } (see review.js)
    alterName: 'Your Alter',
    seenStage: 0, // highest evolution stage the user has already been shown
    bestStage: 0, // highest alter ever unlocked: it stays unlocked even after a relapse
    program: makeProgram(dayKey(), defaultCoreIds(habits)),
    xpBank: 0, // bonus XP carried over from older versions of the app
    presetsVersion: PRESETS_VERSION,
    plan: { ...DEFAULT_PLAN }, // the year plan, or your own (see plan.js and planImport.js)
    yearPlan: null, // the year plan while your own plan is in use, to go back to it
    planUndo: null, // what importing your own plan replaced, to undo it the same day
    body: { ...EMPTY_BODY }, // weights: { day: kg }, food: { day: { kcal, protein } }, inbody: [{ day, fatPct, weight }]
    training: { ...EMPTY_TRAINING }, // workouts, see training.js
    reminders: { on: false, times: {}, off: {} }, // also schedule: { bed, wake }; see reminders.js and sleep.js
    sleep: {}, // { wakeDay: { bed, wake } }, see sleep.js
    lateNights: {}, // { day: 'HH:MM' } the app was open between 01:00 and 05:00
    bedTaps: {}, // { wakeDay: 'HH:MM' } tapped "Going to sleep" in night mode
    badDays: {}, // { day: { ids } } minimum days, see wellbeing.js
    lastBackupAt: null,
    meals: [], // favourite meals: [{ id, name, kcal, protein }]
    prefs: { coreOnly: false }, // Today shows only the core habits; weekSeen, phaseSeen (see newPhase.js), alterStyle (see alterStyle.js)
    parts: {}, // { day: { habitId: ['am', 'pm'] } } for habits done in parts
    tickedAt: {}, // { day: { habitId: 'HH:MM' } } when today's habits were ticked, see tickTimes.js
    social: { log: [] }, // social challenges: [{ day, key, ok }]; swaps: [{ day, key }] (the one it became); from: see socialMissed; undone: the last day you took one back
    haircut: null, // day of the last haircut
    focus: {}, // { day: focus blocks finished }
    focusTime: {}, // { day: minutes in them }
    focusLeft: {}, // { day: [{ n, p }] } blocks left early: which turn of the day, how far it got (see focusRules.js)
    timer: null, // { mode: 'focus' | 'break', startedAt, endsAt } while a focus timer runs
    habitTimers: {}, // { habitId: { day, total, left, endsAt } } countdowns on habits, see habitTimers.js
    vacations: [], // [{ from, to, why, ids }] time off, see wellbeing.js
    pauses: {}, // { habitId: [{ from, to }] } habits turned off for a while, see pauses.js
    money: { ...EMPTY_MONEY }, // spends, budget, subscriptions, goals, wish list, wallet: see money.js and wallet.js
    nutrition: { ...EMPTY_NUTRITION }, // calorie goal, food diary, exercise: see nutrition.js
    screen: { ...EMPTY_SCREEN }, // minutes in the apps you want less of, and the limit: see screenTime.js
    water: {}, // { day: ml } logged in the app, see water.js
    tips: {}, // { page: [{ id, name, text, part?, done?, since? }] } what you found out about a habit, see habitTips.js
    tipsDone: {}, // { page: ['part/name'] } the tips of that page you already follow
    tipsSince: {}, // { page: { 'part/name': day } } from when, see tipChange.js; one of your own keeps it itself
    board: null, // the group of friends you compare workouts with, see board.js
  };
}

// Habits saved before attributes existed get one guessed from their emoji.
const STAT_BY_EMOJI = {
  '💧': 'body', '💪': 'body', '🏃': 'body', '🥗': 'body', '😴': 'body',
  '📚': 'mind', '✍️': 'mind', '🎯': 'mind',
  '🧘': 'spirit', '🙏': 'spirit',
};

/**
 * Saved values over their defaults. One that came out empty (null) or as a list instead of an object, from
 * an old or hand-edited backup, is left out so it can't break the app; where the default is null it may be.
 */
function over(defaults, saved) {
  const isList = Array.isArray;
  const fits = (v, d) => d == null || (v != null && (typeof d !== 'object' || (typeof v === 'object' && isList(v) === isList(d))));
  return { ...defaults, ...Object.fromEntries(Object.entries(saved || {}).filter(([k, v]) => fits(v, defaults[k]))) };
}

/** Bring a saved state up to date. It throws without a list of habits: that's no backup of this app. */
function migrate(saved) {
  const state = {
    ...over(makeDefaultState(), saved),
    plan: over(DEFAULT_PLAN, saved.plan),
    body: over(EMPTY_BODY, saved.body),
    training: over(EMPTY_TRAINING, saved.training),
    reminders: over({ on: false, times: {}, off: {} }, saved.reminders),
    prefs: over({ coreOnly: false }, saved.prefs),
    money: saved.money && !saved.money.care ? withCare(over(EMPTY_MONEY, saved.money)) : over(EMPTY_MONEY, saved.money),
    screen: over(EMPTY_SCREEN, saved.screen),
    // Saved before the diary existed: you were already on the year plan.
    nutrition: { ...over(EMPTY_NUTRITION, saved.nutrition), goal: saved.nutrition?.goal === undefined ? { mode: 'plan' } : saved.nutrition.goal },
  };
  let habits = saved.habits.map((h) => (h.stat ? h : { ...h, stat: STAT_BY_EMOJI[h.emoji] || 'discipline' }));

  // New library habits are no longer added for you: they show up in the suggestions on Today.
  const version = saved.presetsVersion ?? (saved.presetsAdded ? 1 : 0);
  let archivedHabits = saved.archivedHabits || [];

  // There is no onboarding any more: a state saved before finishing it gets a run straight away.
  let program = saved.program
    ? over({ ...makeProgram(saved.program.startDay || dayKey(), saved.program.coreIds || []), planCore: false, judgeFrom: null, xpRules: null }, saved.program)
    : makeProgram(dayKey(), defaultCoreIds(habits));
  // The hard level rules (penalties, strikes) only judge days from when they arrived.
  if (!program.judgeFrom) program = { ...program, judgeFrom: dayKey() };
  delete program.hardMode;
  // New XP rules count from the day they arrive: the past keeps what it earned and lost.
  if (!program.xpRules) program = { ...program, xpRules: [{ from: dayKey(), key: NEW_RULES }] };
  // Warm-ups stopped counting: from tomorrow, so nothing you did today changes.
  if (program.xpRules[program.xpRules.length - 1]?.key === 'fair') program = { ...program, xpRules: [...program.xpRules, { from: dayKey(addDays(new Date(), 1)), key: NEW_RULES, soft: true }] };
  // So does the soft way back after a relapse. On rules from today it waits a day: nobody relapses that soon.
  const last = program.xpRules[program.xpRules.length - 1];
  if (last?.key === NEW_RULES && !last.soft && last.from < dayKey()) program = { ...program, xpRules: [...program.xpRules, { from: dayKey(), key: NEW_RULES, soft: true }] };
  // One time: the year plan's habits become the core habits (from today; past days keep their old core).
  if (!program.planCore) {
    const planCore = defaultCoreIds(habits);
    if (planCore.length) program = withCore(program, planCore);
    program = { ...program, planCore: true };
  }

  // One time (presets v3): morning and night skincare become one Skincare habit done in two parts.
  // The morning habit keeps its id (and history); the night one leaves the list.
  if (version < 3) {
    const am = habits.find((h) => nameKey(h.name) === 'morning skincare');
    const pm = habits.find((h) => nameKey(h.name) === 'night skincare');
    if (am && pm) {
      habits = habits.filter((h) => h.id !== pm.id).map((h) => (h.id === am.id ? { ...h, name: SKINCARE, parts: 'skincare' } : h));
      if ((program.coreIds || []).includes(pm.id)) program = withCore(program, program.coreIds.filter((id) => id !== pm.id));
    }
  }

  // One time (presets v5): a clean start. Every habit goes to the archive and there are no core
  // habits, so days aren't judged until you pick some. Re-adding a habit brings back its history.
  if (version < 5) {
    const ids = new Set(archivedHabits.map((h) => h.id));
    archivedHabits = [...archivedHabits, ...habits.filter((h) => !ids.has(h.id))];
    habits = [];
    program = withCore(program, []);
  }

  // One time (presets v7): the amount in a name becomes its goal ("10k steps" is Steps with 10,000).
  if (version < 7) {
    habits = withGoals(habits);
    archivedHabits = archivedHabits.map(withGoal);
  }

  // One time (presets v6): the ready-made habits got shorter names ("Take creatine" is "Creatine").
  if (version < 6) {
    habits = withShortNames(habits);
    archivedHabits = withShortNames(archivedHabits);
  }

  return { ...state, habits, archivedHabits, program, presetsVersion: PRESETS_VERSION, social: { from: socialStart(dayKey()), ...over({ log: [] }, saved.social) } };
}

const stillOpen = (day, now = new Date()) => day === dayKey(now) || (now.getHours() < NIGHT_ENDS && day === dayKey(addDays(now, -1)));

/**
 * Mark a habit (found by name) done on a day, if it exists and isn't done yet.
 * Only today (after midnight also yesterday, which has only just ended): logging a past day fixes your numbers
 * but never rewrites a judged day.
 */
function autoComplete(s, habitName, day) {
  return stillOpen(day) ? tickNamed(s, habitName, day) : s.completions;
}

const named = (s, habitName) => s.habits.find((h) => habitKey(h) === nameKey(habitName));

/** What stopping the timer before its end changes: the stars it drew stay in the week's sky. */
export const timerStopped = (s, nowMs) => ({ timer: null, ...(s.timer?.mode === 'focus' ? withLeft(s, s.timer, nowMs) : {}) });

/** What a timer that ran out changes. */
export function timerFinished(s) {
  if (!s.timer) return {};
  if (s.timer.mode !== 'focus') return { timer: null };
  const hours = blockHours(s, s.timer);
  const next = { ...s, ...withBlock(s, s.timer) };
  const day = dayKey(new Date(s.timer.endsAt));
  const [was, is] = [s, next].map((x) => focusTicks(x.habits, focusTimeOn(x, day)));
  const completions = Object.keys(is).filter((name) => is[name] && !was[name]).reduce((done, name) => tickNamed({ ...next, completions: done }, name, day), s.completions);
  return { timer: null, focus: next.focus, focusTime: next.focusTime, completions, ...(hours ? { prefs: { ...s.prefs, focusParty: hours } } : {}) };
}

function tickNamed(s, habitName, day) {
  const habit = named(s, habitName);
  const list = s.completions[day] || [];
  if (!habit || list.includes(habit.id)) return s.completions;
  return { ...s.completions, [day]: [...list, habit.id] };
}

/**
 * The goal and the plan about to be replaced, kept for the days that were theirs (see stateOn in plan.js). Changed twice
 * in a day, the first ones stay: they are what the days before had.
 */
function withPast(s) {
  const past = s.nutrition.past || [];
  const today = dayKey();
  if (!s.nutrition.goal || past.at(-1)?.until === today) return past;
  return [...past, { until: today, goal: s.nutrition.goal, plan: s.plan }].slice(-12);
}

/**
 * A habit that goes by something you log, after a change to it: ticked once it's there (`is`), and unticked
 * when this change took it away (`was`), like an Undo. Only while the day is open, see autoComplete.
 */
function goesBy(s, habitName, day, was, is) {
  if (is || !was || !stillOpen(day)) return is ? autoComplete(s, habitName, day) : s.completions;
  const habit = named(s, habitName);
  const list = s.completions[day] || [];
  return habit && list.includes(habit.id) ? { ...s.completions, [day]: list.filter((id) => id !== habit.id) } : s.completions;
}

/** Habits just added that tick themselves: what you had already logged today counts. */
function caughtUp(s, added) {
  const day = dayKey();
  const food = s.body.food[day];
  const logged = {
    [PLAN_HABITS.weighIn]: s.body.weights[day] != null,
    [PLAN_HABITS.logFood]: food?.kcal != null,
    [PLAN_HABITS.protein]: food?.protein != null && food.protein >= foodTargets(s, day).protein,
    [PLAN_HABITS.gym]: !!s.training.sessions[day]?.finished,
    [SLEEP_HABIT]: sleepMinutes(s.sleep?.[day]) >= sleepGoal(s),
    [MACROS_HABIT]: macrosHit(food, foodTargets(s, day).protein, kcalGoal(s, day)),
    ...reviewTicks(s.journal?.[day]),
    [BREAKFAST_HABIT]: hadBreakfast(s.nutrition?.diary?.[day]),
    ...focusTicks(s.habits, focusTimeOn(s, day)),
  };
  const names = new Set(added.map(habitKey));
  return Object.keys(logged)
    .filter((name) => logged[name] && names.has(nameKey(name)))
    .reduce((completions, name) => tickNamed({ ...s, completions }, name, day), s.completions);
}

/**
 * A day's food set to { kcal, protein } (both null clears it). Ticks "Log food", and
 * "Protein" and "Macros" once they're reached (today only, see autoComplete).
 */
function withFood(s, day, { kcal, protein }) {
  const food = { ...s.body.food };
  if (kcal == null && protein == null) delete food[day];
  else food[day] = { kcal: kcal ?? null, protein: protein ?? null };
  const next = { ...s, body: { ...s.body, food } };
  const was = s.body.food[day] || {};
  next.completions = goesBy(next, PLAN_HABITS.logFood, day, was.kcal != null, kcal != null);
  if (protein != null || was.protein != null) {
    const goal = foodTargets(next, day).protein;
    next.completions = goesBy(next, PLAN_HABITS.protein, day, was.protein != null && was.protein >= goal, protein != null && protein >= goal);
    const hit = (f) => macrosHit(f, goal, kcalGoal(next, day));
    next.completions = goesBy(next, MACROS_HABIT, day, hit(was), hit(food[day]));
  }
  return { body: next.body, completions: next.completions };
}

/**
 * A day's diary set to `list`; the day's totals go to body.food (and tick the food habits).
 * The first entry on a day logged before the diary keeps those numbers as a "Quick add".
 */
function withDiary(s, day, list) {
  const diary = { ...(s.nutrition?.diary || {}) };
  if (list.length) diary[day] = list;
  else delete diary[day];
  const nutrition = { ...s.nutrition, diary };
  const totals = list.map(entryTotals).reduce((t, x) => ({ kcal: t.kcal + x.kcal, protein: t.protein + x.protein }), { kcal: 0, protein: 0 });
  const food = list.length ? { kcal: totals.kcal, protein: Math.round(totals.protein) } : { kcal: null, protein: null };
  const next = withFood({ ...s, nutrition }, day, food);
  const [was, is] = [s.nutrition?.diary?.[day], list].map(hadBreakfast);
  // Only when this change made it breakfast: unticked by hand, it stays so.
  return { nutrition, ...next, ...(was === is ? {} : { completions: goesBy({ ...s, ...next }, BREAKFAST_HABIT, day, was, is) }) };
}

/** The day's diary, with an older day's typed-in totals turned into a first entry. */
function diaryOf(s, day) {
  const list = s.nutrition?.diary?.[day];
  if (list?.length) return list;
  const old = s.body.food[day];
  if (!old || (old.kcal == null && old.protein == null)) return [];
  return [{ id: uid(), meal: 'snacks', name: QUICK_ADD, serving: 'logged before the diary', servings: 1, kcal: old.kcal || 0, protein: old.protein || 0, carbs: 0, fat: 0 }];
}

const foodFields = (f) => ({
  name: f.name,
  serving: f.serving ?? '1 serving',
  kcal: f.kcal || 0,
  protein: f.protein || 0,
  carbs: f.carbs || 0,
  fat: f.fat || 0,
  ...(f.brand ? { brand: f.brand } : {}),
  ...(f.code ? { code: String(f.code) } : {}),
  ...(f.grams > 0 ? { grams: f.grams } : {}),
  ...(f.source ? { source: f.source } : {}),
});
const sameFood = (a, b) => a.name === b.name && (a.brand || '') === (b.brand || '');

// ---------- Derived values ----------

/** Current XP after streak multipliers, missed-day penalties and relapses (see progression.js). */
export function computeXp(state) {
  return progression(state).xp;
}

export { levelInfo };

export { habitStreak, habitWeekStreak, isDayOff, isWeekOff } from './habitRuns';

const PROGRAM_KEYS = ['programs', 'programId', 'daysPerWeek', 'split'];
/** The state after a change, with Gym asking for the workouts of the program you follow now. */
function withGym(before, after) {
  const [was, now] = [before.training, after.training];
  if (was === now || !was || !now || PROGRAM_KEYS.every((k) => was[k] === now[k])) return after;
  const habits = gymFollows(after.habits, sessionsPerWeek(was), sessionsPerWeek(now), dayKey());
  return habits === after.habits ? after : { ...after, habits };
}

// ---------- Provider ----------

/** @type {React.Context<any>} */
const StoreContext = createContext(null);

/**
 * An imported plan's training: its program (a library one, the copy you already have of it, or its
 * own) becomes the one you follow, with its workouts a week; the lifts you told the AI become the
 * starting weights of exercises you haven't logged yet.
 */
function planTraining(training, t) {
  const programs = training.programs || [];
  let program;
  if (t.custom) program = { ...t.custom, id: uid(), perWeek: t.daysPerWeek };
  else {
    const fresh = fromLibrary(t.program, uid());
    const same = programs.find((x) => x.from === t.program && JSON.stringify(x.days) === JSON.stringify(fresh.days));
    program = same ? { ...same, perWeek: t.daysPerWeek } : { ...fresh, perWeek: t.daysPerWeek };
  }
  const has = programs.some((x) => x.id === program.id);
  const baseline = { ...(training.baseline || {}) };
  for (const l of t.lifts || []) baseline[l.name] = { kg: l.kg, reps: l.reps };
  let next = {
    ...training,
    split: t.split,
    daysPerWeek: t.daysPerWeek,
    programs: has ? programs.map((x) => (x.id === program.id ? program : x)) : [...programs, program],
    programId: program.id,
    baseline,
  };
  for (const d of program.days) for (const e of d.exercises) if (e.muscle) next = withCustom(next, e.name, e.muscle);
  return next;
}

/** The ids of everything a plan can bring. */
const planIds = ({ habits, quits, money, training }) => [habits, quits, money?.subs, money?.goals, training?.programs].flatMap((list) => (list || []).map((x) => x.id));

/** The rest of an imported plan: reminder times from your sleep and training, gym fee, money, alter name. */
function planExtras(s, p) {
  const out = {};
  const times = { ...(s.reminders?.times || {}) };
  if (p.sleep?.wake) times.weigh = shiftTime(p.sleep.wake, 15);
  if (p.sleep?.bed) times.bed = shiftTime(p.sleep.bed, -30);
  if (p.training?.time) times.train = shiftTime(p.training.time, -30);
  const schedule = p.sleep?.bed && p.sleep?.wake ? { bed: p.sleep.bed, wake: p.sleep.wake } : s.reminders?.schedule;
  if (p.sleep || p.training?.time) out.reminders = { ...s.reminders, times, schedule };
  if (p.guide) out.prefs = { ...(out.prefs || s.prefs), guide: p.guide };
  if (p.why) out.prefs = { ...(out.prefs || s.prefs), why: p.why };
  if (p.money) {
    const { budget, income, fixed, goals } = p.money;
    out.money = {
      ...s.money,
      ...(budget ? { budget } : {}),
      ...(income ? { income } : {}),
      // One you already have (by name) stays as it is.
      subs: [...s.money.subs, ...fixed.filter((x) => !s.money.subs.some((y) => !y.until && nameKey(y.name) === nameKey(x.name))).map((x) => ({ ...x, id: uid(), since: dayKey() }))],
      goals: [...s.money.goals, ...goals.filter((x) => !s.money.goals.some((y) => nameKey(y.name) === nameKey(x.name))).map((g) => ({ ...g, id: uid() }))],
    };
  }
  if (p.alterName) out.alterName = p.alterName;
  return out;
}

const cents = (n) => Math.round(n * 100) / 100;
const nextDayKey = (day) => dayKey(addDays(parseDay(day), 1));
/** The 1st of the month after a day's. */
const nextMonth = (day) => dayKey(new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 1));
const maxDay = (a, b) => ((a || '') > b ? a : b);
const dropDay = (days, day) => {
  if (!days?.[day]) return days || {};
  const next = { ...days };
  delete next[day];
  return next;
};
/** The quits, with `amount` more of what one of them kept put to use. Then it starts asking from the beginning. */
const withUsed = (quits, id, amount) => (id ? quits.map((q) => (q.id === id ? { ...q, used: Math.max(0, cents((q.used || 0) + amount)), keepUp: 0 } : q)) : quits);

/** After something that kept you money is deleted or taken back: no more can count as moved to a goal than what is still kept. */
function capMoved(s) {
  const { total } = autoSaved(s, Date.now());
  return s.money.movedKept > total ? { ...s.money, movedKept: cents(total) } : s.money;
}

/** Has this subscription charged anything up to today? */
const hasCharged = (sub, today) => subCharges({ money: { subs: [sub] } }, sub.since || '2020-01-01', today).length > 0;
/** The subscription ends tonight: today's charge, if any, already happened. */
const endSub = (sub, today) => ({ ...sub, until: nextDayKey(today) });

/** Remembers an exercise you made up (not in the library) with its muscle group. */
function withCustom(training, name, muscle) {
  if (!name || EXERCISES[name] || !muscle) return training;
  if (training.custom?.[name]?.muscle === muscle) return training;
  return { ...training, custom: { ...(training.custom || {}), [name]: { muscle } } };
}

/** The day's copy waits until the app has been open for a bit: one that breaks on opening isn't worth keeping. */
const COPY_AFTER_MS = 30 * 1000;

/** What was saved couldn't be read: say what is on screen instead, and offer the file. */
function tellUnread(day) {
  Alert.alert(
    "Your latest data couldn't be read",
    day
      ? `This is how it was on ${shortDate(day)}. Nothing was deleted: you can save the file that didn't open.`
      : "The app starts from zero, but nothing was deleted: save the file that didn't open. If you have a backup, restore it in Settings.",
    [
      { text: 'Save the file', onPress: () => readUnread().then((text) => text && shareText(text)).catch(() => {}) },
      { text: 'OK', style: 'cancel' },
    ]
  );
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    let copying;
    let gone = false;
    loadSaved(migrate).then(({ state: found, from, text, day }) => {
      if (gone) return;
      setState(found || makeDefaultState());
      if (from === 'saved') copying = setTimeout(() => keepCopy(text), COPY_AFTER_MS);
      if (from === 'copy' || from === 'lost') tellUnread(from === 'copy' ? day : null);
    });
    return () => {
      gone = true;
      clearTimeout(copying);
    };
  }, []);

  useEffect(() => {
    if (state) save(state);
  }, [state]);

  // Whatever ticks a habit, the time it happened is noted here.
  // Nothing to change leaves the state as it is: a new one would be saved and drawn again, for ever if an effect asks for it.
  const update = (fn) =>
    setState((s) => {
      const patch = fn(s);
      return patch && Object.keys(patch).length ? withGym(s, withTickTimes(s, { ...s, ...patch })) : s;
    });
  const updateSession = (day, fn) =>
    update((s) => {
      const w = s.training.sessions[day];
      return w ? { training: { ...s.training, sessions: { ...s.training.sessions, [day]: fn(w) } } } : {};
    });
  const updateExercise = (day, exIndex, fn) =>
    updateSession(day, (w) => ({ ...w, exercises: w.exercises.map((e, i) => (i === exIndex ? fn(e) : e)) }));

  const actions = {
    toggleHabit(habitId, day = dayKey()) {
      update((s) => {
        const list = s.completions[day] || [];
        const undo = list.includes(habitId);
        const next = undo ? list.filter((id) => id !== habitId) : [...list, habitId];
        // A habit done in parts: ticking it ticks every part, unticking clears them.
        const habit = s.habits.find((h) => h.id === habitId);
        const parts = habit && habitParts(habit);
        const dayParts = { ...(s.parts?.[day] || {}) };
        if (parts) dayParts[habitId] = undo ? [] : parts.map((p) => p.key);
        return {
          completions: { ...s.completions, [day]: next },
          parts: parts ? { ...s.parts, [day]: dayParts } : s.parts,
          // Ticked by hand today: its countdown has nothing left to do.
          habitTimers: day === dayKey() ? without(s.habitTimers, habitId) : s.habitTimers,
        };
      });
    },
    /** What was touched on the habits widget with the app closed (see widgetTicks.js). */
    applyTaps(taps) {
      update((s) => withTaps(s, taps));
    },
    /** One part of a habit done in parts (e.g. the morning skincare). Every part done = habit done. */
    togglePart(habitId, part, day = dayKey()) {
      update((s) => {
        const habit = s.habits.find((h) => h.id === habitId);
        const parts = habit && habitParts(habit);
        if (!parts) return {};
        const was = s.parts?.[day]?.[habitId] || [];
        const now = was.includes(part) ? was.filter((p) => p !== part) : [...was, part];
        const all = parts.every((p) => now.includes(p.key));
        const list = (s.completions[day] || []).filter((id) => id !== habitId);
        return {
          parts: { ...s.parts, [day]: { ...(s.parts?.[day] || {}), [habitId]: now } },
          completions: { ...s.completions, [day]: all ? [...list, habitId] : list },
        };
      });
    },
    /** `value`: its goal, or its minutes (see goalOf), when you chose one. */
    addHabit(name, emoji, stat = 'discipline', times = undefined, value = undefined) {
      const habit = withGoal({ name, emoji, stat, times });
      actions.addHabits([value == null ? habit : withValue(habit, value)]);
    },
    /**
     * Add several habits at once ([{ name, emoji, stat, per, times, goal, minutes }]), skipping the ones you have, under any name.
     * A habit you had before comes back from the archive with its history.
     */
    addHabits(list) {
      update((s) => {
        const archived = s.archivedHabits || [];
        const fresh = [];
        for (const h of list) {
          if (habitLike([...s.habits, ...fresh], h.name)) continue;
          // Back from the archive, one you wrote yourself (it says how often) is how you made it now. A suggestion brings yours back as it was.
          const back = reviveOrMake(archived, withGoal(h), sessionsPerWeek(s.training));
          fresh.push(h.times == null ? back : { ...withTimes(back, h.times, dayKey()), emoji: h.emoji ?? back.emoji, stat: h.stat ?? back.stat });
        }
        const back = new Set(fresh.map((h) => h.id));
        const habits = [...s.habits, ...fresh];
        return { habits, archivedHabits: archived.filter((h) => !back.has(h.id)), completions: caughtUp({ ...s, habits }, fresh) };
      });
    },
    /** Two that are the same habit become `keepId`, named and drawn like `like`. Returns how to take it back. See sameHabit.js. */
    mergeHabits(keepId, dropId, like) {
      let was = null;
      update((s) => {
        const [keep, drop] = [keepId, dropId].map((id) => s.habits.find((h) => h.id === id));
        if (!keep || !drop) return {};
        const habit = { ...withTimes(keep, Math.max(timesOf(keep), timesOf(drop)), dayKey()), name: like.name, emoji: like.emoji, stat: like.stat, ...askedOf(like), ...askedOf(keep), cheered: Math.max(keep.cheered || 0, drop.cheered || 0) };
        const next = merged(s, { keep: keepId, drop: dropId, habit });
        was = Object.fromEntries(Object.keys(next).map((k) => [k, s[k]]));
        return next;
      });
      // What you ticked in between stays.
      const undo = (s) => {
        const day = dayKey();
        const had = was.completions?.[day] || [];
        const since = (s.completions[day] || []).filter((id) => id !== keepId && !had.includes(id));
        return since.length && was.completions ? { ...was, completions: { ...was.completions, [day]: [...had, ...since] } } : was;
      };
      return () => was && update(undo);
    },
    updateHabit(habitId, changes) {
      update((s) => ({ habits: s.habits.map((h) => (h.id === habitId ? edited(h, changes) : h)) }));
    },
    /**
     * How much a habit asks for: steps, ml of water, minutes of sleep, or the minutes it takes (see goalOf). Water and sleep
     * that are there with the new goal tick it, and untick it when they no longer are; steps wait for Health's next look.
     * `water`: today's, all of it. A countdown on the way starts over.
     */
    setHabitGoal(habitId, value, water = 0) {
      update((s) => {
        const habit = s.habits.find((h) => h.id === habitId);
        const goal = habit && goalOf(s, habit);
        if (!goal || goal.value === value) return {};
        const next = withValue(habit, value);
        const day = dayKey();
        const [was, is] = [habit, next].map((h) => reachedOn(s, h, day, water));
        const list = s.completions[day] || [];
        const done = is && !list.includes(habitId) ? [...list, habitId] : was && !is ? list.filter((id) => id !== habitId) : list;
        return {
          habits: s.habits.map((h) => (h === habit ? next : h)),
          ...(kindOf(next) ? {} : { habitTimers: without(s.habitTimers, habitId) }),
          ...(done === list ? {} : { completions: { ...s.completions, [day]: done } }),
        };
      });
    },
    /** How many times a week a habit asks for, 7 for every day. One counted by the week can't decide a day: it leaves the core. */
    setHabitTimes(habitId, times) {
      update((s) => {
        const today = dayKey();
        const coreIds = s.program.coreIds || [];
        return {
          habits: s.habits.map((h) => (h.id === habitId ? withTimes(h, times, today) : h)),
          program: times < 7 && coreIds.includes(habitId) ? withCore(s.program, coreIds.filter((id) => id !== habitId)) : s.program,
        };
      });
    },
    setAlterName(alterName) {
      update(() => ({ alterName }));
    },
    /** The alter now shown. bestStage keeps the highest one ever unlocked (seenStage drops on a relapse). */
    markStageSeen(seenStage) {
      update((s) => ({ seenStage, bestStage: Math.max(s.bestStage ?? 0, s.seenStage ?? 0, seenStage) }));
    },
    /** Add or remove a core habit. The change applies from today; past days keep their old core. */
    toggleCore(habitId) {
      update((s) => {
        const current = s.program.coreIds || [];
        const coreIds = current.includes(habitId) ? current.filter((id) => id !== habitId) : [...current, habitId];
        return { program: withCore(s.program, coreIds) };
      });
    },
    deleteHabit(habitId) {
      // Past completions are kept so earned XP is not lost; a deleted core habit leaves the core from today.
      update((s) => {
        const coreIds = (s.program.coreIds || []).filter((id) => id !== habitId);
        const program = coreIds.length !== (s.program.coreIds || []).length ? withCore(s.program, coreIds) : s.program;
        const habit = s.habits.find((h) => h.id === habitId);
        const archivedHabits = [...(s.archivedHabits || []).filter((h) => h.id !== habitId), ...(habit ? [habit] : [])];
        // A rough day doesn't go on asking for it. Done already, it still counts there.
        const rough = s.badDays?.[dayKey()];
        const badDays = rough?.ids?.includes(habitId) && !s.completions[dayKey()]?.includes(habitId) ? { ...s.badDays, [dayKey()]: { ...rough, ids: rough.ids.filter((id) => id !== habitId) } } : s.badDays;
        return { habits: s.habits.filter((h) => h.id !== habitId), archivedHabits, program, badDays, habitTimers: without(s.habitTimers, habitId), pauses: withoutPause(s, habitId, dayKey()) };
      });
    },
    /** Turns a habit off for a week, or for a week more. What you had promised about it goes too. */
    pauseHabit(habitId) {
      update((s) => ({
        pauses: withPause(s, habitId, dayKey()),
        habitTimers: without(s.habitTimers, habitId),
        ...(s.prefs?.promise?.id === habitId ? { prefs: { ...s.prefs, promise: null } } : {}),
      }));
    },
    resumeHabit(habitId) {
      update((s) => ({ pauses: withoutPause(s, habitId, dayKey()) }));
    },
    /** Returns its id, to open its page. */
    addQuit(name) {
      const id = uid();
      update((s) => ({ quits: [...s.quits, { id, name, startedAt: Date.now(), bestMs: 0, resets: 0 }] }));
      return id;
    },
    /** Its name, or its plan: { pull, instead }, see quitRules.js. */
    updateQuit(quitId, patch) {
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, ...patch } : q)) }));
    },
    /** A slip, today or `daysAgo`: a new run starts then. The best run, all the clean time (cleanMs) and the money kept stay. */
    resetQuit(quitId, daysAgo = 0) {
      update((s) => ({
        quits: s.quits.map((q) => {
          if (q.id !== quitId) return q;
          const at = Date.now() - daysAgo * 24 * 60 * 60 * 1000;
          const run = Math.max(0, at - q.startedAt);
          const kept = cents(moneySaved(q, at) ?? q.kept ?? 0);
          return { ...q, startedAt: at, bestMs: Math.max(q.bestMs || 0, run), cleanMs: cleanBefore(q) + run, resets: (q.resets || 0) + 1, ...(kept ? { kept } : {}) };
        }),
      }));
    },
    deleteQuit(quitId) {
      update((s) => {
        const quits = s.quits.filter((q) => q.id !== quitId);
        return { quits, money: capMoved({ ...s, quits }) };
      });
    },
    /** Saving a review ticks what it shows, while the day is open: Sleep when it says you slept enough, and see reviewTicks. */
    saveJournal(day, entry) {
      update((s) => {
        const next = { ...s, journal: { ...s.journal, [day]: entry } };
        const slept = (e) => !!e?.reviewed && parseInt(e.sleep, 10) * 60 >= sleepGoal(s); // '7-8' is 7 hours at least
        next.completions = goesBy(next, SLEEP_HABIT, day, slept(s.journal[day]), slept(entry));
        const [was, is] = [reviewTicks(s.journal[day]), reviewTicks(entry)];
        for (const name of Object.keys(is)) next.completions = goesBy(next, name, day, was[name], is[name]);
        return { journal: next.journal, completions: next.completions };
      });
    },
    /** You looked at a week to its last page: that is its weekly review, on its last day, unless that week has one. */
    reviewWeek(sunday) {
      update((s) => {
        const habit = s.habits.find((h) => nameKey(h.name) === nameKey(WEEK_REVIEW_HABIT));
        return habit && !weeklyDoneDay(s, habit.id, sunday) ? { completions: tickNamed(s, WEEK_REVIEW_HABIT, sunday) } : {};
      });
    },
    /** The party for a milestone (by when it was reached) only comes once. */
    markQuitCheered(quitId, at) {
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, cheered: at } : q)) }));
    },
    /** You had stopped before you added it here (or slipped without saying): the timer counts from then. */
    setQuitStart(quitId, daysAgo) {
      // From the start of this minute: the pages' clock ticks by the minute, and "40 days ago" would show 39 until then.
      const startedAt = Math.floor(Date.now() / 60000) * 60000 - daysAgo * 24 * 60 * 60 * 1000;
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, startedAt } : q)) }));
    },
    /** What a quit habit cost you per day (in €), for the money saved. */
    setQuitCost(quitId, perDay) {
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, perDay } : q)) }));
    },
    // ----- Lote 4: social challenges, haircut, focus timer, time off -----

    /** This week's social challenge, done (ok) or tried and it went badly (still counts). */
    logSocial(day, key, ok) {
      update((s) => ({ social: { ...s.social, log: [...(s.social?.log || []), { day, key, ok }] } }));
    },
    /** Another challenge for this week: `key` is the one it becomes. */
    swapSocial(day, key) {
      update((s) => ({ social: { ...s.social, swaps: [...(s.social?.swaps || []), { day, key }] } }));
    },
    undoSocial(day) {
      update((s) => ({ social: { ...s.social, log: (s.social?.log || []).filter((e) => e.day !== day), undone: dayKey() } }));
    },
    /** What you say wins over what you paid before it (see lastHaircut). */
    setHaircut(day) {
      update(() => ({ haircut: day, haircutSaid: dayKey() }));
    },
    startTimer(mode, minutes) {
      const now = Date.now();
      update(() => ({ timer: { mode, startedAt: now, endsAt: now + minutes * 60 * 1000 } }));
    },
    /** Stopped before its end: the stars it drew stay in the week's sky. */
    stopTimer() {
      update((s) => timerStopped(s, Date.now()));
    },
    /** A finished timer: a focus block counts for the day it ended on. A round number of hours waits for its party (FocusCheer). */
    finishTimer() {
      update(timerFinished);
    },
    /** Starts, pauses or carries on the countdown of a habit with a time. */
    toggleHabitTimer(habitId) {
      const now = Date.now();
      update((s) => {
        const habit = s.habits.find((h) => h.id === habitId);
        return habit ? withToggled(s, habit, dayKey(new Date(now)), now) : {};
      });
    },
    resetHabitTimer(habitId) {
      update((s) => ({ habitTimers: without(s.habitTimers, habitId) }));
    },
    /** Ticks the habit whose countdown has ended. */
    finishHabitTimer() {
      const now = Date.now();
      update((s) => withFinished(s, now));
    },
    /** Time off, { from, to, why }, both days in it: starts it, changes the one there is, or plans the next. */
    setTimeOff(off, today = dayKey()) {
      update((s) => ({ vacations: withTimeOff(s, off, today) }));
    },
    /** Ends it before its time: yesterday was its last day, so today is judged again. One that hasn't had a day is just removed. */
    endTimeOff(today = dayKey()) {
      update((s) => ({ vacations: withoutTimeOff(s, today) }));
    },
    /** A break you tell about afterwards (see awayGap): those days weren't misses. `yes` false leaves them as they were. */
    answerAway({ from, to }, yes) {
      update((s) => ({
        prefs: { ...s.prefs, awayAnswered: to },
        ...(yes ? { vacations: [...(s.vacations || []), { from, to }] } : {}),
      }));
    },
    // ----- Year plan logs -----

    /** Morning weight in kg (null clears it). Logging it ticks "Weigh in (fasted)". */
    logWeight(day, kg) {
      update((s) => {
        const weights = { ...s.body.weights };
        if (kg == null) delete weights[day];
        else weights[day] = kg;
        const next = { ...s, body: { ...s.body, weights } };
        return { body: next.body, completions: goesBy(next, PLAN_HABITS.weighIn, day, s.body.weights[day] != null, kg != null) };
      });
    },
    /** Calories and protein eaten on a day. Ticks "Log food", and "Protein" once it's reached. */
    logFood(day, food) {
      update((s) => withFood(s, day, food));
    },
    // ----- Calories: goal, diary, exercise, foods -----

    setNutritionGoal(goal) {
      update((s) => {
        const old = s.nutrition.goal;
        const other = !!old && (old.mode !== goal?.mode || old.set !== goal?.set);
        return { nutrition: { ...s.nutrition, goal, ...(other ? { past: withPast(s) } : {}) } };
      });
    },
    /** Log a food to a meal, eaten at `at` ('HH:MM'): `servings` of it. It also goes to the top of your recent foods. Returns its id. */
    addDiary(day, meal, food, servings = 1, at = null) {
      const id = uid();
      update((s) => {
        const entry = { id, meal, ...(at ? { at } : {}), servings, ...foodFields(food) };
        const next = withDiary(s, day, [...diaryOf(s, day), entry]);
        if (food.name === QUICK_ADD) return next;
        const recentFood = { id: `r-${uid()}`, ...foodFields(food), ...(servings !== 1 ? { last: servings } : {}) };
        const recent = [recentFood, ...(s.nutrition.recent || []).filter((f) => !sameFood(f, food))].slice(0, 25);
        return { ...next, nutrition: { ...next.nutrition, recent } };
      });
      return id;
    },
    /** Mark a day as fully logged (shows where days like it lead), or not. */
    finishDiary(day, on = true) {
      update((s) => {
        const done = { ...(s.nutrition.done || {}) };
        if (on) done[day] = true;
        else delete done[day];
        return { nutrition: { ...s.nutrition, done } };
      });
    },
    updateDiary(day, entryId, changes) {
      update((s) => withDiary(s, day, diaryOf(s, day).map((e) => (e.id === entryId ? { ...e, ...changes } : e))));
    },
    deleteDiary(day, entryId) {
      update((s) => withDiary(s, day, diaryOf(s, day).filter((e) => e.id !== entryId)));
    },
    /** Log the same food again, right after it, at the same time. */
    duplicateDiary(day, entryId) {
      update((s) => {
        const list = diaryOf(s, day);
        const i = list.findIndex((e) => e.id === entryId);
        if (i < 0) return {};
        const copy = { ...list[i], at: entryTime(list[i]), id: uid() };
        return withDiary(s, day, [...list.slice(0, i + 1), copy, ...list.slice(i + 1)]);
      });
    },
    /**
     * Move foods to another day and/or time, or copy them there (`keep` true).
     * `at` ('HH:MM') sets one time for all of them; null keeps each one's own time.
     */
    moveDiary(fromDay, entryIds, toDay, at = null, keep = false) {
      update((s) => {
        const ids = new Set(entryIds);
        const from = diaryOf(s, fromDay);
        const picked = from.filter((e) => ids.has(e.id));
        if (!picked.length) return {};
        const moved = picked.map((e) => {
          const time = at || entryTime(e);
          return { ...e, at: time, meal: mealForTime(time), ...(keep || toDay !== fromDay ? { id: uid() } : {}) };
        });
        if (toDay === fromDay) {
          if (keep) return withDiary(s, fromDay, [...from, ...moved]);
          const byId = new Map(moved.map((e) => [e.id, e]));
          return withDiary(s, fromDay, from.map((e) => byId.get(e.id) || e));
        }
        const s1 = keep ? s : { ...s, ...withDiary(s, fromDay, from.filter((e) => !ids.has(e.id))) };
        return { ...s1, ...withDiary(s1, toDay, [...diaryOf(s1, toDay), ...moved]) };
      });
    },
    /** Logs foods from other days ([{ day, id }]) again, at one time. Returns their new ids, for Undo. */
    repeatDiary(picks, toDay, at) {
      const ids = picks.map(() => uid());
      update((s) => {
        const again = picks.map((p, i) => {
          const e = diaryOf(s, p.day).find((x) => x.id === p.id);
          return e && { ...e, id: ids[i], at, meal: mealForTime(at) };
        });
        return withDiary(s, toDay, [...diaryOf(s, toDay), ...again.filter(Boolean)]);
      });
      return ids;
    },
    /** Delete several foods at once. */
    deleteDiaryMany(day, entryIds) {
      const ids = new Set(entryIds);
      update((s) => withDiary(s, day, diaryOf(s, day).filter((e) => !ids.has(e.id))));
    },
    /** A note for a day; empty text removes it. */
    setDayNote(day, text) {
      update((s) => {
        const notes = { ...(s.nutrition.notes || {}) };
        if (text) notes[day] = text;
        else delete notes[day];
        return { nutrition: { ...s.nutrition, notes } };
      });
    },
    addBurn(day, { name, kcal }) {
      update((s) => {
        const list = [...(s.nutrition.exercise?.[day] || []), { id: uid(), name, kcal }];
        return { nutrition: { ...s.nutrition, exercise: { ...s.nutrition.exercise, [day]: list } } };
      });
    },
    deleteBurn(day, id) {
      update((s) => {
        const list = withoutExercise(s.nutrition.exercise?.[day], id);
        const exercise = { ...s.nutrition.exercise, [day]: list };
        if (!list.length) delete exercise[day];
        return { nutrition: { ...s.nutrition, exercise } };
      });
    },
    /** A food of your own; returns it so it can be logged straight away. */
    addCustomFood(food) {
      const made = { id: uid(), ...foodFields(food) };
      update((s) => ({ nutrition: { ...s.nutrition, foods: [made, ...(s.nutrition.foods || [])] } }));
      return made;
    },
    deleteCustomFood(id) {
      update((s) => {
        const gone = (s.nutrition.foods || []).find((f) => f.id === id);
        if (!gone) return {};
        // Also from the ones you had lately, or its barcode would bring the old numbers back.
        return { nutrition: { ...s.nutrition, foods: s.nutrition.foods.filter((f) => f.id !== id), recent: (s.nutrition.recent || []).filter((f) => !sameFood(f, gone)) } };
      });
    },
    // ----- Favourite meals -----

    saveMeal({ name, kcal, protein, carbs = 0, fat = 0 }) {
      update((s) => ({ meals: [...(s.meals || []), { id: uid(), name, kcal, protein, carbs, fat }] }));
    },
    deleteMeal(mealId) {
      update((s) => ({ meals: (s.meals || []).filter((m) => m.id !== mealId) }));
    },
    /** One of your own tips on a page (see habitTips.js): a new one goes last, one you have changes where it is. */
    saveTip(page, tip, today = dayKey()) {
      update((s) => {
        const list = tipsOf(s, page);
        const kept = { id: tip.id ?? uid(), name: tip.name, text: tip.text, ...(tip.part ? { part: tip.part } : {}), ...(tip.done ? { done: true, since: tip.since ?? today } : {}) };
        return { tips: { ...s.tips, [page]: list.some((t) => t.id === kept.id) ? list.map((t) => (t.id === kept.id ? kept : t)) : [...list, kept] } };
      });
    },
    /** Whether you already do one of the page's tips; `id` comes from doneId. */
    tickTip(page, id, today = dayKey()) {
      update((s) => {
        const { [page]: had = [], ...rest } = s.tipsDone ?? {};
        const { [page]: { [id]: _, ...since } = {}, ...others } = s.tipsSince ?? {};
        const on = !had.includes(id);
        const now = on ? [...had, id] : had.filter((x) => x !== id);
        if (on) since[id] = today;
        return { tipsDone: now.length ? { ...rest, [page]: now } : rest, tipsSince: Object.keys(since).length ? { ...others, [page]: since } : others };
      });
    },
    deleteTip(page, id) {
      update((s) => {
        const { [page]: list, ...rest } = { ...s.tips, [page]: tipsOf(s, page).filter((t) => t.id !== id) };
        return { tips: list.length ? { ...rest, [page]: list } : rest };
      });
    },
    /** The plan's starting numbers (weight, fat, height, age, maintenance, target fat). */
    updatePlan(changes) {
      update((s) => ({ plan: { ...s.plan, ...changes, ...(changes.heightCm != null ? { heightGiven: true } : {}) } }));
    },
    /** The three questions of a first start, see quickPlan.js. */
    quickStart({ goal, days, guide }) {
      const p = quickPlan({ goal, days });
      update((s) => {
        let archivedHabits = s.archivedHabits || [];
        const made = p.habits.filter((h) => !habitLike(s.habits, h.name)).map((h) => reviveOrMake(archivedHabits, h, p.days));
        archivedHabits = archivedHabits.filter((h) => !made.some((m) => m.id === h.id));
        const habits = [...s.habits, ...made];
        const coreIds = p.habits.filter((h) => h.core).map((h) => habitLike(habits, h.name).id);
        return {
          habits,
          archivedHabits,
          program: withCore(s.program, coreIds),
          prefs: { ...s.prefs, guide },
          ...(p.program ? { training: planTraining(s.training, { program: p.program, daysPerWeek: p.days }) } : {}),
          completions: caughtUp({ ...s, habits }, made),
        };
      });
    },
    /**
     * Your own plan, checked by planImport.checkPlan: its phases and numbers become the plan, calories
     * follow it, the training split changes, its habits are added (its core habits decide a perfect
     * day from today) and so are its quits. What it replaces can be undone the same day.
     */
    applyPlan(p) {
      update((s) => {
        const today = dayKey();
        const b = p.body;
        const plan = {
          ...s.plan,
          kind: 'custom',
          name: p.name,
          firstStart: p.start,
          phases: p.phases,
          startWeight: b.weightKg ?? s.plan.startWeight,
          startFatPct: b.fatPct ?? s.plan.startFatPct,
          heightCm: b.heightCm ?? s.plan.heightCm,
          heightGiven: b.heightCm != null || !!s.plan.heightGiven,
          age: b.age ?? s.plan.age,
          sex: b.sex ?? s.plan.sex,
          maintenance: b.maintenance ?? s.plan.maintenance,
          targetFatPct: b.goalFatPct ?? s.plan.targetFatPct,
          activityFactor: p.activityFactor,
          cutStarts: {},
          importedAt: today,
        };
        let habits = s.habits;
        let archivedHabits = s.archivedHabits || [];
        const coreIds = [];
        for (const h of p.habits) {
          let habit = habitLike(habits, h.name);
          if (!habit) {
            habit = reviveOrMake(archivedHabits, h, p.training?.daysPerWeek);
            archivedHabits = archivedHabits.filter((x) => x.id !== habit.id);
            habits = [...habits, habit];
          } else if (h.goal || h.minutes) {
            // The plan says how much: that is the new goal.
            const asked = { ...habit, ...askedOf(h) };
            habits = habits.map((x) => (x === habit ? asked : x));
            habit = asked;
          }
          if (h.core && !isWeekly(habit)) coreIds.push(habit.id);
        }
        const have = new Set(s.quits.map((q) => nameKey(q.name)));
        const newQuits = p.quits
          .filter((q) => !have.has(nameKey(q.name)))
          .map(({ name, since, perDay }) => ({ id: uid(), name, startedAt: since && since < today ? parseDay(since).getTime() : Date.now(), bestMs: 0, resets: 0, ...(perDay ? { perDay } : {}) }));
        const next = {
          plan,
          yearPlan: isCustomPlan(s.plan) ? s.yearPlan : s.plan,
          // A second plan on the same day: undoing still goes back to what you had this morning.
          planUndo: s.planUndo?.day === today ? s.planUndo : {
            day: today,
            past: s.nutrition.past ?? null,
            plan: s.plan,
            yearPlan: s.yearPlan ?? null,
            goal: s.nutrition.goal,
            split: s.training.split ?? null,
            daysPerWeek: s.training.daysPerWeek ?? null,
            trainingSetup: { programs: s.training.programs ?? null, programId: s.training.programId ?? null, baseline: s.training.baseline ?? null },
            reminderTimes: s.reminders?.times ?? {},
            schedule: s.reminders?.schedule ?? null,
            guide: s.prefs?.guide ?? null,
            why: s.prefs?.why ?? null,
            moneyPlan: { budget: s.money.budget, income: s.money.income, subs: s.money.subs, goals: s.money.goals },
            alterName: s.alterName,
            habits: s.habits,
            archivedHabits: s.archivedHabits || [],
            program: s.program,
            quits: s.quits,
          },
          habits,
          archivedHabits,
          program: coreIds.length ? withCore(s.program, coreIds) : s.program,
          quits: [...s.quits, ...newQuits],
          nutrition: { ...s.nutrition, goal: { mode: 'plan' }, past: withPast(s) },
          training: planTraining(s.training, p.training),
          ...planExtras(s, p),
        };
        // What the plan brought, so undoing it takes only that.
        const had = new Set(planIds(s));
        next.planUndo = { ...next.planUndo, brought: [...(s.planUndo?.day === today ? s.planUndo.brought || [] : []), ...planIds({ ...s, ...next }).filter((id) => !had.has(id))] };
        return { ...next, completions: caughtUp({ ...s, ...next }, habits.filter((h) => !s.habits.includes(h))) };
      });
    },
    /** Puts back what the last imported plan replaced and takes out what it brought (offered on the day it was imported). What you did since stays. */
    undoPlan() {
      update((s) => {
        const u = s.planUndo;
        if (!u) return {};
        const known = new Set([...u.habits, ...u.archivedHabits].map((h) => h.id));
        // An import from before the app kept what it brought: everything new since.
        const had = new Set(planIds({ ...u, money: u.moneyPlan, training: u.trainingSetup }));
        const brought = new Set(u.brought ?? planIds(s).filter((id) => !had.has(id)));
        const mine = (list) => (list || []).filter((x) => !brought.has(x.id));
        const was = new Map([...u.habits, ...(u.trainingSetup?.programs || [])].map((x) => [x.id, x]));
        // A plan changes how much a habit you had asks for, and how many workouts a program has.
        const habits = mine(s.habits).map((h) => (was.has(h.id) ? { ...h, goal: undefined, minutes: undefined, ...askedOf(was.get(h.id)) } : h));
        const programs = mine(s.training.programs).map((x) => (was.has(x.id) ? { ...x, perWeek: was.get(x.id).perWeek } : x));
        const coreIds = (u.program.coreIds || []).filter((id) => habits.some((h) => h.id === id));
        const today = dayKey();
        return {
          // The habits it brought go, and what they ticked today with them.
          completions: { ...s.completions, [today]: (s.completions[today] || []).filter((id) => known.has(id) || !brought.has(id)) },
          plan: u.plan,
          yearPlan: u.yearPlan,
          planUndo: null,
          nutrition: { ...s.nutrition, goal: u.goal, past: u.past ?? null },
          training: {
            ...s.training,
            split: u.split ?? undefined,
            daysPerWeek: u.daysPerWeek ?? undefined,
            ...(u.trainingSetup ? { programs, programId: programs.some((x) => x.id === u.trainingSetup.programId) ? u.trainingSetup.programId : null, baseline: u.trainingSetup.baseline ?? undefined } : {}),
          },
          ...(u.reminderTimes ? { reminders: { ...s.reminders, times: u.reminderTimes, ...('schedule' in u ? { schedule: u.schedule ?? undefined } : {}) } } : {}),
          ...('guide' in u || 'why' in u ? { prefs: { ...s.prefs, ...('guide' in u ? { guide: u.guide } : {}), ...('why' in u ? { why: u.why } : {}) } } : {}),
          ...(u.moneyPlan ? { money: { ...s.money, budget: u.moneyPlan.budget, income: u.moneyPlan.income, subs: mine(s.money.subs), goals: mine(s.money.goals) } } : {}),
          ...(u.alterName ? { alterName: u.alterName } : {}),
          habits,
          archivedHabits: [...mine(s.archivedHabits), ...u.archivedHabits.filter((h) => brought.has(h.id))],
          program: coreIds.length === (u.program.coreIds || []).length ? u.program : withCore(u.program, coreIds),
          quits: mine(s.quits),
        };
      });
    },
    /** Back to the year plan, with today's starting numbers. Habits and quits stay as they are. */
    backToYearPlan() {
      update((s) => {
        if (!isCustomPlan(s.plan)) return {};
        const base = s.yearPlan || DEFAULT_PLAN;
        const keep = ['startWeight', 'startFatPct', 'heightCm', 'age', 'sex', 'maintenance', 'targetFatPct', 'heightGiven'];
        const plan = { ...base, ...Object.fromEntries(keep.filter((k) => s.plan[k] != null).map((k) => [k, s.plan[k]])) };
        const training = { ...s.training };
        delete training.split;
        delete training.daysPerWeek;
        return { plan, yearPlan: null, planUndo: null, training, nutrition: { ...s.nutrition, past: withPast(s) } };
      });
    },
    setPref(key, value) {
      update((s) => ({ prefs: { ...s.prefs, [key]: value } }));
    },

    // --- Money (no XP: see money.js)
    /** budget or income, in € a month (null clears it). */
    setMoney(key, value) {
      update((s) => ({ money: { ...s.money, [key]: value } }));
    },
    /** A spend, with an optional note (where) and src ('pay' when Apple Pay logged it). Returns its id. A no-spend day stays said: it shows again if this is undone. */
    addSpend(day, amount, cat, { note, src, acc } = {}) {
      const id = uid();
      const entry = { id, day, amount, cat, ...(note ? { note } : {}), ...(src ? { src } : {}), ...(acc ? { acc } : {}) };
      update((s) => ({ money: withEntries(s.money, 'log', [entry]) }));
      return id;
    },
    updateSpend(id, patch) {
      update((s) => ({ money: withChanged(s.money, 'log', id, patch) }));
    },
    deleteSpend(id) {
      update((s) => ({ money: withoutEntry(s.money, 'log', id) }));
    },
    /** Money that came to you: from a friend, for something sold. See transferNotes.js. Returns its id. */
    addGot(entry) {
      const id = uid();
      update((s) => ({ money: withEntries(s.money, 'got', [{ ...entry, id }]) }));
      return id;
    },
    updateGot(id, patch) {
      update((s) => ({ money: withChanged(s.money, 'got', id, patch) }));
    },
    deleteGot(id) {
      update((s) => ({ money: withoutEntry(s.money, 'got', id) }));
    },
    /** The account of a card, by the name Apple Pay gives it ('' for payments that name none). */
    setCard(card, acc) {
      update((s) => ({ money: withCard(s.money, card, acc) }));
    },
    /** An app that moves money (MB WAY), and the account it moves it from and to. null takes it out; what it moved stays. */
    setWay(app, patch) {
      update((s) => {
        const { ways } = s.money;
        if (!patch) return { money: { ...s.money, ways: ways.filter((w) => w.app !== app) } };
        const had = ways.some((w) => w.app === app);
        return { money: { ...s.money, ways: had ? ways.map((w) => (w.app === app ? { ...w, ...patch } : w)) : [...ways, { app, acc: null, ...patch }] } };
      });
    },
    /** "I spent nothing that day" (or not any more). */
    setNoSpend(day, on) {
      update((s) => ({ money: { ...s.money, noSpend: on ? { ...s.money.noSpend, [day]: true } : dropDay(s.money.noSpend, day) } }));
    },
    /** Days you forgot to log: about how much they came to, shared out evenly (0: nothing). Returns what undoes it. */
    fillDays(days, total) {
      const each = Math.floor((total * 100) / days.length) / 100;
      const entries = days
        .map((day, i) => ({ id: uid(), day, amount: i ? each : cents(total - each * (days.length - 1)), cat: 'other', note: 'Estimate', est: true }))
        .filter((e) => e.amount > 0);
      const free = Object.fromEntries(days.filter((day) => !entries.some((e) => e.day === day)).map((day) => [day, true]));
      update((s) => ({ money: { ...s.money, log: [...s.money.log, ...entries], noSpend: { ...s.money.noSpend, ...free } } }));
      return () =>
        update((s) => ({
          money: {
            ...s.money,
            log: s.money.log.filter((e) => !entries.some((x) => x.id === e.id)),
            noSpend: Object.keys(free).reduce(dropDay, s.money.noSpend),
          },
        }));
    },
    /** A fixed cost: { name, amount, …when it is charged }, see costDays.js. */
    addSub(sub, today = dayKey()) {
      update((s) => ({ money: { ...s.money, subs: [...s.money.subs, { ...sub, id: uid(), since: today }] } }));
    },
    /**
     * A new price counts from tomorrow: what it charged before stays as it was. Charged already this month, it waits
     * for the next, so moving the day too can't charge the month twice. Added today, it is only a mistake put right.
     * Paid every 2 weeks from now on instead of by the month is the same: a new start, today if it is paid today.
     */
    updateSub(id, change, today = dayKey()) {
      update((s) => {
        const old = s.money.subs.find((x) => x.id === id);
        if (!old) return {};
        const moved = movesCharges(old, change, today);
        const split = (change.amount !== old.amount || moved) && old.since !== today && hasCharged(old, today);
        const swap = (...subs) => ({ money: { ...s.money, subs: s.money.subs.flatMap((x) => (x.id !== id ? [x] : subs)) } });
        // Nothing charged yet: it only changes, and what it says now can't reach back to before today.
        if (!split) return swap({ ...change, id, since: !moved ? old.since : old.since > today ? nextDayKey(today) : today });
        const since = (day) => hasCharged({ ...old, since: maxDay(old.since, day) }, today);
        const fresh = { ...change, id: uid() };
        if (!moved && everyOf(old) === 'month' && since(`${today.slice(0, 7)}-01`)) return swap(endSub(old, today), { ...fresh, since: nextMonth(today) });
        if (nextCharge(change, today) === today && !since(today)) return swap({ ...old, until: today }, { ...fresh, since: today });
        return swap(endSub(old, today), { ...fresh, since: nextDayKey(today) });
      });
    },
    /** Cancelled: it stops charging, and what it charged stays in your history. One you only added today was a mistake, and goes whole. */
    deleteSub(id, today = dayKey()) {
      update((s) => {
        const { subs } = s.money;
        const isNew = (x) => x.since === today && !subs.some((o) => o.name === x.name && o.until === today);
        return { money: { ...s.money, subs: subs.flatMap((x) => (x.id !== id ? [x] : hasCharged(x, today) && !isNew(x) ? [endSub(x, today)] : [])) } };
      });
    },
    addGoal({ name, target, by }) {
      update((s) => ({ money: { ...s.money, goals: [...s.money.goals, { id: uid(), name, target, saved: 0, by: by || null }] } }));
    },
    /** Puts money in (or takes it out of, with a negative amount) a goal. */
    addToGoal(id, amount) {
      update((s) => ({
        money: { ...s.money, goals: s.money.goals.map((g) => (g.id === id ? { ...g, saved: Math.max(0, cents(g.saved + amount)) } : g)) },
      }));
    },
    /** Money kept by itself (quits, skipped wishes) goes to a goal, once. `quitId`: the quit it came from, when it was asked there. */
    moveKept(id, amount, quitId = null) {
      update((s) => ({
        quits: withUsed(s.quits, quitId, amount),
        money: {
          ...s.money,
          movedKept: cents((s.money.movedKept || 0) + amount),
          goals: s.money.goals.map((g) => (g.id === id ? { ...g, saved: cents(g.saved + amount), kept: cents((g.kept || 0) + amount) } : g)),
        },
      }));
    },
    /**
     * Something paid with the money a quit kept: it leaves the month's budget alone. `wish`: the id of the one it was on
     * your list. Returns what undoes it.
     */
    spendKept({ name, amount, wish = null, quitId, day = dayKey() }) {
      const id = uid();
      const mark = (wishes, done, doneDay) => (wish ? wishes.map((w) => (w.id === wish ? { ...w, done, doneDay } : w)) : wishes);
      update((s) => ({
        quits: withUsed(s.quits, quitId, amount),
        money: { ...s.money, movedKept: cents((s.money.movedKept || 0) + amount), treats: [...(s.money.treats || []), { id, day, name, amount }], wishes: mark(s.money.wishes, 'bought', day) },
      }));
      return () =>
        update((s) => ({
          quits: withUsed(s.quits, quitId, -amount),
          money: { ...s.money, movedKept: Math.max(0, cents((s.money.movedKept || 0) - amount)), treats: (s.money.treats || []).filter((t) => t.id !== id), wishes: mark(s.money.wishes, null, null) },
        }));
    },
    /** "No, keep it": it asks again once there is twice as much. */
    keepKept(quitId, amount) {
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, keepUp: amount } : q)) }));
    },
    /** What a quit had kept the last time it was on the screen: only what comes in after that comes up in gold. */
    seeKept(quitId, total) {
      update((s) => ({ quits: s.quits.map((q) => (q.id === quitId ? { ...q, seenKept: total } : q)) }));
    },
    updateGoal(id, { name, target, by }) {
      update((s) => ({ money: { ...s.money, goals: s.money.goals.map((g) => (g.id === id ? { ...g, name, target, by: by || null } : g)) } }));
    },
    /** The kept money in it can go to another goal, unless this one was reached: then it was spent on it. */
    deleteGoal(id) {
      update((s) => {
        const goal = s.money.goals.find((g) => g.id === id);
        const back = goal && goal.saved < goal.target ? Math.min(goal.kept || 0, goal.saved) : 0;
        return { money: { ...s.money, movedKept: Math.max(0, cents((s.money.movedKept || 0) - back)), goals: s.money.goals.filter((g) => g.id !== id) } };
      });
    },
    addWish({ name, price }, today = dayKey()) {
      update((s) => ({ money: { ...s.money, wishes: [...s.money.wishes, { id: uid(), name, price, added: today, done: null, doneDay: null }] } }));
    },
    /** Bought (logged as a spend that day) or skipped (counted as money kept). */
    resolveWish(id, done, day = dayKey()) {
      update((s) => {
        const wish = s.money.wishes.find((w) => w.id === id);
        if (!wish) return {};
        const wishes = s.money.wishes.map((w) => (w.id === id ? { ...w, done, doneDay: day } : w));
        const log = done === 'bought' ? [...s.money.log, { id: uid(), day, amount: wish.price, cat: guessCat(s, wish.name), note: wish.name, wish: id }] : s.money.log;
        return { money: { ...s.money, wishes, log } };
      });
    },
    /** Takes back a wish marked bought or skipped by mistake: it waits again, from the day it went in. */
    reopenWish(id) {
      update((s) => {
        const wishes = s.money.wishes.map((w) => (w.id === id ? { ...w, done: null, doneDay: null } : w));
        return {
          money: capMoved({ ...s, money: { ...s.money.log.filter((e) => e.wish === id).reduce((m, e) => withoutEntry(m, 'log', e.id), s.money), wishes } }),
        };
      });
    },
    deleteWish(id) {
      update((s) => {
        return { money: capMoved({ ...s, money: { ...s.money, wishes: s.money.wishes.filter((w) => w.id !== id) } }) };
      });
    },

    // --- The wallet (see wallet.js). Every change keeps today's total for the chart.
    /** Returns its id. */
    addAccount({ name, kind, value, app }, today = dayKey()) {
      const account = { id: uid(), name, kind, ...(app ? { app } : {}), value: cents(value), at: Date.now() };
      update((s) => ({ money: withWorth({ ...s.money, accounts: [...s.money.accounts, account] }, today, { quiet: true, before: walletTotal(s.money) }) }));
      return account.id;
    },
    /** A new value (or name) for an account you keep by hand. */
    updateAccount(id, { name, value }, today = dayKey()) {
      update((s) => ({
        money: withWorth(
          {
            ...s.money,
            accounts: s.money.accounts.map((a) =>
              a.id !== id ? a : { ...a, name: name ?? a.name, ...(value == null ? {} : { value: cents(value), at: Date.now() }) }
            ),
          },
          today
        ),
      }));
    },
    deleteAccount(id, today = dayKey()) {
      update((s) => ({ money: withWorth({ ...forgetAccount(s.money, id), accounts: s.money.accounts.filter((a) => a.id !== id) }, today, { quiet: true, before: walletTotal(s.money) }) }));
    },
    /** What an account read with a key says now (`kind`: 't212' or 'kraken'); the first time, it is added. */
    syncKeyed(kind, data, today = dayKey()) {
      update((s) => {
        const had = s.money.accounts.find((a) => a.kind === kind);
        const at = Date.now();
        // From a practice account to the real one isn't money you made, just like a new account isn't.
        const same = !!had && counts(had) === counts({ ...had, ...data });
        const accounts = had
          ? s.money.accounts.map((a) => (a === had ? { ...a, sample: undefined, ...data, at } : a))
          : [{ id: uid(), name: kindInfo(kind).label, kind, ...data, at }, ...s.money.accounts];
        return { money: withWorth({ ...s.money, accounts }, today, { quiet: !same, before: walletTotal(s.money) }) };
      });
    },
    /** Coins in the Tangem wallet (see cryptoData.js), followed or typed; the first ones add the account. */
    addCoins(source, prices, today = dayKey()) {
      update((s) => {
        const at = Date.now();
        const had = s.money.accounts.find((a) => a.kind === 'tangem');
        const next = { ...withSource(had || { id: uid(), name: 'Tangem', kind: 'tangem', prices: {}, sources: [] }, { ...source, id: uid() }, prices), at };
        const accounts = had ? s.money.accounts.map((a) => (a === had ? next : a)) : [...s.money.accounts, next];
        // Coins you had all along aren't money you made. A typed amount you change is.
        const quiet = !source.coin || !had?.sources.some((x) => x.coin === source.coin);
        return { money: withWorth({ ...s.money, accounts }, today, { quiet, before: walletTotal(s.money) }) };
      });
    },
    removeCoins(id, today = dayKey()) {
      update((s) => {
        const accounts = s.money.accounts.map((a) => (a.kind === 'tangem' ? withoutSource(a, id) : a)).filter((a) => a.kind !== 'tangem' || a.sources.length);
        return { money: withWorth({ ...s.money, accounts }, today, { quiet: true, before: walletTotal(s.money) }) };
      });
    },
    /** What the blockchains and the prices say now (see crypto.js). */
    syncCoins(checked, today = dayKey()) {
      update((s) => ({
        money: withWorth({ ...s.money, accounts: s.money.accounts.map((a) => (a.kind === 'tangem' ? { ...withChecked(a, checked), at: Date.now() } : a)) }, today),
      }));
    },
    markStep(step) {
      update((s) => ({ money: { ...s.money, stepSeen: Math.max(s.money.stepSeen || 0, step) } }));
    },
    /** An InBody result; one per day, a new one on the same day replaces it. */
    addInbody({ day, fatPct, weight }) {
      update((s) => ({
        body: { ...s.body, inbody: [...(s.body.inbody || []).filter((m) => m.day !== day), { day, fatPct, weight }] },
      }));
    },
    deleteInbody(day) {
      update((s) => ({ body: { ...s.body, inbody: (s.body.inbody || []).filter((m) => m.day !== day) } }));
    },
    /** Start this cycle's cut on a day (normally today). */
    startCut(day = dayKey()) {
      update((s) => ({ plan: withCutStart(s.plan, day) }));
    },
    /** Undo a cut started by mistake: back to building. */
    undoCut(day = dayKey()) {
      update((s) => {
        const cutStarts = { ...s.plan.cutStarts };
        delete cutStarts[cycleFor(s.plan, day).key];
        return { plan: { ...s.plan, cutStarts } };
      });
    },
    // ----- Training -----

    /** Start the session for a day: a workout of the program you follow, or an empty one (no dayId). */
    /** `logKg: false` is a quick workout: sets are only ticked (reps, no weight). `minutes`: short on time, see workoutToday.js. */
    startWorkout(day, dayId, logKg = true, minutes = null, startedAt = Date.now()) {
      update((s) => {
        const session = { ...todaysWorkout(s.training, activeProgram(s.training), dayId, minutes), startedAt, ...(logKg ? {} : { logKg: false }) };
        return { training: { ...s.training, sessions: { ...s.training.sessions, [day]: session } } };
      });
    },
    /** Switch a session between logging the weights and only ticking sets. */
    setWorkoutLogKg(day, logKg) {
      updateSession(day, (w) => {
        const next = { ...w };
        if (logKg) delete next.logKg;
        else next.logKg = false;
        return next;
      });
    },
    /** How many working sets an exercise of a workout of the program you follow has, from now on. */
    setPlannedSets(programId, dayId, name, sets) {
      update((s) => {
        const program = activeProgram(s.training);
        if (program.id !== programId || !(sets >= 1)) return {};
        const days = program.days.map((d) =>
          d.id !== dayId ? d : { ...d, exercises: d.exercises.map((e) => (e.name === name ? { ...e, sets: Math.min(10, sets) } : e)) }
        );
        const saved = { ...program, days };
        const programs = s.training.programs || [];
        const has = programs.some((p) => p.id === program.id);
        return {
          training: {
            ...s.training,
            programs: has ? programs.map((p) => (p.id === program.id ? saved : p)) : [...programs, saved],
            programId: program.id,
          },
        };
      });
    },
    /** Change a set (kg, reps, rir, type, done) of a session. */
    updateSet(day, exIndex, setIndex, patch) {
      updateSession(day, (w) => ({
        ...w,
        // Correcting an old workout doesn't make it last until now.
        ...(patch.done && (!w.finishedAt || w.goesOn) ? { lastAt: Date.now() } : {}),
        exercises: w.exercises.map((e, i) => (i === exIndex ? { ...e, sets: e.sets.map((x, j) => (j === setIndex ? { ...x, ...patch } : x)) } : e)),
      }));
    },
    /** A new empty row at the end of an exercise (or a warm-up row at the start). */
    addSetRow(day, exIndex, warmup = false) {
      updateExercise(day, exIndex, (e) => {
        const row = { kg: null, reps: null, done: false, ...(warmup ? { type: 'warmup' } : {}) };
        if (!warmup) return { ...e, sets: [...e.sets, row] };
        const firstWork = e.sets.findIndex((x) => x.type !== 'warmup');
        const at = firstWork < 0 ? e.sets.length : firstWork;
        return { ...e, sets: [...e.sets.slice(0, at), row, ...e.sets.slice(at)] };
      });
    },
    /** Suggested warm-up sets ({ kg, reps }) as rows before the working sets. */
    addWarmups(day, exIndex, rows) {
      updateExercise(day, exIndex, (e) => ({
        ...e,
        sets: [...rows.map((r) => ({ kg: r.kg, reps: r.reps, done: false, type: 'warmup' })), ...e.sets.filter((x) => !(x.type === 'warmup' && x.done === false))],
      }));
    },
    removeSet(day, exIndex, setIndex) {
      updateExercise(day, exIndex, (e) => ({ ...e, sets: e.sets.filter((_, j) => j !== setIndex) }));
    },
    /** A set just deleted goes back where it was. A finished workout has no rows still to do. */
    putBackSet(day, exIndex, setIndex, set) {
      const into = (e) => ({ ...e, sets: [...e.sets.slice(0, setIndex), set, ...e.sets.slice(setIndex)] });
      updateSession(day, (w) => (w.finished && set.done === false ? w : { ...w, exercises: w.exercises.map((e, i) => (i === exIndex ? into(e) : e)) }));
    },
    /** Add an exercise to a session, with empty rows for its sets. */
    addExercise(day, name, muscle) {
      update((s) => {
        const w = s.training.sessions[day];
        if (!w) return {};
        const info = exerciseInfo(name, s.training);
        const ex = withNote(s.training, newExercise(name, 3, [...info.reps], muscle || null));
        return {
          training: {
            ...withCustom(s.training, name, muscle),
            sessions: { ...s.training.sessions, [day]: { ...w, exercises: [...w.exercises, ex] } },
          },
        };
      });
    },
    /** Swap an exercise for another; its sets stay (as rows to fill in again if they were logged). */
    replaceExercise(day, exIndex, name, muscle) {
      update((s) => {
        const w = s.training.sessions[day];
        if (!w) return {};
        const info = exerciseInfo(name, s.training);
        const exercises = w.exercises.map((e, i) => {
          if (i !== exIndex) return e;
          const next = { ...e, name, reps: [...info.reps], sets: e.sets.map((x) => ({ kg: null, reps: null, done: false, ...(x.type ? { type: x.type } : {}) })) };
          if (muscle) next.muscle = muscle;
          else delete next.muscle;
          if (next.for === name) delete next.for;
          next.was = e.was ?? e.name;
          if (next.was === name) delete next.was;
          return withNote(s.training, next);
        });
        return {
          training: {
            ...withCustom(s.training, name, muscle),
            sessions: { ...s.training.sessions, [day]: { ...w, exercises } },
          },
        };
      });
    },
    /** Do an exercise earlier or later than planned, only today: a machine is taken, or free again. */
    moveExercise(day, exIndex, to) {
      updateSession(day, (w) => {
        const exercises = [...w.exercises];
        const [ex] = exercises.splice(exIndex, 1);
        exercises.splice(to, 0, { ...ex, moved: true });
        return { ...w, exercises };
      });
    },
    /** One standing in for another that hurts leaves that one out too: the program keeps it. */
    removeExercise(day, exIndex) {
      updateSession(day, (w) => {
        const planned = w.exercises[exIndex]?.for;
        return { ...w, exercises: w.exercises.filter((_, i) => i !== exIndex), ...(planned ? { spared: [...(w.spared || []), planned] } : {}) };
      });
    },
    /** An exercise just removed goes back where it was, sets and all. */
    putBackExercise(day, exIndex, ex) {
      updateSession(day, (w) => {
        const back = w.finished ? { ...ex, sets: ex.sets.filter((x) => x.done !== false) } : ex;
        return back.sets.length || !w.finished ? { ...w, exercises: [...w.exercises.slice(0, exIndex), back, ...w.exercises.slice(exIndex)] } : w;
      });
    },
    /** A swap taken back: `name` goes, also when it was moved since, and the one before it is there again, sets and all. */
    swapBack(day, exIndex, name, ex) {
      updateSession(day, (w) => {
        const back = w.finished ? { ...ex, sets: ex.sets.filter((x) => x.done !== false) } : ex;
        const at = w.exercises[exIndex]?.name === name ? exIndex : w.exercises.findIndex((e) => e.name === name);
        return { ...w, exercises: at < 0 ? [...w.exercises.slice(0, exIndex), back, ...w.exercises.slice(exIndex)] : w.exercises.map((e, i) => (i === at ? back : e)) };
      });
    },
    /** The note comes back every time you do that exercise ('' takes it away for good), see withNote. */
    setExerciseNote(day, exIndex, note) {
      updateExercise(day, exIndex, (e) => ({ ...e, note }));
    },
    /** The rest between sets of an exercise, from now on. */
    setRest(name, seconds) {
      update((s) => ({ training: { ...s.training, rests: { ...s.training.rests, [name]: seconds } } }));
    },
    /** "It hurts", said of an exercise in the workout of `day` (see workoutToday.js). */
    sayHurt(day, joint, name) {
      update((s) => ({ training: withHurt(s.training, activeProgram(s.training), day, joint, name) }));
    },
    /** Said by mistake: the hurts and the workout as they were. */
    takeBackHurt(day, hurts, session) {
      update((s) => ({ training: { ...s.training, hurts, sessions: session ? { ...s.training.sessions, [day]: session } : s.training.sessions } }));
    },
    /** Two weeks on, it still hurts: what loads it stays out until you say it's fine. */
    stillHurts(joint) {
      update((s) => ({ training: { ...s.training, hurts: { ...s.training.hurts, [joint]: { ...s.training.hurts?.[joint], physio: true } } } }));
    },
    endHurt(joint) {
      update((s) => ({ training: withoutHurt(s.training, joint) }));
    },
    /** The day for a workout you missed (see missed.js): its reminder comes that day. */
    setMakeup(day) {
      update((s) => ({ training: { ...s.training, makeup: day } }));
    },
    /** Finishing a workout ticks "Gym" on its day, even past midnight. `tickedOnly`: see closed() in training.js. */
    finishWorkout(day, options) {
      update((s) => {
        const w = s.training.sessions[day];
        if (!w) return {};
        const training = { ...s.training, sessions: { ...s.training.sessions, [day]: closed(w, options) } };
        return { training, completions: tickNamed(s, PLAN_HABITS.gym, day) };
      });
    },
    /** Milestones that had their party (see strength.js): each one only gets one, ever. */
    cheerLifts(milestones) {
      update((s) => ({ training: { ...s.training, cheered: withCheered(s.training.cheered, milestones) } }));
    },
    reopenWorkout(day) {
      updateSession(day, (w) => reopened(w));
    },
    deleteWorkout(day) {
      update((s) => {
        const { [day]: gone, ...sessions } = s.training.sessions;
        // Its tick goes with it, on the day it was done: after midnight that is still yesterday.
        const gym = gone?.finished || gone?.finishedAt ? s.habits.find((h) => nameKey(h.name) === nameKey(PLAN_HABITS.gym))?.id : null;
        const list = s.completions[day] || [];
        return { training: { ...s.training, sessions }, completions: list.includes(gym) ? { ...s.completions, [day]: list.filter((x) => x !== gym) } : s.completions };
      });
    },

    // Programs

    /** Follow a library program: a copy of it becomes yours (the copy you already have, if unchanged). */
    pickLibraryProgram(key) {
      update((s) => {
        const fresh = fromLibrary(key);
        if (!fresh) return {};
        const programs = s.training.programs || [];
        const same = programs.find((p) => p.from === key && JSON.stringify(p.days) === JSON.stringify(fresh.days));
        if (same) return { training: { ...s.training, programId: same.id } };
        return { training: { ...s.training, programs: [...programs, fresh], programId: fresh.id } };
      });
    },
    /** Save one of your programs (new or changed); `follow` makes it the one you follow. */
    saveProgram(program, follow = false) {
      update((s) => {
        const programs = s.training.programs || [];
        const has = programs.some((p) => p.id === program.id);
        let custom = s.training.custom;
        for (const d of program.days) for (const e of d.exercises) if (e.muscle) custom = withCustom({ custom }, e.name, e.muscle).custom;
        return {
          training: {
            ...s.training,
            custom,
            programs: has ? programs.map((p) => (p.id === program.id ? program : p)) : [...programs, program],
            programId: follow || !has && !s.training.programId ? program.id : s.training.programId,
          },
        };
      });
    },
    deleteProgram(id) {
      update((s) => {
        const programs = (s.training.programs || []).filter((p) => p.id !== id);
        const programId = s.training.programId === id ? programs[0]?.id ?? null : s.training.programId;
        return { training: { ...s.training, programs, programId } };
      });
    },
    /** Make a finished session's exercises and sets the workout's from now on. */
    saveSessionToProgram(day) {
      update((s) => {
        const w = s.training.sessions[day];
        const program = activeProgram(s.training);
        if (!w || w.program !== program.id) return {};
        const days = program.days.map((d) =>
          d.id !== w.day
            ? d
            : {
                ...d,
                exercises: meantExercises(d.exercises, w).map(({ name, ex: e }) => {
                  const old = d.exercises.find((x) => x.name === name);
                  if (!e) return old;
                  const sets = old?.sets ?? (e.sets.filter((x) => x.type !== 'warmup').length || e.planned || 3);
                  const ex = { name: e.name, sets, reps: e.reps || old?.reps || [...exerciseInfo(e.name, s.training).reps] };
                  if (e.muscle) ex.muscle = e.muscle;
                  return ex;
                }),
              }
        );
        const saved = { ...program, days };
        const programs = s.training.programs || [];
        const has = programs.some((p) => p.id === program.id);
        return {
          training: {
            ...s.training,
            programs: has ? programs.map((p) => (p.id === program.id ? saved : p)) : [...programs, saved],
            programId: program.id,
          },
        };
      });
    },
    // ----- Water -----

    /** `ml` more water (less, to undo). `elsewhere`: what Apple Health counted that day from other places, see water.js. */
    addWater(day, ml, elsewhere = 0) {
      update((s) => {
        const { water, completions } = addWater(s, day, ml, elsewhere);
        return water === s.water ? {} : { water, completions };
      });
    },
    // ----- Sleep -----

    /** Last night's sleep, saved on the day you woke up. One as long as its goal ticks Sleep, and the third good night in a row can bring bedtime nearer. */
    logSleep(day, entry) {
      update((s) => {
        const next = { ...s, sleep: { ...s.sleep, [day]: entry } };
        const enough = (night) => sleepMinutes(night) >= sleepGoal(s);
        return { sleep: next.sleep, reminders: stepBedtime(next), completions: goesBy(next, SLEEP_HABIT, day, enough(s.sleep?.[day]), enough(entry)) };
      });
    },
    /**
     * What Apple Health knew and the app didn't (see health.js): weigh-ins and nights by day, and today's
     * habits done by steps or water. Never replaces what you logged yourself; ticks the same habits as logging it.
     */
    importHealth({ weights = {}, scans = [], sleep = {}, ticks = [], workouts = [], exercise = [], firstExercise = false, days = [], today }) {
      update((s) => {
        const next = {
          ...s,
          body: {
            ...s.body,
            weights: { ...weights, ...s.body.weights },
            inbody: [...(s.body.inbody || []), ...scans.filter((m) => !(s.body.inbody || []).some((x) => x.day === m.day))],
          },
          sleep: { ...s.sleep, ...Object.fromEntries(Object.entries(sleep).filter(([d]) => !s.sleep?.[d] || s.sleep[d].from === 'health')) },
        };
        if (weights[today] != null) next.completions = autoComplete(next, PLAN_HABITS.weighIn, today);
        if (sleep[today] && sleepMinutes(next.sleep[today]) >= sleepGoal(s)) next.completions = autoComplete(next, SLEEP_HABIT, today);
        const list = next.completions[today] || [];
        const add = today === dayKey() ? ticks.filter((id) => !list.includes(id)) : [];
        let completions = add.length ? { ...next.completions, [today]: [...list, ...add] } : next.completions;
        const training = withWatch(s.training, workouts, days);
        const nutrition = withHealthExercise(s.nutrition, exercise, days, { first: firstExercise, kg: bodyKg(s) });
        // A workout asks for more food: what you ate may be just right now.
        const fed = { ...next, training, nutrition, completions };
        if (nutrition !== s.nutrition && macrosHit(fed.body.food[today], foodTargets(fed, today).protein, kcalGoal(fed, today))) completions = autoComplete(fed, MACROS_HABIT, today);
        return { body: next.body, sleep: next.sleep, training, nutrition, completions, reminders: stepBedtime({ ...next, reminders: followNights(next) }) };
      });
    },
    /** What was ticked or logged on the Apple Watch (see watchData.js): `change(state)` gives what is new. */
    applyWatch(change) {
      update(change);
    },
    /** What automations in the Shortcuts app did while the app was closed (see ShortcutsSync.ios.js), in the same way. */
    applyShortcuts(change) {
      update(change);
    },
    /** Minutes a day for all the apps you want less of together, from today on. */
    setScreenLimit(limit, today = dayKey()) {
      update((s) => ({ screen: { ...s.screen, limit, limits: { ...s.screen.limits, [today]: limit } } }));
    },
    /** Remembers the latest time the app was open in the small hours (automatic). */
    noteLateNight(day, hhmm) {
      update((s) => (s.lateNights?.[day] && s.lateNights[day] >= hhmm ? {} : { lateNights: { ...s.lateNights, [day]: hhmm } }));
    },
    tapBedtime(wakeDay, hhmm) {
      update((s) => ({ bedTaps: { ...s.bedTaps, [wakeDay]: hhmm } }));
    },
    /** Turn a minimum day on or off: today, or yesterday said afterwards (see roughYesterday). A second one in a week does nothing. */
    setBadDay(day, on) {
      update((s) => ({ badDays: withBadDay(s, day, on) }));
    },
    /** Missed days that take nothing away (`on`), or strikes again, from a day on. Settings says tomorrow, so a bad day can't be dodged at 23:50. */
    setGentle(on, from = dayKey(addDays(new Date(), 1))) {
      update((s) => ({ program: { ...s.program, xpRules: withGentle(s.program.xpRules, on, from) }, prefs: { ...s.prefs, gentleAsked: dayKey() } }));
    },
    markBackedUp() {
      update(() => ({ lastBackupAt: Date.now() }));
    },
    /** Replaces everything with a backup's state (brought up to date like any saved state). It throws, and changes nothing, if the backup is damaged. */
    restoreBackup(saved) {
      const next = migrate(saved);
      setState((s) => ({ ...next, demo: s?.demo })); // made-up data stays apart, see saved.js
    },
    setReminders(reminders) {
      update(() => ({ reminders }));
    },
    /** You are in a group of friends now (see boardApi.js). `sent`: the scores it got, as text. */
    enterBoard({ code, id, name, members }, sent) {
      update(() => ({ board: { code, id, name, members, sent, at: Date.now(), news: null } }));
    },
    syncBoard(code, members, sent, today = dayKey()) {
      update((s) => (s.board?.code === code ? { board: withMembers(s.board, members, sent, today, Date.now()) } : {}));
    },
    seenBoard() {
      update((s) => (s.board ? { board: { ...s.board, news: null } } : {}));
    },
    exitBoard() {
      update(() => ({ board: null }));
    },
    /** Everything goes, also what isn't in the state: the copies on this iPhone, the keys of Trading 212 and Kraken, and you in the leaderboard. */
    resetAll() {
      if (state?.demo) return setState({ ...makeDefaultState(), demo: state.demo }); // made-up data: yours stays, see saved.js
      forgetCopies();
      forgetT212();
      forgetKraken();
      if (state?.board) dropGroup(state.board.code).catch(() => {});
      setState(makeDefaultState());
    },
  };

  return <StoreContext.Provider value={{ state, ...actions }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}

/**
 * The store for a page. The ones behind (`later`) hear what changed a moment after the one you see: with all five open, a tick
 * drew all of them before it showed, twice the wait on a slow phone.
 */
export function PageStore({ later, children }) {
  const now = useStore();
  const behind = useDeferredValue(now);
  return <StoreContext.Provider value={later ? behind : now}>{children}</StoreContext.Provider>;
}
