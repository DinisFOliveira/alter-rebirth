/**
 * Apple Health. Reads weigh-ins, body fat, sleep and what today adds up to (steps, water, training, stretching,
 * mindfulness, daylight), with the workouts also in the day's exercise; saves food, water, weigh-ins, workouts and the mood of your reviews.
 *
 * The connection belongs to this iPhone, not to the app's data, so it has its own storage and is not
 * in the backups. Nothing read here leaves the phone.
 *
 * Only the installed iPhone app has the native part (modules/alter-health): not Expo Go, not the web.
 */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { dayKey } from './dates';
import { dayRange, foodToSave, lastCame, lastDays, moodToSave, nightsToAdd, reachedIds, scansToAdd, sleepByDay, todayCounts, weightsByDay, workoutToSave } from './healthData';
import { withHealthExercise } from './healthExercise';
import { bodyKg } from './nutrition';
import { read as readKey } from './saved';
import { showToast } from './toast';
import { withWatch } from './watchWorkout';

const KEY = 'alter-rebirth-health';
const WEIGHT_DAYS = 90;
const SLEEP_DAYS = 14;
const RECENT_DAYS = 14; // of what only counts today: enough to say when the last one came
const SAVE_DAYS = 30;
const TRIES = 3;
const OFFERS = 3;
const HOUR = 60 * 60 * 1000;

const EMPTY = {
  on: false,
  lastSync: null,
  error: null,
  counts: null, // what today adds up to, see todayCounts in healthData.js
  last: {}, // { kind: { at, text } }: the newest of each kind that came in, for Settings
  unread: [], // kinds it couldn't read the last time: something is wrong, unlike one that is empty
  denied: [], // what Health said it won't take from us: 'food', 'mood'... (about reading it never says)
  offers: { n: 0, day: null }, // how often it offered to connect, and when, see offerHealth
  ticked: null, // { day, ids }: habits Health has seen reach their goal, so unticking one sticks
  exercise: false, // the watch's workouts have been in the day's exercise since an earlier time
  scans: [], // days whose body fat was brought in, so one you delete doesn't come back
  seen: {}, // { day: kg } weigh-ins that came from Health: not saved back, and not brought back once deleted
  sent: { food: {}, water: {}, weight: {}, workout: {}, mood: {} }, // { day: what was last saved }
};

let info = EMPTY;
let loaded = null;
const listeners = new Set();

function set(patch) {
  info = { ...info, ...patch };
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(info)).catch(() => {});
}

function load() {
  // Not "disconnected" just because the iPhone is still locked: it waits (see saved.js).
  loaded ??= readKey(KEY)
    .then((raw) => {
      if (!raw) return;
      const saved = JSON.parse(raw);
      info = { ...EMPTY, ...saved, sent: { ...EMPTY.sent, ...saved.sent } };
      listeners.forEach((l) => l());
    })
    .catch(() => {});
  return loaded;
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The connection: { on, lastSync, error, counts, last, unread, denied }. */
export const useHealth = () => useSyncExternalStore(subscribe, () => info, () => info);

let native = null;
function health() {
  // On older Android phones it is an app of its own, which you may install meanwhile.
  if (!native) {
    const found = requireOptionalNativeModule('AlterHealth');
    native = found?.isAvailable() ? found : null;
  }
  return native;
}

/** True only where there is an Apple Health to connect to. */
export const healthAvailable = () => !!health();

const inWindow = (map, days) => Object.fromEntries(Object.entries(map).filter(([day]) => days.has(day)));

let asked = false;
/** An update of the app that reads or saves something new has to ask for it: iOS shows only what is new. Once per start. */
async function askForNew(h) {
  if (asked || AppState.currentState !== 'active') return;
  asked = true;
  if (await h.needsAsking()) await h.requestAuthorization();
}

/** Brings in what Health knows. `apply` puts it in the app (see importHealth in store.js). */
async function read(h, state, today, apply) {
  const now = Date.now();
  const since = (n) => dayRange(lastDays(today, n)[n - 1]).from;
  const start = dayRange(today).from;
  const first = !info.lastSync;
  // The first time the nights go as far back as the weigh-ins, so the charts have something to say.
  const sleepDays = first ? WEIGHT_DAYS : SLEEP_DAYS;

  // One kind that fails doesn't stop the others. All of them failing is Health being locked.
  let failed;
  const unread = [];
  const kinds = ['weight', 'fat', 'sleep', 'steps', 'water', 'workout', 'mindful', 'daylight'];
  const ask = (query, i) =>
    query.catch((e) => {
      failed = e;
      unread.push(kinds[i]);
      return null;
    });
  const [weights, fat, sleep, steps, water, workouts, mindful, daylight] = await Promise.all(
    [
      h.readWeights(since(WEIGHT_DAYS), now),
      h.readBodyFat(since(WEIGHT_DAYS), now),
      // A night starts the evening before.
      h.readSleep(since(sleepDays + 1), now),
      h.readSteps(start, now),
      h.readWater(since(RECENT_DAYS), now),
      h.readWorkouts(since(RECENT_DAYS), now),
      h.readMindful(since(RECENT_DAYS), now),
      h.readDaylight(start, now),
    ].map(ask)
  );
  if (![weights, fat, sleep, steps, water, workouts, mindful, daylight].some(Boolean)) throw failed;

  const byDay = weightsByDay(weights || []);
  const seen = inWindow(info.seen, new Set(lastDays(today, WEIGHT_DAYS)));
  const newWeights = {};
  for (const [day, kg] of Object.entries(byDay)) {
    const have = state.body.weights[day];
    if (have == null && seen[day] !== kg) newWeights[day] = kg;
    if (have == null || have === kg) seen[day] = kg;
  }
  const scans = scansToAdd(fat || [], {
    weights: { ...byDay, ...state.body.weights },
    inbody: state.body.inbody || [],
    seen: info.scans,
    from: state.plan.firstStart,
  });
  const nights = sleepByDay(sleep || []);
  const newSleep = nightsToAdd(nights, state.sleep, lastDays(today, sleepDays));
  // A workout from before midnight that is logged here counts for the day it began.
  const eve = state.training.sessions[lastDays(today, 2)[1]]?.startedAt;
  const todays = workouts && workouts.filter((w) => !(w.strength && eve && w.start < start && w.end > eve));
  const counts = todayCounts({ steps, water, workouts: todays, mindful, daylight }, { today, own: state.water?.[today], before: info.counts });
  const already = info.ticked?.day === today ? info.ticked.ids : [];
  const reached = reachedIds(state, counts);
  const done = state.completions[today] || [];
  const ticks = reached.filter((id) => !already.includes(id) && !done.includes(id));

  if (!info.on) return; // disconnected meanwhile
  set({
    seen,
    unread,
    scans: [...info.scans, ...scans.map((m) => m.day)],
    counts,
    last: { ...info.last, ...lastCame({ weights, fat, nights, steps, water, workouts, mindful, daylight }, today) },
    ticked: { day: today, ids: reached },
  });
  const [kilos, slept] = [Object.keys(newWeights).length, Object.keys(newSleep).length];
  // Also those of the last days: you may have finished here first, and only open the app again now.
  const timed = (workouts || []).filter((w) => w.strength);
  const recent = lastDays(today, RECENT_DAYS);
  const worn = withWatch(state.training, timed, recent) !== state.training;
  const moved = withHealthExercise(state.nutrition, workouts, recent, { first: !info.exercise, kg: bodyKg(state) }) !== state.nutrition;
  if (kilos || slept || scans.length || ticks.length || worn || moved)
    apply({ weights: newWeights, scans, sleep: newSleep, ticks, workouts: timed, exercise: workouts || [], firstExercise: !info.exercise, days: recent, today });
  if (workouts?.length && !info.exercise) set({ exercise: true });
  const many = (n, word) => n && `${n} ${word}${n === 1 ? '' : 's'}`;
  if (first && (kilos || slept)) showToast(`❤️ From Health: ${[many(kilos, 'weigh-in'), many(slept, 'night')].filter(Boolean).join(' and ')}`);
  else if (scans.length) showToast(`📏 ${scans[scans.length - 1].fatPct}% body fat, from Health. It's in your plan.`);
}

/** Saves the days that changed since last time. */
async function save(h, state, today) {
  const days = lastDays(today, SAVE_DAYS);
  // `write` answers false when you haven't allowed that kind in Health: then it's tried again next time.
  const each = async (kind, valueOf, write, clear) => {
    for (const day of days) {
      if (!info.on) return;
      const value = valueOf(day);
      if (value === undefined) continue; // not yet
      const now = value == null ? undefined : JSON.stringify(value);
      if (now === info.sent[kind][day]) continue;
      if (!(await (value == null ? clear(day) : write(day, value)))) return;
      const sent = inWindow(info.sent[kind], new Set(days));
      if (now) sent[day] = now;
      else delete sent[day];
      set({ sent: { ...info.sent, [kind]: sent } });
    }
  };
  const food = (day, f) => {
    const { from, to } = dayRange(day);
    return h.saveFood(day, from, to, f.kcal, f.protein, f.carbs, f.fat);
  };
  await each('food', (day) => foodToSave(state, day), food, (day) => food(day, { kcal: 0, protein: 0, carbs: 0, fat: 0 }));
  // One sample a day, at the time of the last glass.
  await each('water', (day) => state.water?.[day] || null, (day, ml) => h.saveWater(day, day === today ? Date.now() : dayRange(day).from + 12 * HOUR, ml), (day) => h.saveWater(day, 0, 0));
  await each(
    'weight',
    (day) => {
      const kg = state.body.weights[day];
      return kg == null || info.seen[day] === kg ? null : kg;
    },
    // Today's is saved as now; an older one as that morning.
    (day, kg) => h.saveWeight(day, day === today ? Date.now() : dayRange(day).from + 8 * HOUR, kg),
    (day) => h.saveWeight(day, 0, 0)
  );
  await each('workout', (day) => workoutToSave(state, day), (day, w) => h.saveWorkout(day, w.from, w.to, w.name), (day) => h.deleteWorkout(day));
  // Today's is saved as now; an older one as that evening.
  await each('mood', (day) => moodToSave(state, day), (day, v) => h.saveMood(day, day === today ? Date.now() : dayRange(day).from + 21 * HOUR, v), (day) => h.deleteMood(day));
}

let running = null;
let next = null;
const moment = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads and saves. One at a time: a call during a sync runs once more after it, with the newest state. */
export function syncHealth(state, apply) {
  next = { state, apply };
  running ??= (async () => {
    await load();
    const h = health();
    let tries = 0;
    while (next && h && info.on) {
      const job = next;
      next = null;
      const today = dayKey();
      try {
        await askForNew(h);
        await read(h, job.state, today, job.apply);
        await save(h, job.state, today);
        if (info.on) set({ lastSync: Date.now(), error: null, denied: h.savesDenied() });
      } catch (e) {
        tries += 1;
        if (tries >= TRIES) set({ error: String(e?.message || e) });
        else {
          // Health is locked together with the iPhone, and opens a moment after it.
          await moment(2000);
          next ??= job;
        }
      }
    }
    next = null;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Asks for permission (iOS shows its own sheet once) and turns the connection on. */
export async function connectHealth() {
  await load();
  await health()?.requestAuthorization();
  // Everything is saved again (you may have cleared Health), and what you took away meanwhile goes too.
  const stale = (map) => Object.fromEntries(Object.keys(map).map((day) => [day, '']));
  const sent = Object.fromEntries(Object.entries(info.sent).map(([kind, map]) => [kind, stale(map)]));
  set({ on: true, lastSync: null, error: null, sent });
}

/** Stops syncing. What is already in Health stays there. `forget` starts over, for when the app's data is erased. */
export async function disconnectHealth({ forget = false } = {}) {
  await load();
  set(forget ? EMPTY : { on: false, counts: null, last: {}, error: null, offers: { n: OFFERS, day: null } });
}

/** Offers to connect (see handmade in healthData.js). Once a day at most, three times in all, and never after you disconnect. */
export async function offerHealth(text) {
  await load();
  const { n, day } = info.offers;
  if (info.on || n >= OFFERS || day === dayKey()) return;
  set({ offers: { n: n + 1, day: dayKey() } });
  showToast(`❤️ ${text}`, { label: 'Connect', onPress: () => connectHealth().catch(() => {}) });
}

/** Calls back when a workout comes into Health with the app open: you just ended it on the watch. */
export function onWorkout(run) {
  const sub = health()?.addListener('onWorkout', run);
  return () => sub?.remove();
}

/** Calls back when the app opens and every time it comes to the front. */
export function onAppFront(run) {
  load().then(run);
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') run();
  });
  return () => sub.remove();
}
