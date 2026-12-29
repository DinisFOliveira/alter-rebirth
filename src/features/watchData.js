/**
 * What the Apple Watch shows (targets/watch), and what is done there. Nothing here talks to the watch:
 * see WatchSync.ios.js for that. The names must match Snapshot.swift.
 */
import { VOICES, isHeavy, linesFor } from './alterLines';
import { dayKey, parseDay, shiftDay } from './dates';
import { EXERCISES } from './exercises';
import { PLAN_HABITS, nameKey } from './habitPresets';
import { isCounted, weekOf } from './habitWeek';
import { FOCUS_RANGE, focusMinutes } from './life';
import { CATEGORIES, catInfo, daySummary } from './money';
import { usualAccount, withEntries, withoutEntry } from './payFrom';
import { phaseFor } from './plan';
import { progression } from './progression';
import { habitParts, isWeekly, timerFinished, timerStopped, weeklyDoneDay } from './store';
import { exerciseInfo, isDone, lastTime, sessionName, suggestion, warmupSets, weeksOff } from './training';
import { addWater, showsWater, waterOn, waterTarget } from './water';
import { isVacation } from './wellbeing';
import { alterLook, habitGroups, moneyProps, todayProps, wornAlter } from './widgetData';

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
  const workout = openWorkout(state, gym, rest);
  return {
    day,
    habits,
    alter: { ...voiceOf(state, day, prog.level), color: wornAlter(state, prog.level - 1).color, picture: look.figure, label: look.label },
    money: spending(state, day),
    ...(showsWater(state, day, drankAt) ? { water: { ml: Math.round(waterOn(state, day, counts)), goal: waterTarget(state) } } : {}),
    ...food(state, day),
    ...(workout ? { workout } : {}),
    ...lastWeight(state, day),
    focus: focusNow(state),
  };
}

/** The numbers of the Today widget, for who counts calories. Of the macros what you ate: how far that is, a bar says. */
function food(state, day) {
  const { figure, caption, progress, color, macros } = todayProps(state, day);
  if (!state.nutrition?.goal && !progress && figure === '0') return {};
  return { food: { figure, caption, part: progress, color, macros: macros.map(({ label, amount, progress: far, color: of }) => ({ label, amount: amount.split(' ')[0], part: far, color: of })) } };
}

const weighHabit = (state) => state.habits.find((h) => nameKey(h.name) === nameKey(PLAN_HABITS.weighIn));

/** "Weigh in" asks for its number there too. It starts from your last one, so a first weight is for the iPhone. */
function lastWeight(state, day) {
  const habit = weighHabit(state);
  const last = Object.keys(state.body.weights).filter((d) => d <= day).sort().at(-1);
  // `today`: you gave it already, and ticking the habit again doesn't need it twice.
  return habit && last ? { weigh: { key: habit.id, kg: state.body.weights[last], ...(last === day ? { today: true } : {}) } } : {};
}

/** The focus timer: how long yours is, and the one running (zeros without one). */
function focusNow(state) {
  const on = state.timer?.mode === 'focus' && state.timer.endsAt > Date.now();
  return { minutes: focusMinutes(state), from: on ? state.timer.startedAt : 0, ends: on ? state.timer.endsAt : 0 };
}

/** What the alter says while something is missing ({habit} is its name) and when nothing is. By day: the watch has no bedtime lines. */
function voiceOf(state, day, level) {
  const noon = parseDay(day);
  noon.setHours(12);
  const { todo, done } = VOICES[Math.max(0, Math.min(level, VOICES.length) - 1)];
  if (!isHeavy(state, day) && !isVacation(state, day)) return { todo, done };
  // On a rough day, or on vacation, it says the same whatever is missing.
  const { lines } = linesFor(state, noon, level);
  return { todo: lines, done: lines };
}

const toCents = (euros) => Math.round(euros * 100);

/** Money for the watch, in whole cents: today's spends, what today can still spend (only with a budget), and what to log again. */
function spending(state, day) {
  const { spent, left } = daySummary(state, day);
  const { title, figure, over } = moneyProps(state, day);
  return {
    // The watch app of builds 9 to 13 can't read the day without these three and the amounts of each category.
    title: over ? 'over today' : title.toLowerCase(),
    figure,
    over,
    categories: spendChoices(state, day),
    spent: toCents(spent),
    ...(left == null ? {} : { left: toCents(left) }),
    again: spendAgain(state, day),
  };
}

const AGAIN = 5;
const AGAIN_DAYS = 45;

/** Your last spends, each one once: the very last one, then the ones you repeat most. Not Apple Pay's: those log themselves, and would count twice. */
function spendAgain(state, day) {
  const from = shiftDay(day, -AGAIN_DAYS);
  const seen = new Map();
  for (const e of state.money.log) {
    if (e.day < from || e.day > day || !(e.amount > 0) || e.wish || e.est || e.src === 'pay') continue;
    const key = `${toCents(e.amount)}|${e.cat}|${(e.note || '').toLowerCase()}`;
    const was = seen.get(key);
    seen.set(key, { cents: toCents(e.amount), cat: catInfo(e.cat).key, note: e.note, n: (was?.n || 0) + 1, last: was && was.last > e.day ? was.last : e.day });
  }
  const all = [...seen.values()];
  const latest = all.reduce((a, b) => (a && a.last > b.last ? a : b), null);
  return all
    .sort((a, b) => (b === latest) - (a === latest) || b.n - a.n || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))
    .slice(0, AGAIN)
    .map(({ cents, cat, note }) => ({ cents, cat, emoji: catInfo(cat).emoji, label: note || catInfo(cat).label, ...(note ? { note } : {}) }));
}

const ROUND = [5, 10, 2, 20, 1, 50, 100]; // the ones that fit nearly every spend first
const USUAL = 3;
const CHOICES = 6;
const USUAL_DAYS = 120;

/** What you can spend on, in the iPhone's order, so each stays in its place. The six amounts are for the watch app of builds 9 to 13. */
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
    return { key, emoji, label, amounts: amounts.sort((a, b) => a - b) };
  });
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
    sets: rows.filter((r) => !r.done).map(({ done: _, kg, step, ...set }) => ({ ...set, load: kg > 0 ? `${twoDecimals(kg)} kg` : '', ...(kg > 0 || asksKg(session, kg) ? { kg: twoDecimals(kg || 0), step } : {}), ...(asksKg(session, kg) && maybeBare(state, set.name) ? { bare: true } : {}) })),
  };
}

const twoDecimals = (n) => Math.round(n * 100) / 100;

/** A set with a weight that nothing says yet: a first time. The watch asks for it, from 0. Without one to give (a pull-up) it is 0 here. */
const asksKg = (session, kg) => kg == null && session.logKg !== false;

/** Only you know if an exercise of your own has a weight at all, so its first time can also be done without one. */
const maybeBare = (state, name) => !!state.training.custom?.[name] && !EXERCISES[name];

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
      rest: warm ? 60 : (training.rests?.[ex.name] ?? info.rest),
      step: info.step || 2.5,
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
  if (a.type === 'unspend') return withoutSpend(state, a);
  if (a.type === 'set') return withSet(state, a);
  if (a.type === 'water') return withWater(state, a);
  if (a.type === 'focus') return withFocus(state, a);
  if (a.type === 'unfocus') return withoutFocus(state, a);
  if (a.type === 'weigh') return withWeight(state, a);
  if (a.type === 'unweigh') return withoutWeight(state, a);
  if (a.type === 'habit' && typeof a.key === 'string') return withHabit(state, a);
  return state;
}

const SEEN = 40;

/** A glass, or one taken back. The same one could come twice if the app closed halfway, so the last ones are remembered. */
function withWater(state, a) {
  const seen = state.watchSeen || [];
  if (!a.id || seen.includes(a.id) || !(Math.abs(a.ml) <= 2000)) return state;
  return { ...addWater(state, a.day, a.ml, 0, true), watchSeen: [...seen, a.id].slice(-SEEN) };
}

/** A focus started on the wrist. It can get here late, even after its end: then it is a block done. */
function withFocus(state, a) {
  const seen = state.watchSeen || [];
  const now = Date.now();
  const startedAt = Math.min(now, Math.round(a.at));
  const minutes = Math.round(a.minutes);
  if (!a.id || seen.includes(a.id) || !(startedAt > now - 7 * 24 * 60 * 60 * 1000) || !(minutes >= FOCUS_RANGE.min && minutes <= FOCUS_RANGE.max)) return state;
  // One that ran out with nobody there to see it counts first.
  const s = { ...state, ...(state.timer && state.timer.endsAt <= now ? timerFinished(state) : {}), watchSeen: [...seen, a.id].slice(-SEEN) };
  if (s.timer?.mode === 'focus') return s; // the one that is running goes on
  const next = { ...s, timer: { mode: 'focus', startedAt, endsAt: startedAt + minutes * 60 * 1000, by: 'watch' } };
  return next.timer.endsAt <= now ? { ...next, ...timerFinished(next) } : next;
}

/** Stopped on the wrist, wherever it was started. */
function withoutFocus(state, a) {
  const seen = state.watchSeen || [];
  if (state.timer?.mode === 'focus' && Math.abs(state.timer.startedAt - a.from) < 1500) return { ...state, ...timerStopped(state, Math.min(Date.now(), Math.round(a.at) || Date.now())) };
  // It can get here before the start, which then has to stay out.
  return !a.of || seen.includes(a.of) ? state : { ...state, watchSeen: [...seen, a.of].slice(-SEEN) };
}

const sameKg = (a, b) => a != null && Math.abs(a - b) < 0.05;

/** "Weigh in" with its number. */
function withWeight(state, a) {
  const kg = Math.round(a.kg * 10) / 10;
  if (!(kg >= 30 && kg <= 300) || !a.id || state.watchSeen?.includes(a.id)) return state;
  const next = { ...state, body: { ...state.body, weights: { ...state.body.weights, [a.day]: kg } } };
  const habit = weighHabit(state);
  return habit ? withHabit(next, { ...a, key: habit.id, done: true }) : next;
}

/** Undo on the watch. Like a spend's, it can get here first. */
function withoutWeight(state, a) {
  const { [a.day]: kg, ...weights } = state.body.weights;
  const seen = state.watchSeen || [];
  if (kg == null) return !a.of || seen.includes(a.of) ? state : { ...state, watchSeen: [...seen, a.of].slice(-SEEN) };
  if (!sameKg(kg, a.kg)) return state;
  const next = { ...state, body: { ...state.body, weights } };
  const habit = weighHabit(state);
  return habit ? withHabit(next, { ...a, key: habit.id, done: false }) : next;
}

function withSpend(state, a) {
  const { day } = a;
  // Whole cents. The watch app of builds 9 to 13 only sends `amount`, in euros.
  const cents = Number.isInteger(a.cents) ? a.cents : toCents(a.amount);
  if (!(cents > 0 && cents <= 1000000) || !a.id || state.money.log.some((e) => e.id === a.id) || state.watchSeen?.includes(a.id)) return state;
  const note = typeof a.note === 'string' ? a.note.trim().slice(0, 40) : '';
  const cat = CATEGORIES.some((c) => c.key === a.cat) ? a.cat : 'other';
  const { [day]: _, ...noSpend } = state.money.noSpend;
  const acc = usualAccount(state.money, note);
  const entry = { id: a.id, day, amount: cents / 100, cat, ...(note ? { note } : {}), src: 'watch', ...(acc ? { acc } : {}) };
  return { ...state, money: { ...withEntries(state.money, 'log', [entry]), noSpend } };
}

/** Undo on the watch. It can get here before the spend itself, which then has to stay out. */
function withoutSpend(state, a) {
  if (state.money.log.some((e) => e.id === a.of && e.src === 'watch')) return { ...state, money: withoutEntry(state.money, 'log', a.of) };
  const seen = state.watchSeen || [];
  return !a.of || seen.includes(a.of) || state.money.log.some((e) => e.id === a.of) ? state : { ...state, watchSeen: [...seen, a.of].slice(-SEEN) };
}

/** Ticks a set of the open workout with the weight and the reps you did, or takes that back. */
function withSet(state, a) {
  const session = state.training.sessions[a.day];
  if (!session || session.finished) return state;
  // Exercises can move before it gets here: then it's the one with that name.
  const at = session.exercises[a.ex]?.name === a.name ? a.ex : session.exercises.findIndex((e) => e.name === a.name);
  const set = session.exercises[at]?.sets[a.set];
  if (!set || isDone(set) === !!a.done) return state;
  const row = setRows(state, a.day, session.exercises[at])[a.set];
  const reps = a.reps >= 1 && a.reps <= 999 ? Math.round(a.reps) : row.reps;
  // Only where there is a weight to change, and the watch could change it.
  const asked = asksKg(session, row.kg);
  const bare = asked && a.kg === 0 && maybeBare(state, a.name);
  const kg = bare ? 0 : (row.kg > 0 || asked) && a.kg > 0 && a.kg <= 1000 ? twoDecimals(a.kg) : row.kg;
  const patch = a.done ? { kg, reps, done: true } : { done: false };
  const exercises = session.exercises.map((e, i) => (i === at ? { ...e, sets: e.sets.map((x, j) => (j === a.set ? { ...x, ...patch } : x)) } : e));
  // The iPhone can hear about it hours later: it was done when the watch says.
  const doneAt = a.at > (session.startedAt || 0) && a.at <= Date.now() ? Math.max(a.at, session.lastAt || 0) : Date.now();
  const next = { ...session, exercises, ...(a.done ? { lastAt: doneAt } : {}) };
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
  const next = actions.reduce((s, json) => after(s, parse(json), today), state);
  const { completions, parts, money, training, water, body, watchSeen } = next;
  const timed = Object.fromEntries(['timer', 'focus', 'focusTime', 'focusLeft', 'prefs'].filter((k) => next[k] !== state[k]).map((k) => [k, next[k]]));
  return { completions, parts, money, training, ...(watchSeen === state.watchSeen ? {} : { water, watchSeen }), ...(body === state.body ? {} : { body }), ...timed };
}
