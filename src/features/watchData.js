/**
 * What the Apple Watch shows (targets/watch), and what is done there. Nothing here talks to the watch:
 * see WatchSync.ios.js for that. The names must match Snapshot.swift.
 */
import { STAGES } from './alter';
import { dayKey } from './dates';
import { CATEGORIES } from './money';
import { fmt } from './planUi';
import { progression } from './progression';
import { habitParts, isWeekly, weeklyDoneDay } from './store';
import { habitGroups, moneyProps, todayProps } from './widgetData';

/** The day, already worded: the watch only draws it. No null or undefined in here. */
export function watchSnapshot(state, day) {
  const byId = new Map(state.habits.map((h) => [h.id, h]));
  const groups = habitGroups(state, day).map((g) => ({
    title: g.title,
    habits: g.habits.map((dot) => {
      const [id, part] = splitKey(dot.key);
      const habit = byId.get(id);
      const label = part && habitParts(habit)?.find((p) => p.key === part)?.label;
      return { key: dot.key, emoji: dot.emoji, name: label ? `${habit.name}, ${label}` : habit.name, done: dot.done, core: dot.core, weekly: habit.per === 'week' };
    }),
  }));
  const prog = progression(state, day);
  const stage = STAGES[prog.level - 1];
  const food = todayProps(state, day);
  const money = moneyProps(state, day);
  return {
    day,
    groups,
    alter: {
      name: state.alterName || 'Your alter',
      stage: stage.name,
      level: prog.level,
      part: prog.max ? 1 : Math.round((prog.into / prog.need) * 100) / 100,
      xp: prog.max ? `${fmt(prog.xp)} XP` : `${fmt(prog.need - prog.into)} XP to level ${prog.level + 1}`,
      color: stage.color,
      streak: prog.streak,
    },
    money: { title: money.title, figure: money.figure, caption: money.caption, over: money.over, categories: CATEGORIES.map(({ key, emoji, label }) => ({ key, emoji, label })) },
    food: { figure: food.figure, caption: food.caption, part: Math.min(1, Math.round(food.progress * 100) / 100) },
  };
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

/** The state after ticking, unticking or logging one thing on the watch. Doing the same one twice changes nothing. */
function after(state, a, today) {
  // Days to come and odd values are ignored.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.day) || a.day > today) return state;
  let { day } = a;
  if (a.type === 'spend') {
    const amount = Math.round(a.amount * 100) / 100;
    if (!(amount > 0 && amount <= 10000) || !a.id || state.money.log.some((e) => e.id === a.id)) return state;
    const cat = CATEGORIES.some((c) => c.key === a.cat) ? a.cat : 'other';
    const { [day]: _, ...noSpend } = state.money.noSpend;
    return { ...state, money: { ...state.money, log: [...state.money.log, { id: a.id, day, amount, cat, src: 'watch' }], noSpend } };
  }
  if (a.type !== 'habit' || typeof a.key !== 'string') return state;
  const [id, part] = splitKey(a.key);
  const habit = state.habits.find((h) => h.id === id);
  if (!habit) return state;
  // Done on another day this week: that is the tick to take back, and there's no need for a second one.
  if (isWeekly(habit)) day = weeklyDoneDay(state, id, day) || day;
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
  const { completions, parts, money } = actions.reduce((s, json) => after(s, parse(json), today), state);
  return { completions, parts, money };
}
