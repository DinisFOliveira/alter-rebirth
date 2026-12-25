/**
 * What a habit is about and how much it asks for (pure logic). The name says what ("Steps"), the goal how much (10,000), so
 * either can change alone. There are four kinds with a goal, and each has its own amounts, progress and way of being ticked:
 *
 *   steps, water, sleep   habit.kind, and habit.goal in steps, ml or minutes. Counted, never timed.
 *   time                  habit.minutes, with a countdown (habitTimers.js): "Read", "Stretch".
 *
 * The rest ("Floss", "Take a photo") are done or not done, and there is nothing to ask about them.
 */
import { fmtDuration } from './clock';
import { isWeekly, nameKey, presetFor } from './habitPresets';
import { MAX_MINUTES, minutesOf } from './habitTimers';
import { sameKey } from './sameHabit';
import { SLEEP_GOAL_MIN, sleepMinutes } from './sleep';
import { habitWater, isWaterHabit, litres, waterGoal } from './water';

const USUAL_STEPS = 10000;

/** The steps in a habit's name: "10,000 steps" → 10000, "8k steps" → 8000. Null for other names. */
export function stepGoal(name) {
  const m = /(\d+(?:[.,\s]\d{3})+|\d+(?:[.,]\d+)?)\s*(k)?\s*(?:\w+\s+)?steps\b/i.exec(name || '');
  if (!m) return null;
  const n = m[2] ? parseFloat(m[1].replace(',', '.')) * 1000 : parseInt(m[1].replace(/[.,\s]/g, ''), 10);
  return n >= 500 && n <= 100000 ? Math.round(n) : null;
}

/** "No caffeine 8 h before sleep", "First 30 min without the phone": a time that isn't how long the habit takes. */
const NOT_HOW_LONG = /\b(?:no|not|without|less|under|before|after|within|max|only|first|last|until|every|sem|menos|antes|depois)\b/i;

/** The minutes of sleep in a habit's name: "Sleep 8 hours" → 480, "Sleep 7+ h" → 420. Null for other names. */
export function sleepAsked(name) {
  if (!/\b(sleep|dormir|sono)\b/i.test(name || '') || NOT_HOW_LONG.test(name)) return null;
  const m = /(\d+(?:[.,]\d+)?)\s*\+?\s*(?:h|hrs?|hours?|horas?)\b\s*(\d{2})?/i.exec(name);
  const mins = m ? Math.round(parseFloat(m[1].replace(',', '.')) * 60) + Number(m[2] || 0) : 0;
  return mins >= 240 && mins <= 720 ? mins : null;
}

const SAID = { steps: stepGoal, water: waterGoal, sleep: sleepAsked };
const NAMED = { steps: 'Steps', water: 'Water', sleep: 'Sleep' };
const JUST_SLEEP = /^(?:(?:get|good|enough|more)\s+)*sleep(?:\s+(?:well|enough))?$/i;

/** 'steps', 'water' or 'sleep', going by the name alone. */
function kindSaid(habit) {
  const name = (habit.name || '').trim();
  if (stepGoal(name) || sameKey(name) === 'steps') return 'steps';
  if (isWaterHabit({ name, per: habit.per })) return 'water';
  return sleepAsked(name) || JUST_SLEEP.test(name) ? 'sleep' : null;
}

/** What is counted for a habit: 'steps', 'water', 'sleep', or null. */
export const kindOf = (habit) => (habit.parts ? null : habit.kind || kindSaid(habit));

/** "No fast food", "Low screen time": about not doing something. Nothing to time, and only true once the day is over. */
export const isAvoiding = (habit) => /^(?:no|not|low|less|quit|stop|avoid|don['’]?t|sem)\s/i.test(habit.name || '');

/** Names with nothing to time: they take a moment, or something else measures them. */
const NO_TIMER = /\b(?:sleep|bed|wake|creatine|vitamins?|omega|supplements?|pills?|medicine|weigh|log|track|protein|macros|calories|photo|picture|floss|skincare|sunscreen|cream|moisturi[sz]er|perfume|laundry|gym|workout|steps|water)\b/i;

/** Would a countdown make sense on it? The ready-made ones say so themselves; yours go by their name. */
export function canTime(habit) {
  if (habit.parts || kindOf(habit) || isAvoiding(habit)) return false;
  if (minutesOf(habit) > 0) return true;
  const preset = presetFor(habit.name);
  return preset ? !!(preset[3]?.min || preset[3]?.timed) : !NO_TIMER.test(habit.name);
}

/** What a habit asks for: { kind, value }, or null for one that is only done or not done. A `time` of 0 has no countdown yet. */
export function goalOf(state, habit) {
  const kind = kindOf(habit);
  if (kind === 'steps') return { kind, value: habit.goal ?? stepGoal(habit.name) ?? USUAL_STEPS };
  if (kind === 'water') return { kind, value: habitWater(state, habit) };
  if (kind === 'sleep') return { kind, value: habit.goal ?? sleepAsked(habit.name) ?? SLEEP_GOAL_MIN };
  return canTime(habit) ? { kind: 'time', value: minutesOf(habit) } : null;
}

/** How long a night has to be, in minutes: what your sleep habit asks for, or 7 hours. */
export function sleepGoal(state) {
  const habit = state.habits?.find((h) => kindOf(h) === 'sleep');
  return habit ? goalOf(state, habit).value : SLEEP_GOAL_MIN;
}

const minutesText = (n) => (n < 60 ? `${n} min` : fmtDuration(n));
/** "10,000", "2.5 L", "8h", "20 min", "No timer". */
export function goalText({ kind, value }) {
  if (kind === 'steps') return value.toLocaleString('en-US');
  if (kind === 'water') return litres(value);
  if (kind === 'sleep') return fmtDuration(value);
  return value ? minutesText(value) : 'No timer';
}

const range = (from, to, by) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
const CHOICES = {
  steps: range(2000, 30000, 500),
  water: range(500, 6000, 250),
  sleep: range(240, 720, 15),
  time: [0, 1, 2, 3, 4, ...range(5, 60, 5), 75, 90, 105, 120, 150, 180, 210, MAX_MINUTES],
};
/** The amounts to choose from, with the one it has now even when it is an odd one. */
export const choicesFor = ({ kind, value }) => (CHOICES[kind].includes(value) ? CHOICES[kind] : [...CHOICES[kind], value].sort((a, b) => a - b));

/** How much of the goal is there today: { part (0 to 1), text }, or null for a habit without one. `counts`: see withWater. */
export function goalToday(state, habit, counts, day) {
  const goal = goalOf(state, habit);
  if (!goal || !goal.value) return null;
  const mine = counts?.day === day ? counts : null;
  const at = (n) => Math.min(1, (n || 0) / goal.value);
  const full = goalText(goal);
  if (goal.kind === 'steps') return { part: at(mine?.steps), text: mine?.steps ? `${mine.steps.toLocaleString('en-US')} of ${full}` : `${full} a day` };
  if (goal.kind === 'water') return { part: at(mine?.water), text: mine?.water ? `${litres(mine.water)} of ${full}` : `${full} a day` };
  if (goal.kind === 'sleep') {
    const slept = sleepMinutes(state.sleep?.[day]);
    return { part: at(slept), text: slept ? `${fmtDuration(slept)} of ${full}` : `${full} a night` };
  }
  return { part: 0, text: full };
}

// ---------- The amount in a name becomes its goal ----------

const UNIT = '(?:(min|mins|minutes?|minutos?)|(?:h|hrs?|hours?|horas?))';
const AT_THE_END = new RegExp(`^(.*?[^\\s,:(–-])[\\s,:(–-]+(?:for\\s+)?(\\d{1,3})\\s*-?\\s*${UNIT}\\.?\\)?$`, 'i');
const AT_THE_START = new RegExp(`^(\\d{1,3})\\s*-?\\s*${UNIT}\\.?\\s+(?:of\\s+)?(\\S.*)$`, 'i');

/** "Read for 20 min" → { name: 'Read', minutes: 20 }, "10 min walk" → { name: 'Walk', minutes: 10 }. */
function timeSaid(name) {
  if (NOT_HOW_LONG.test(name)) return null;
  const end = AT_THE_END.exec(name);
  const start = end ? null : AT_THE_START.exec(name);
  if (!end && !start) return null;
  const [what, n, min] = end ? [end[1], end[2], end[3]] : [start[3], start[1], start[2]];
  const minutes = Number(n) * (min ? 1 : 60);
  return minutes >= 1 && minutes <= MAX_MINUTES ? { name: what[0].toUpperCase() + what.slice(1), minutes } : null;
}

/** A habit with the amount in its name as its goal: "10k steps" is Steps with 10,000. One without an amount stays as it is. */
export function withGoal(habit) {
  if (habit.parts) return habit;
  const kind = kindSaid(habit);
  if (kind) {
    const said = SAID[kind](habit.name);
    if (!said) return { ...habit, kind };
    // "Drink 2L of water before lunch" says more than how much: that name stays.
    return { ...habit, kind, goal: said, ...(sameKey(habit.name) === kind ? { name: NAMED[kind] } : {}) };
  }
  const known = presetFor(habit.name);
  if (known) return known[0].toLowerCase() === habit.name.trim().toLowerCase() ? habit : { ...habit, name: known[0] };
  return { ...habit, ...timeSaid(habit.name.trim()) };
}

/** A whole list of them, from before goals existed. Two that would end up with the same name keep the names they had. */
export function withGoals(habits) {
  const taken = new Set(habits.map((h) => h.name.trim().toLowerCase()));
  return habits.map((h) => {
    const next = withGoal(h);
    const name = next.name.trim().toLowerCase();
    if (next.name === h.name) return next;
    if (taken.has(name)) return { ...next, name: h.name };
    taken.add(name);
    return next;
  });
}

/** What a habit you have takes from one with the same name that says how much. */
export const askedOf = ({ kind, goal, minutes }) => ({ ...(kind ? { kind } : {}), ...(goal ? { goal } : {}), ...(minutes ? { minutes } : {}) });

/** A habit after you edited it. Another name for the same thing keeps the goal; a name for something else starts clean. */
export function edited(habit, changes) {
  const next = { ...habit, ...changes };
  if (next.name === habit.name) return next;
  const kind = kindSaid(next);
  if (kind ? kind === habit.kind : !presetFor(next.name)) return withGoal(next);
  const { kind: _, goal: __, ...rest } = next;
  return withGoal(rest);
}

/** A habit with another goal. A name that said the old one stops saying it. */
export function withValue(habit, value) {
  const kind = kindOf(habit);
  if (!kind) return { ...habit, minutes: value };
  const said = SAID[kind](habit.name);
  return { ...habit, kind, goal: value, ...(said && said !== value ? { name: NAMED[kind] } : {}) };
}

/** Is a goal that the app counts itself (water, sleep) there on a day? Null for the others. */
export function reachedOn(state, habit, day, water) {
  const kind = kindOf(habit);
  if (kind === 'sleep') return sleepMinutes(state.sleep?.[day]) >= goalOf(state, habit).value;
  return kind === 'water' && !isWeekly(habit) ? water >= goalOf(state, habit).value : null;
}

/** What a habit is, for the parts of the app that know some by name: 'steps', 'water' and 'sleep' go by what they are. */
export const habitKey = (habit) => kindOf(habit) || nameKey(habit.name);
