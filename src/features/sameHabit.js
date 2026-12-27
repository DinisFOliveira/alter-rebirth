import { ALL_HABITS, nameKey, presetFor } from './habitPresets';
import { minutesOf } from './habitTimers';

/**
 * One habit under two names: "10,000 steps" and "10k steps", "Read" and "Read 20 min". Having both asks for the same
 * thing twice, and what Health counts would tick them both.
 */
const UNITS = 'k|x|g|mg|kg|ml|cl|l|lit(?:er|re)s?|glass(?:es)?|km|min|mins|minutes?|h|hrs?|hours?|pages?|words?|times?|reps?|portions?';
const AMOUNT = new RegExp(`\\d[\\d.,]*\\s*\\+?\\s*(?:(?:${UNITS})\\b)?`, 'g');
const SMALL = new Set('a an the my your for of to in at on and with go do take eat drink get have hit reach finish daily day today every each goal target least'.split(' '));
const OTHER_WORDS = new Map(
  Object.entries({
    gym: ['workout', 'work out', 'training', 'train', 'strength training', 'weights', 'lift weights', 'lift', 'lifting'],
    steps: ['walk steps'],
    read: ['reading', 'read book', 'read books'],
    journal: ['journaling', 'write journal'],
    meditate: ['meditation'],
    stretch: ['stretching'],
    weigh: ['weigh myself', 'weight'],
    'log food': ['log meals', 'log calories', 'track food', 'track calories', 'count calories', 'food log', 'food diary'],
  }).flatMap(([key, names]) => names.map((n) => [n, key])),
);

/** What a habit is about: its name without how much, small words or signs. An old name of a ready-made one counts as its new one. */
export function sameKey(name) {
  const plain = nameKey(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const words = plain.replace(AMOUNT, ' ').replace(/[!-/:-@[-`{-~“”‘’…–—•]+/g, ' ').split(/\s+/).filter((w) => w && !SMALL.has(w));
  const key = words.join(' ') || plain.trim();
  return OTHER_WORDS.get(key) || key;
}

/** The habit in a list that a name is about, whatever it's called there. */
export const habitLike = (habits, name) => habits.find((h) => nameKey(h.name) === nameKey(name)) || habits.find((h) => sameKey(h.name) === sameKey(name));

let ready = null;
/** The ready-made habit a name is about, however you wrote it: "reading 20 min" is Read. Undefined for something else. */
export function readyMade(name) {
  ready ??= new Map(ALL_HABITS.map((h) => [sameKey(h[0]), h]));
  return presetFor(name) || ready.get(sameKey(name));
}

/** How much a habit asks for. Before goals had their own place, in its name: "10k steps" and "10,000 steps" both say 10000. */
const asks = (habit) => String(habit.goal || minutesOf(habit) || amounts(habit.name));
const amounts = (name) => [...name.matchAll(/(\d+(?:[.,\s]\d{3})+|\d+(?:[.,]\d+)?)\s*(k\b)?/gi)].map(([, n, k]) => (k ? parseFloat(n.replace(',', '.')) * 1000 : Number(n.replace(/[.,\s](?=\d{3})/g, '').replace(',', '.')))).join(' ');

/**
 * Two of your habits that are the same one, unless you said to keep both: { keep, drop, name }. The core one stays, or the
 * ready-made one; when both ask for as much, under the ready-made name.
 */
export function twins(state) {
  const seen = new Map();
  for (const habit of state.habits) {
    const key = sameKey(habit.name);
    const first = seen.get(key);
    if (!first) seen.set(key, habit);
    else if (!state.prefs?.bothKept?.includes(pairOf(first, habit))) {
      const core = state.program?.coreIds || [];
      const worth = (h) => (core.includes(h.id) ? 2 : 0) + (presetFor(h.name) ? 1 : 0);
      const [keep, drop] = worth(habit) > worth(first) ? [habit, first] : [first, habit];
      const known = presetFor(keep.name) ? keep : presetFor(drop.name) ? drop : keep;
      return { keep, drop, like: asks(first) === asks(habit) ? known : keep };
    }
  }
  return null;
}

/** How prefs.bothKept remembers two you want to keep. */
export const pairOf = (a, b) => [a.id, b.id].sort().join(' ');

const swap = (ids, keep, drop) => (ids?.includes(drop) ? [...ids.filter((id) => id !== drop && id !== keep), keep] : ids);
const eachDay = (days, fn) => Object.fromEntries(Object.entries(days || {}).map(([day, v]) => [day, fn(v)]));

/** What changes in the state when `drop` becomes `keep`: a day either of them was done is a day done. */
export function merged(s, { keep, drop, habit }) {
  const move = (byId) => {
    if (!byId || !(drop in byId)) return byId;
    const { [drop]: had, ...rest } = byId;
    return keep in rest ? rest : { ...rest, [keep]: had };
  };
  const now = (id) => (id === drop ? keep : id);
  const { promise, dropped, weekHabit } = s.prefs || {};
  const said = {
    ...(promise ? { promise: { ...promise, id: now(promise.id) } } : {}),
    ...(dropped ? { dropped: { ...dropped, ids: swap(dropped.ids, keep, drop) } } : {}),
    ...(weekHabit ? { weekHabit: { ...weekHabit, id: now(weekHabit.id) } } : {}),
  };
  const { [drop]: _, ...habitTimers } = s.habitTimers || {};
  const { [drop]: __, ...pauses } = s.pauses || {};
  const at = Math.min(...[keep, drop].map((id) => s.habits.findIndex((h) => h.id === id)));
  const habits = s.habits.filter((h) => h.id !== keep && h.id !== drop);
  habits.splice(at, 0, habit);
  return {
    habits,
    habitTimers,
    pauses,
    prefs: { ...s.prefs, ...said, nudges: move(s.prefs?.nudges) },
    completions: eachDay(s.completions, (ids) => swap(ids, keep, drop)),
    tickedAt: eachDay(s.tickedAt, move),
    badDays: eachDay(s.badDays, (v) => (v?.ids ? { ...v, ids: swap(v.ids, keep, drop) } : v)),
    program: { ...s.program, coreIds: swap(s.program.coreIds, keep, drop), coreHistory: s.program.coreHistory?.map((e) => ({ ...e, ids: swap(e.ids, keep, drop) })) },
  };
}
