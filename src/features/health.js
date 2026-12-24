/**
 * Apple Health. Reads weigh-ins, body fat, sleep and what today adds up to (steps, water, training, mindfulness,
 * daylight); saves food, weigh-ins, workouts and the mood of your reviews.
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
import { countedDone, dayRange, foodToSave, moodToSave, lastDays, scansToAdd, sleepByDay, weightsByDay, workoutToSave } from './healthData';
import { read as readKey } from './saved';
import { showToast } from './toast';

const KEY = 'alter-rebirth-health';
const WEIGHT_DAYS = 90;
const SLEEP_DAYS = 14;
const SAVE_DAYS = 30;

const EMPTY = {
  on: false,
  lastSync: null,
  error: null,
  counts: null, // { day, steps, water, strength, cardio, mindful, daylight }: today's, water in ml and the rest in minutes
  ticked: null, // { day, ids }: habits ticked from the counts, so unticking one sticks
  scans: [], // days whose body fat was brought in, so one you delete doesn't come back
  seen: {}, // { day: kg } weigh-ins that came from Health: not saved back, and not brought back once deleted
  sent: { food: {}, weight: {}, workout: {}, mood: {} }, // { day: what was last saved }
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

/** The connection: { on, lastSync, error, counts }. */
export const useHealth = () => useSyncExternalStore(subscribe, () => info, () => info);

let native; // undefined until first asked for
function health() {
  if (native === undefined) {
    const found = requireOptionalNativeModule('AlterHealth');
    native = found?.isAvailable() ? found : null;
  }
  return native;
}

/** True only where there is an Apple Health to connect to. */
export const healthAvailable = () => !!health();

const inWindow = (map, days) => Object.fromEntries(Object.entries(map).filter(([day]) => days.has(day)));

/** Brings in what Health knows. `apply` puts it in the app (see importHealth in store.js). */
async function read(h, state, today, apply) {
  const now = Date.now();
  const since = (n) => dayRange(lastDays(today, n)[n - 1]).from;
  const start = dayRange(today).from;
  const [weights, fat, sleep, steps, water, trained, mindful, daylight] = await Promise.all([
    h.readWeights(since(WEIGHT_DAYS), now).then(weightsByDay),
    h.readBodyFat(since(WEIGHT_DAYS), now),
    // A night starts the evening before.
    h.readSleep(since(SLEEP_DAYS + 1), now).then(sleepByDay),
    h.readSteps(start, now),
    h.readWater(start, now),
    h.readWorkouts(start, now),
    h.readMindful(start, now),
    h.readDaylight(start, now),
  ]);

  const seen = inWindow(info.seen, new Set(lastDays(today, WEIGHT_DAYS)));
  const newWeights = {};
  for (const [day, kg] of Object.entries(weights)) {
    const have = state.body.weights[day];
    if (have == null && seen[day] !== kg) newWeights[day] = kg;
    if (have == null || have === kg) seen[day] = kg;
  }
  const scans = scansToAdd(fat, {
    weights: { ...weights, ...state.body.weights },
    inbody: state.body.inbody || [],
    seen: info.scans,
    from: state.plan.firstStart,
  });
  const newSleep = {};
  for (const [day, night] of Object.entries(sleep)) {
    const have = state.sleep?.[day];
    if (!have || (have.from === 'health' && (have.bed !== night.bed || have.wake !== night.wake))) newSleep[day] = night;
  }
  const already = info.ticked?.day === today ? info.ticked.ids : [];
  const counts = {
    day: today,
    steps: Math.round(steps),
    water: Math.round(water),
    strength: Math.round(trained.strength),
    cardio: Math.round(trained.cardio),
    mindful: Math.round(mindful),
    daylight: Math.round(daylight),
  };
  const ticks = countedDone(state, today, counts).filter((id) => !already.includes(id));

  if (!info.on) return; // disconnected meanwhile
  set({ seen, scans: [...info.scans, ...scans.map((m) => m.day)], counts, ticked: { day: today, ids: [...already, ...ticks] } });
  if (Object.keys(newWeights).length || Object.keys(newSleep).length || scans.length || ticks.length) {
    apply({ weights: newWeights, scans, sleep: newSleep, ticks, today });
  }
  if (scans.length) showToast(`📏 ${scans[scans.length - 1].fatPct}% body fat, from Health. It's in your plan.`);
}

/** Saves the days that changed since last time. */
async function save(h, state, today) {
  const days = lastDays(today, SAVE_DAYS);
  // `write` answers false when you haven't allowed that kind in Health: then it's tried again next time.
  const each = async (kind, valueOf, write, clear) => {
    for (const day of days) {
      if (!info.on) return;
      const value = valueOf(day);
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
  await each(
    'weight',
    (day) => {
      const kg = state.body.weights[day];
      return kg == null || info.seen[day] === kg ? null : kg;
    },
    // Today's is saved as now; an older one as that morning.
    (day, kg) => h.saveWeight(day, day === today ? Date.now() : dayRange(day).from + 8 * 60 * 60 * 1000, kg),
    (day) => h.saveWeight(day, 0, 0)
  );
  await each('workout', (day) => workoutToSave(state, day), (day, w) => h.saveWorkout(day, w.from, w.to, w.name), (day) => h.deleteWorkout(day));
  // Today's is saved as now; an older one as that evening.
  await each('mood', (day) => moodToSave(state, day), (day, v) => h.saveMood(day, day === today ? Date.now() : dayRange(day).from + 21 * 60 * 60 * 1000, v), (day) => h.deleteMood(day));
}

let running = null;
let next = null;

/** Reads and saves. One at a time: a call during a sync runs once more after it, with the newest state. */
export function syncHealth(state, apply) {
  next = { state, apply };
  running ??= (async () => {
    await load();
    const h = health();
    while (next && h && info.on) {
      const job = next;
      next = null;
      const today = dayKey();
      try {
        // Health is locked together with the iPhone; coming back to the app tries again.
        await read(h, job.state, today, job.apply);
        await save(h, job.state, today);
        set({ lastSync: Date.now(), error: null });
      } catch (e) {
        set({ error: String(e?.message || e) });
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
  const { food, weight, workout, mood } = info.sent;
  set({ on: true, lastSync: null, error: null, sent: { food: stale(food), weight: stale(weight), workout: stale(workout), mood: stale(mood) } });
}

/** Stops syncing. What is already in Health stays there. `forget` starts over, for when the app's data is erased. */
export async function disconnectHealth({ forget = false } = {}) {
  await load();
  set(forget ? EMPTY : { on: false, counts: null, error: null });
}

/** Calls back when the app opens and every time it comes to the front. */
export function onAppFront(run) {
  load().then(run);
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') run();
  });
  return () => sub.remove();
}
