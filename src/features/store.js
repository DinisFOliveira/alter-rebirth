import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, dayKey } from './dates';
import { coreHabitIds, programStatus } from './program';
import { HABIT_GROUPS, nameKey } from './habitPresets';
import { REVIEW_XP, isReviewed } from './review';

export { addDays, dayKey };

const STORAGE_KEY = 'alter-rebirth-state-v2';
const DEFAULT_HABIT_XP = 10;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function makeDefaultState() {
  const habit = (name, emoji, stat) => ({ id: uid(), name, emoji, stat, xp: DEFAULT_HABIT_XP });
  return {
    habits: [
      habit('Drink 2L of water', '💧', 'body'),
      habit('Workout', '💪', 'body'),
      habit('Read 10 pages', '📚', 'mind'),
      habit('Meditate 10 min', '🧘', 'spirit'),
      habit('No phone first hour', '📵', 'discipline'),
    ],
    completions: {}, // { 'YYYY-MM-DD': [habitId, ...] }
    quits: [], // [{ id, name, startedAt, bestMs, resets }]
    journal: {}, // daily reviews: { 'YYYY-MM-DD': entry } (see review.js)
    alterName: 'Your Alter',
    seenStage: 0, // highest evolution stage the user has already been shown
    onboarded: false,
    program: null, // { startDay: 'YYYY-MM-DD', coreIds: [habitId], hardMode: bool }
    xpBank: 0, // bonus minus penalties carried over from finished/restarted runs
  };
}

// Habits saved before attributes existed get one guessed from their emoji.
const STAT_BY_EMOJI = {
  '💧': 'body', '💪': 'body', '🏃': 'body', '🥗': 'body', '😴': 'body',
  '📚': 'mind', '✍️': 'mind', '🎯': 'mind',
  '🧘': 'spirit', '🙏': 'spirit',
};
function migrate(state) {
  let habits = state.habits.map((h) => (h.stat ? h : { ...h, stat: STAT_BY_EMOJI[h.emoji] || 'discipline' }));
  let presetsAdded = state.presetsAdded;
  // One time, for people who set up before the habit library: add every library habit they don't have yet.
  if (state.onboarded && !presetsAdded) {
    const have = new Set(habits.map((h) => nameKey(h.name)));
    const fresh = HABIT_GROUPS.flatMap((g) => g.habits)
      .filter(([name]) => !have.has(nameKey(name)))
      .map(([name, emoji, stat]) => ({ id: uid(), name, emoji, stat, xp: DEFAULT_HABIT_XP }));
    habits = [...habits, ...fresh];
    presetsAdded = true;
  }
  return { ...state, habits, presetsAdded };
}

// ---------- Derived values ----------

export function computeXp(state) {
  const xpById = Object.fromEntries(state.habits.map((h) => [h.id, h.xp]));
  let xp = 0;
  for (const ids of Object.values(state.completions)) {
    for (const id of ids) xp += xpById[id] ?? DEFAULT_HABIT_XP;
  }
  for (const entry of Object.values(state.journal)) {
    if (isReviewed(entry)) xp += REVIEW_XP;
  }
  const run = programStatus(state);
  if (run) xp += run.bonusXp - run.penaltyXp;
  xp += state.xpBank || 0;
  return Math.max(0, xp);
}

const RANKS = ['Beginner', 'Apprentice', 'Committed', 'Disciplined', 'Focused', 'Relentless', 'Unstoppable', 'Master', 'Legend'];

export function levelInfo(xp) {
  let level = 1;
  let need = 100;
  let into = xp;
  while (into >= need) {
    into -= need;
    level += 1;
    need = 100 + (level - 1) * 50;
  }
  const rank = RANKS[Math.min(Math.floor((level - 1) / 2), RANKS.length - 1)];
  return { level, into, need, rank };
}

/** Consecutive days the habit was done, ending today (or yesterday if today isn't done yet). */
export function habitStreak(state, habitId) {
  const done = (k) => (state.completions[k] || []).includes(habitId);
  let d = new Date();
  if (!done(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (done(dayKey(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

/** Consecutive days with at least one habit completed. */
export function activeStreak(state) {
  const active = (k) => (state.completions[k] || []).length > 0;
  let d = new Date();
  if (!active(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (active(dayKey(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

// ---------- Provider ----------

/** @type {React.Context<any>} */
const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => setState(raw ? migrate({ ...makeDefaultState(), ...JSON.parse(raw) }) : makeDefaultState()))
      .catch(() => setState(makeDefaultState()));
  }, []);

  useEffect(() => {
    if (state) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const update = (fn) => setState((s) => ({ ...s, ...fn(s) }));

  const actions = {
    toggleHabit(habitId, day = dayKey()) {
      update((s) => {
        const list = s.completions[day] || [];
        const next = list.includes(habitId) ? list.filter((id) => id !== habitId) : [...list, habitId];
        return { completions: { ...s.completions, [day]: next } };
      });
    },
    addHabit(name, emoji, stat = 'discipline') {
      update((s) => ({ habits: [...s.habits, { id: uid(), name, emoji, stat, xp: DEFAULT_HABIT_XP }] }));
    },
    /** Add several habits at once ([{ name, emoji, stat }]), skipping names that already exist. */
    addHabits(list) {
      update((s) => {
        const have = new Set(s.habits.map((h) => h.name.trim().toLowerCase()));
        const fresh = list
          .filter((h) => !have.has(h.name.trim().toLowerCase()))
          .map((h) => ({ id: uid(), name: h.name, emoji: h.emoji, stat: h.stat || 'discipline', xp: DEFAULT_HABIT_XP }));
        return { habits: [...s.habits, ...fresh] };
      });
    },
    updateHabit(habitId, changes) {
      update((s) => ({ habits: s.habits.map((h) => (h.id === habitId ? { ...h, ...changes } : h)) }));
    },
    setAlterName(alterName) {
      update(() => ({ alterName }));
    },
    markStageSeen(seenStage) {
      update(() => ({ seenStage }));
    },
    deleteHabit(habitId) {
      // Past completions are kept so earned XP is not lost.
      update((s) => ({ habits: s.habits.filter((h) => h.id !== habitId) }));
    },
    addQuit(name) {
      update((s) => ({ quits: [...s.quits, { id: uid(), name, startedAt: Date.now(), bestMs: 0, resets: 0 }] }));
    },
    resetQuit(quitId) {
      update((s) => ({
        quits: s.quits.map((q) => {
          if (q.id !== quitId) return q;
          const run = Date.now() - q.startedAt;
          return { ...q, startedAt: Date.now(), bestMs: Math.max(q.bestMs, run), resets: q.resets + 1 };
        }),
      }));
    },
    deleteQuit(quitId) {
      update((s) => ({ quits: s.quits.filter((q) => q.id !== quitId) }));
    },
    saveJournal(day, entry) {
      update((s) => ({ journal: { ...s.journal, [day]: entry } }));
    },
    /**
     * Finish the onboarding survey: install the chosen habits and start the 66-day run.
     * New users get exactly the chosen habits; users with history keep theirs and gain the new ones.
     */
    completeOnboarding({ alterName, habits: chosen, hardMode }) {
      update((s) => {
        const hasHistory = Object.values(s.completions).some((ids) => ids.length > 0);
        const fresh = chosen.map((h) => ({ id: uid(), ...h, xp: DEFAULT_HABIT_XP }));
        let habits = fresh;
        if (hasHistory) {
          const have = new Set(s.habits.map((h) => h.name.toLowerCase()));
          habits = [...s.habits, ...fresh.filter((h) => !have.has(h.name.toLowerCase()))];
        }
        const chosenNames = new Set(chosen.map((h) => h.name.toLowerCase()));
        return {
          habits,
          alterName: alterName || s.alterName,
          onboarded: true,
          presetsAdded: true, // new users pick from the library themselves
          program: {
            startDay: dayKey(),
            coreIds: habits.filter((h) => chosenNames.has(h.name.toLowerCase())).map((h) => h.id),
            hardMode: !!hardMode,
          },
        };
      });
    },
    /** Start a new 66-day run (after finishing, failing, or by choice). Earned bonus XP is kept. */
    restartProgram(hardMode) {
      update((s) => {
        const run = programStatus(s);
        return {
          xpBank: (s.xpBank || 0) + (run ? run.bonusXp - run.penaltyXp : 0),
          program: {
            startDay: dayKey(),
            coreIds: s.program ? coreHabitIds(s) : s.habits.map((h) => h.id),
            hardMode: hardMode ?? !!s.program?.hardMode,
          },
        };
      });
    },
    resetAll() {
      setState(makeDefaultState());
    },
  };

  return <StoreContext.Provider value={{ state, ...actions }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
