/**
 * What the Apple Watch shows (targets/watch), and what is done there. Nothing here talks to the watch:
 * see WatchSync.ios.js for that. The names must match Snapshot.swift.
 */
import { VOICES, linesFor } from './alterLines';
import { dayKey, parseDay, shiftDay } from './dates';
import { isCounted, weekOf } from './habitWeek';
import { CATEGORIES } from './money';
import { phaseFor } from './plan';
import { fmt } from './planUi';
import { progression } from './progression';
import { habitParts, isWeekly, weeklyDoneDay } from './store';
import { exerciseInfo, isDone, lastTime, sessionName, suggestion, warmupSets, weeksOff } from './training';
import { addWater, showsWater, waterOn, waterTarget } from './water';
import { alterLook, habitGroups, moneyProps, wornAlter } from './widgetData';

/**
 * The day, already worded: the watch only draws it. No null in here, and what isn't there is left out.
 * `day` is today and `gym` the day of the workout you're in (after midnight it can be yesterday); `rest` is the rest
 * running on the iPhone (liveRest.js); `counts` is what Apple Health has counted today
 * and `drankAt` when it last got some water.
 */
export function watchSnapshot(state, day, { gym = day, rest = null, counts, drankAt } = {}) {
  const byId = new Map(state.habits.map((h) => [h.id, h]));
  const habits = habitGroups(state, day).flatMap((g) =>
    g.habits.map((dot) => {
      const [id, part] = splitKey(dot.key);
      const habit = byId.get(id);
      const label = part && habitParts(habit)?.find((p) => p.key === part)?.label;
      // Done for the whole week, or not for today: the watch keeps it and never asks for it. One of several times is today's.
      const today = isCounted(habit) && dot.done && !weekOf(state, habit, day).met;
      return { key: dot.key, emoji: dot.emoji, name: label ? `${habit.name}, ${label}` : habit.name, done: dot.done, core: dot.core, weekly: isWeekly(habit) && !today, evening: g.title === 'Evening' };
    })
  );
  const prog = progression(state, day);
  const look = alterLook(state, day, day);
  const money = moneyProps(state, day);
  const workout = openWorkout(state, gym, rest);
  return {
    day,
    habits,
    alter: { ...voiceOf(state, day, prog.level), color: wornAlter(state, prog.level - 1).color, picture: look.figure, label: look.label },
    money: { title: money.over ? 'over today' : money.title.toLowerCase(), figure: money.figure, over: money.over, categories: spendChoices(state, day) },
    ...(showsWater(state, day, drankAt) ? { water: { ml: Math.round(waterOn(state, day, counts)), goal: waterTarget(state) } } : {}),
    ...(workout ? { workout } : {}),
  };
}

/** What the alter says while something is missing ({habit} is its name) and when nothing is. By day: the watch has no bedtime lines. */
function voiceOf(state, day, level) {
  const noon = parseDay(day);
  noon.setHours(12);
  const { todo, done } = VOICES[Math.max(0, Math.min(level, VOICES.length) - 1)];
  const { lines } = linesFor(state, noon, level);
  // On a rough day, or on vacation, it says the same whatever is missing.
  return lines === todo || lines === done ? { todo, done } : { todo: lines, done: lines };
}

const ROUND = [5, 10, 2, 20, 1, 50, 100]; // the ones that fit nearly every spend first
const USUAL = 3;
const CHOICES = 6;
const USUAL_DAYS = 120;

/** What you can spend on, the ones you use most first, each with six amounts: yours, then round ones that aren't nearly the same. */
function spendChoices(state, day) {
  const from = shiftDay(day, -USUAL_DAYS);
  const recent = state.money.log.filter((e) => e.day >= from && e.day <= day && e.amount > 0 && !e.wish && !e.est);
  return CATEGORIES.map(({ key, emoji, label }) => {
    const spends = recent.filter((e) => e.cat === key);
    const times = new Map();
    for (const { amount } of spends) times.set(amount, (times.get(amount) || 0) + 1);
    // Once is no habit.
    const usual = [...times].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([amount]) => amount);
    const amounts = usual.slice(0, USUAL);
    for (const amount of ROUND) {
      if (amounts.length < CHOICES && !amounts.some((x) => Math.abs(x - amount) <= amount * 0.12)) amounts.push(amount);
    }
    return { key, emoji, label, amounts: amounts.sort((a, b) => a - b), uses: spends.length };
  })
    .sort((a, b) => b.uses - a.uses)
    .map(({ uses: _, ...category }) => category);
}

const OPEN_FOR = 6 * 60 * 60 * 1000;

/** The workout you're in, as the sets still to do, so the watch can go on by itself with the iPhone in your pocket. */
function openWorkout(state, day, rest) {
  const session = state.training.sessions[day];
  if (!session || session.finished) return null;
  const rows = session.exercises.flatMap((ex, at) => setRows(state, day, ex).map((row) => ({ ...row, key: `${at}:${row.set}:${ex.name}`, ex: at })));
  // The exercise you're on: the one of the last set you ticked, if it has more.
  const last = rows.findLast((r) => r.done)?.ex ?? 0;
  return {
    day,
    title: sessionName(session),
    // Left open for longer than this, it was forgotten.
    until: (session.lastAt || session.startedAt || Date.now()) + OPEN_FOR,
    rest: rest?.endsAt || 0,
    at: rest ? Math.max(0, session.exercises.findIndex((e) => e.name === rest.next.name)) : last,
    done: rows.filter((r) => r.done).length,
    sets: rows.filter((r) => !r.done).map(({ done: _, kg, ...set }) => ({ ...set, load: kg > 0 ? `${fmt(kg)} kg` : '' })),
  };
}

/** An exercise's sets with the numbers the workout page shows for them in grey (see ExerciseCard in WorkoutLogger.js). */
function setRows(state, day, ex) {
  const { training } = state;
  const goal = state.nutrition?.goal;
  const cutting = goal?.mode === 'custom' ? goal.aim === 'lose' : !!goal && phaseFor(state.plan, day).key === 'cut';
  const info = exerciseInfo(ex.name, training, ex);
  const logKg = training.sessions[day].logKg !== false;
  const last = lastTime(training, ex.name, day, { withKg: logKg });
  const tip = suggestion(ex.name, last, info, { off: weeksOff(training, last, day), cutting });
  const works = ex.sets.filter((s) => s.type !== 'warmup');
  const warmups = warmupSets(ex.name, works.find((s) => s.kg > 0)?.kg ?? tip.kg, info);
  return ex.sets.map((set, j) => {
    const before = ex.sets.slice(0, j);
    const warm = set.type === 'warmup';
    const n = before.filter((x) => (x.type === 'warmup') === warm).length;
    const past = warm ? null : last?.baseline ? last.sets[0] : last?.sets[n];
    const prior = warm ? null : before.findLast((x) => x.type !== 'warmup' && x.kg != null);
    const kg = set.kg ?? (warm ? warmups[n]?.kg : (prior?.kg ?? tip.kg)) ?? null;
    const reps = set.reps || (warm ? (warmups[n]?.reps ?? 10) : tip.up ? info.reps[0] : (past?.reps ?? prior?.reps ?? tip.reps ?? info.reps[0]));
    return {
      set: j,
      name: ex.name,
      label: warm ? 'Warm-up' : `Set ${n + 1} of ${works.length}`,
      kg: logKg ? (kg ?? (info.equip === 'bodyweight' || info.secs ? 0 : null)) : null,
      reps,
      unit: info.secs ? 's' : 'reps',
      rest: warm ? 60 : info.rest,
      done: isDone(set),
    };
  });
}

function splitKey(key) {
  const at = key.lastIndexOf(':');
  return at < 0 ? [key, null] : [key.slice(0, at), key.slice(at + 1)];
}

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

export const actionId = (json) => String(parse(json).id ?? '');

/** The state after one thing done on the watch. Doing the same one twice changes nothing. */
function after(state, a, today) {
  // Days to come and odd values are ignored.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.day) || a.day > today) return state;
  if (a.type === 'spend') return withSpend(state, a);
  if (a.type === 'unspend') return { ...state, money: { ...state.money, log: state.money.log.filter((e) => !(e.id === a.of && e.src === 'watch')) } };
  if (a.type === 'set') return withSet(state, a);
  if (a.type === 'water') return withWater(state, a);
  if (a.type === 'habit' && typeof a.key === 'string') return withHabit(state, a);
  return state;
}

const SEEN = 40;

/** A glass, or one taken back. The same one could come twice if the app closed halfway, so the last ones are remembered. */
function withWater(state, a) {
  const seen = state.watchSeen || [];
  if (!a.id || seen.includes(a.id) || !(Math.abs(a.ml) <= 2000)) return state;
  return { ...addWater(state, a.day, a.ml), watchSeen: [...seen, a.id].slice(-SEEN) };
}

function withSpend(state, a) {
  const { day } = a;
  const amount = Math.round(a.amount * 100) / 100;
  if (!(amount > 0 && amount <= 10000) || !a.id || state.money.log.some((e) => e.id === a.id)) return state;
  const cat = CATEGORIES.some((c) => c.key === a.cat) ? a.cat : 'other';
  const { [day]: _, ...noSpend } = state.money.noSpend;
  return { ...state, money: { ...state.money, log: [...state.money.log, { id: a.id, day, amount, cat, src: 'watch' }], noSpend } };
}

/** Ticks a set of the open workout with the weight it showed and the reps you did, or takes that back. */
function withSet(state, a) {
  const session = state.training.sessions[a.day];
  if (!session || session.finished) return state;
  // Exercises can move before it gets here: then it's the one with that name.
  const at = session.exercises[a.ex]?.name === a.name ? a.ex : session.exercises.findIndex((e) => e.name === a.name);
  const set = session.exercises[at]?.sets[a.set];
  if (!set || isDone(set) === !!a.done) return state;
  const row = setRows(state, a.day, session.exercises[at])[a.set];
  const reps = a.reps >= 1 && a.reps <= 999 ? Math.round(a.reps) : row.reps;
  const patch = a.done ? { kg: row.kg, reps, done: true } : { done: false };
  const exercises = session.exercises.map((e, i) => (i === at ? { ...e, sets: e.sets.map((x, j) => (j === a.set ? { ...x, ...patch } : x)) } : e));
  const next = { ...session, exercises, ...(a.done ? { lastAt: Date.now() } : {}) };
  return { ...state, training: { ...state.training, sessions: { ...state.training.sessions, [a.day]: next } } };
}

function withHabit(state, a) {
  let { day } = a;
  const [id, part] = splitKey(a.key);
  const habit = state.habits.find((h) => h.id === id);
  if (!habit) return state;
  // Done on another day this week: that is the tick to take back, and there's no need for a second one.
  // One of several times a week has a tick of its own each day.
  if (isWeekly(habit) && !isCounted(habit)) day = weeklyDoneDay(state, id, day) || day;
  const list = state.completions[day] || [];
  const all = habitParts(habit)?.map((p) => p.key);
  let ticked = list.includes(id) ? all : state.parts?.[day]?.[id] || [];
  let done = !!a.done;
  if (all) {
    if (part && !all.includes(part)) return state;
    ticked = part ? all.filter((p) => (p === part ? done : ticked.includes(p))) : done ? all : [];
    done = ticked.length === all.length;
  }
  const others = list.filter((x) => x !== id);
  return {
    ...state,
    completions: { ...state.completions, [day]: done ? [...others, id] : others },
    ...(all ? { parts: { ...state.parts, [day]: { ...state.parts?.[day], [id]: ticked } } } : {}),
  };
}

/** What a list of actions from the watch (JSON, oldest first) changes in the state. */
export function withWatchActions(state, actions, today = dayKey()) {
  const { completions, parts, money, training, water, watchSeen } = actions.reduce((s, json) => after(s, parse(json), today), state);
  return { completions, parts, money, training, ...(watchSeen === state.watchSeen ? {} : { water, watchSeen }) };
}
