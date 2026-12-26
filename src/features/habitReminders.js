/**
 * When a habit reminds you of itself (pure logic; what goes out is in remindersConfig.js). Each one has a way:
 *
 *   'auto'    once you did it a few times in a row at about the same hour (hourOf in tickTimes.js): a little after that hour,
 *             and only if it is still open. So most days: nothing.
 *   'HH:MM'   at the time you picked, which nothing moves.
 *   'off'     never.
 *
 * state.prefs.nudges = { habitId: way } has what you chose. Until you do, your core habits are automatic and the others off.
 */
import { fromMin, shiftTime, toMin } from './clock';
import { shiftDay } from './dates';
import { isAvoiding, kindOf } from './habitGoals';
import { PLAN_HABITS, isWeekly, nameKey, whenOf } from './habitPresets';
import { weekOf } from './habitWeek';
import { habitsOn, isPaused } from './pauses';
import { coreFor } from './program';
import { progression } from './progression';
import { timeOf } from './reminderTimes';
import { howItTicks } from './selfTicks';
import { hourOf, usualTime } from './tickTimes';
import { isVacation } from './wellbeing';

/** Habits a daily reminder was already about: it became the habit's own, so nothing asks twice. */
const OWN = Object.fromEntries([['weigh', PLAN_HABITS.weighIn], ['food', PLAN_HABITS.logFood], ['train', PLAN_HABITS.gym]].map(([key, name]) => [nameKey(name), key]));
export const ownReminder = (habit) => OWN[nameKey(habit.name)] ?? null;
/** The habit that took over a daily reminder, or undefined while you don't have it. */
export const habitOfReminder = (state, key) => state.habits.find((h) => ownReminder(h) === key);

/** The night asks for itself, with the reminder to wind down. */
export const canRemind = (habit) => kindOf(habit) !== 'sleep';

export function wayOf(state, habit) {
  if (!canRemind(habit)) return 'off';
  const chosen = state.prefs?.nudges?.[habit.id];
  if (chosen) return chosen;
  const { on, off, times } = state.reminders || {};
  if (!on) return 'off';
  const own = ownReminder(habit);
  if (own) return off?.[own] ? 'off' : times?.[own] || 'auto';
  // Steps are only counted with the app open: with it closed this would ask for some you may have walked already.
  if (off?.habits || state.prefs?.guide === 'support' || isWeekly(habit) || kindOf(habit) === 'steps') return 'off';
  return state.program?.coreIds?.includes(habit.id) ? 'auto' : 'off';
}

const NOON = '12:00';
const AFTERNOON = '16:00';
const WAKE = '08:00';
const BED = '23:30';
/** Bedtime in minutes: 00:30 is after 23:30. */
const nightOf = (state) => {
  const bed = toMin(state.reminders?.schedule?.bed ?? BED);
  return bed < 12 * 60 ? 24 * 60 : bed;
};

const partOfDay = (habit) => (habit.parts || isAvoiding(habit) ? 'evening' : whenOf(habit));

/** The hour "auto" comes to for a habit, or null while it has none: then only the check at the end of the day names it. */
export function autoTime(state, habit) {
  const own = ownReminder(habit);
  if (own) return timeOf({ ...state.reminders, times: {} }, own);
  const at = hourOf(state, habit.id);
  if (!at) return null;
  // Never a morning habit in the afternoon.
  if (partOfDay(habit) === 'morning') return at <= NOON ? at : null;
  const latest = fromMin(nightOf(state) - 30);
  return at > latest ? latest : at;
}

/** A first hour to offer for a habit that has none yet, by the part of the day it belongs to. */
function guessTime(state, habit) {
  const when = partOfDay(habit);
  if (when === 'morning') return fromMin(Math.min(toMin(state.reminders?.schedule?.wake ?? WAKE) + 120, toMin(NOON)));
  return when === 'evening' ? fromMin(nightOf(state) - 90) : AFTERNOON;
}

/** What you said "not today" to, to your coach or on a reminder. */
export const droppedOn = (state, day) => (state.prefs?.dropped?.day === day ? state.prefs.dropped.ids : []);

/** The habits that may still speak up on a day: [{ habit, at, picked }]. The ones with a daily reminder of their own aren't here while those are on. */
function waiting(state, day, today) {
  if (isVacation(state, day) || state.badDays?.[day]) return [];
  const isToday = day === today;
  const done = isToday ? state.completions[today] || [] : [];
  const no = droppedOn(state, day);
  const { restart, todayNear } = progression(state, today);
  // On the way back after a relapse one or two are enough: with those done nothing asks for more.
  const asked = isToday && restart && todayNear ? [] : coreFor(state, day);
  return habitsOn(state, day).flatMap((habit) => {
    if (done.includes(habit.id) || no.includes(habit.id)) return [];
    if (ownReminder(habit) && state.reminders?.on) return [];
    const way = wayOf(state, habit);
    if (way === 'off') return [];
    const picked = way !== 'auto';
    const week = isWeekly(habit) ? weekOf(state, habit, day) : null;
    if (week && (week.met || (!picked && !week.due))) return [];
    // Exams ask for fewer.
    if (!picked && !state.prefs?.nudges?.[habit.id] && !asked.includes(habit.id)) return [];
    const at = picked ? way : autoTime(state, habit);
    return at ? [{ habit, at, picked }] : [];
  });
}

const TOGETHER = 30; // minutes: closer than this they come as one
const LONGEST = 90; // from the first to the last of those
export const APART = 45; // between one and the next

/**
 * A day's reminders of habits, in order: [{ at, habits, picked }]. The times you picked stay where they are, and the automatic
 * ones near them join in. `until` ('HH:MM'): what comes from a while before it is left to the check at the end of the day.
 * `busy`: when the daily reminders go out. An automatic one waits a while after those.
 */
export function habitCalls(state, day, today, until = null, busy = []) {
  const all = waiting(state, day, today).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const calls = [];
  for (const { habit, at } of all.filter((x) => x.picked)) {
    const same = calls.find((c) => c.at === at);
    if (same) same.habits.push(habit);
    else calls.push({ at, habits: [habit], picked: true });
  }
  const fixed = [...calls];
  const last = until ? toMin(until) - APART : 24 * 60;
  const taken = busy.map(toMin).sort((a, b) => a - b);
  const clear = (at) => taken.reduce((t, b) => (Math.abs(t - b) < APART ? b + APART : t), at);
  let open = null; // the automatic one that others can still join
  for (const { habit, at: usual } of all.filter((x) => !x.picked && toMin(x.at) < last)) {
    const at = toMin(usual);
    const near = fixed.find((c) => Math.abs(toMin(c.at) - at) < TOGETHER);
    if (near) near.habits.push(habit);
    else if (open && at - open.to < TOGETHER && at - open.from <= LONGEST) {
      open.call.habits.push(habit);
      const next = clear(Math.max(open.to, at));
      if (next < last) open.to = next;
      open.call.at = fromMin(open.to);
    } else {
      const to = clear(open ? Math.max(at, open.to + APART) : at);
      if (to >= last) break;
      open = { from: to, to, call: { at: fromMin(to), habits: [habit], picked: false } };
      calls.push(open.call);
    }
  }
  return calls.sort((a, b) => (a.at < b.at ? -1 : 1));
}

// ---------- Too many ----------

/** From this many on, it is worth asking which ones can stay quiet. */
export const MANY = 6;
const LOOK = 28;
const ENOUGH = 14;
const NEARLY_ALWAYS = 0.9;

/** The core habits that remind you by themselves: the automatic ones that have an hour to do it at. */
export const automatic = (state) => state.habits.filter((h) => wayOf(state, h) === 'auto' && state.program?.coreIds?.includes(h.id) && autoTime(state, h));

/** Why a habit needs no reminder, in a few words, or null. */
export function whyQuiet(state, habit, today) {
  if (kindOf(habit) === 'steps') return 'Counted when you open the app';
  if (howItTicks(habit.name) && !ownReminder(habit)) return 'Ticks itself';
  const from = state.program?.judgeFrom ?? today;
  const days = Array.from({ length: LOOK }, (_, i) => shiftDay(today, -1 - i)).filter((d) => d >= from && !isVacation(state, d) && !state.badDays?.[d] && !isPaused(state, habit.id, d));
  const done = days.filter((d) => state.completions[d]?.includes(habit.id)).length;
  return days.length >= ENOUGH && done >= days.length * NEARLY_ALWAYS ? 'You almost never miss it' : null;
}

/** prefs.nudges after you said which of your core habits may speak up. One with a time of its own keeps it. */
export function withQuiet(state, loud) {
  const nudges = { ...state.prefs?.nudges };
  for (const h of state.habits) {
    if (!canRemind(h) || !state.program?.coreIds?.includes(h.id)) continue;
    const way = wayOf(state, h);
    if (!loud.includes(h.id)) nudges[h.id] = 'off';
    else if (way === 'off') nudges[h.id] = 'auto';
  }
  return nudges;
}

/** How the page of a habit says it: "Automatic", "18:30" or "Off". */
export const wayText = (way) => (way === 'auto' ? 'Automatic' : way === 'off' ? 'Off' : way);
/** The time a habit starts from when you pick "At a time": the one you usually do it at. */
export const firstTime = (state, habit) => {
  const at = usualTime(state, habit.id) ?? autoTime(state, habit) ?? guessTime(state, habit);
  return shiftTime(at, -(toMin(at) % 5));
};
