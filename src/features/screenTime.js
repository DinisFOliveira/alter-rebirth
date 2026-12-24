/**
 * Time in the apps that eat your day (TikTok, Instagram…), against one limit for all of them (pure logic).
 * Two automations in Apple's Shortcuts app say when one opens and closes, and modules/alter-shortcuts counts, also
 * with this app closed. Here is what that means for the day.
 * state.screen = { limit, days: { day: { TikTok: minutes } }, heard: { TikTok: ms }, ticked: { day: true }, limits: { day: minutes } }
 * `limits` is the limit each of the last days had: a new one never judges the days gone by.
 */
import { nowHHMM } from './clock';
import { dayKey, daysBetween, shiftDay } from './dates';
import { nameKey } from './habitPresets';

export const LIMITS = [15, 30, 45, 60, 90, 120];
export const EMPTY_SCREEN = { limit: 60, days: {}, heard: {}, ticked: {} };
export const SCREEN_HABIT = 'Low screen time';

/** Stopping at the warning is keeping the limit: getting out takes a moment, and minutes are rounded. */
const GRACE = 2;
/** After this many days without a word, the automations may be off: a silent day isn't a good day by itself any more. */
const SILENT = 3;
const EVENING = '21:00';
const LOOK_BACK = 7;

const total = (apps) => Object.values(apps || {}).reduce((n, min) => n + min, 0);
const isOver = (used, limit) => used > limit + GRACE;

/** Whether the app would have known: not on the day it was set up (half of it is missing), nor long after the last word, until the next one. */
function known({ days }, day) {
  const heard = Object.keys(days).sort();
  const last = heard.filter((d) => d <= day).pop();
  return !!last && day > heard[0] && (daysBetween(last, day) <= SILENT || heard[heard.length - 1] > day);
}

/** A day against the limit. `on`: the automations have been heard from at all; `silent`: but not for days. */
export function screenStatus(state, day) {
  const { limit, days, heard } = state.screen;
  const used = total(days[day]);
  const last = Math.max(0, ...Object.values(heard));
  const names = [...new Set([...Object.keys(days[day] || {}), ...Object.keys(heard)])];
  const apps = names.map((name) => ({ name, min: days[day]?.[name] || 0, heard: heard[name] || 0 })).sort((a, b) => b.min - a.min || b.heard - a.heard);
  return {
    limit, used, apps, last,
    left: Math.max(0, limit - used),
    over: isOver(used, limit),
    on: last > 0,
    silent: last > 0 && daysBetween(dayKey(new Date(last)), day) > SILENT,
  };
}

/** What to say about the day in one line, or null while there is nothing worth a line. */
export function screenLine(state, day) {
  const { on, over, used, limit, left } = screenStatus(state, day);
  if (!on || used <= limit / 2) return null;
  if (over) return `${used} min of scrolling, ${used - limit} over your limit.`;
  return left ? `${left} min of scrolling left today.` : 'That was all the scrolling for today.';
}

/** "just now", "12 min ago", "3 h ago" or "2 days ago". */
export function ago(ms, now) {
  const min = Math.max(0, Math.round((now - ms) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h ago`;
  const days = Math.round(min / (24 * 60));
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/**
 * What changes in the state with what the iPhone counted ({ days: { day: { app: seconds } }, heard }); nothing when it
 * is nothing new. Time only goes up: after a reinstall the iPhone counts from zero again.
 */
export function withScreen(state, report, now = new Date()) {
  const screen = { ...state.screen, days: { ...state.screen.days }, heard: { ...state.screen.heard } };
  for (const [day, apps] of Object.entries(report.days || {})) {
    const next = { ...screen.days[day] };
    for (const [app, seconds] of Object.entries(apps)) next[app] = Math.max(next[app] || 0, Math.round(seconds / 60));
    screen.days[day] = next;
  }
  for (const [app, ms] of Object.entries(report.heard || {})) screen.heard[app] = Math.max(screen.heard[app] || 0, ms);
  const next = withHabit({ ...state, screen }, now);
  const same = next.completions === state.completions && JSON.stringify(next.screen) === JSON.stringify(state.screen);
  return same ? {} : { screen: next.screen, completions: next.completions };
}

/**
 * "Low screen time" ticks itself when a day ends within the limit, or from the evening on while it still is; going over
 * after that takes the tick back. Once a day: what you change by hand stays.
 */
function withHabit(state, now) {
  const habit = state.habits.find((h) => nameKey(h.name) === nameKey(SCREEN_HABIT));
  if (!habit) return state;
  const today = dayKey(now);
  let { completions } = state;
  const ticked = { ...state.screen.ticked };
  const limits = { ...state.screen.limits };
  for (let i = LOOK_BACK; i >= 0; i -= 1) {
    const day = shiftDay(today, -i);
    const used = state.screen.days[day];
    if (used && (day === today || !limits[day])) limits[day] = state.screen.limit;
    const over = isOver(total(used), limits[day]);
    const list = completions[day] || [];
    if (over && ticked[day] === true) {
      completions = { ...completions, [day]: list.filter((id) => id !== habit.id) };
      ticked[day] = false;
    } else if (!over && ticked[day] === undefined && known(state.screen, day) && (day < today || nowHHMM(now) >= EVENING)) {
      if (!list.includes(habit.id)) completions = { ...completions, [day]: [...list, habit.id] };
      ticked[day] = true;
    }
  }
  const first = shiftDay(today, -LOOK_BACK);
  const recent = (byDay) => Object.fromEntries(Object.entries(byDay).filter(([d]) => d >= first));
  return { ...state, completions, screen: { ...state.screen, ticked: recent(ticked), ...(Object.keys(limits).length ? { limits: recent(limits) } : {}) } };
}

/** The alter about the limit, a voice per level like in alterLines.js: when it is reached, and when you come back after it. {app} is where you are. */
export const SCREEN_VOICES = [
  { reached: 'That was your {limit} minutes. Still in {app}?', again: ['{app} again. I was asleep, and even I noticed.', 'Mmh. You are over. Close it.'] },
  { reached: '{limit} minutes gone. Still in {app}? Of course you are.', again: ['Back in {app}. Shocking.', 'Over the limit you set. Not me. You.'] },
  { reached: '{limit} minutes. Still in {app}? Out. Now.', again: ['{app}? You are over your limit. Phone down.', 'You gave an order: {limit} minutes. Follow it.'] },
  { reached: 'Your {limit} minutes burned up. Still in {app}?', again: ['{app} again? Put that fire somewhere else.', 'You are over. Close it and do one real thing.'] },
  { reached: '{limit} minutes. Still in {app}? This is where you stop.', again: ['You said {limit} minutes. {app} can wait until tomorrow.', 'One thing at a time, and {app} is not it.'] },
  { reached: '{limit} minutes have passed. Still in {app}?', again: ['The current pulled you back to {app}. Step out.', 'Over the limit. Look up for a moment.'] },
  { reached: 'That makes {limit} minutes. Still in {app}? Come back up.', again: ['{app} again? You were doing so well. Close it.', 'You are over for today. Something better is waiting.'] },
  { reached: 'That is our {limit} minutes. Still in {app}? Let us go.', again: ['We are over our limit. Leave {app} with me.', '{app} does not need you. Your day does.'] },
  { reached: '{limit} minutes, right on time. Still in {app}? Time to go.', again: ['So close to the top, and {app} wants you back. No.', 'You are over for today. You know what to do.'] },
  { reached: 'That was {limit} minutes, friend. Still in {app}?', again: ['{app} again? It will still be there tomorrow.', 'A little over today. Close it when you read this.'] },
];
const SOFT = { reached: 'That was {limit} minutes. Still in {app}? Be kind to your head tonight.', again: ['Scrolling rarely helps on a day like this. Maybe some air?'] };

/**
 * What the iPhone needs to speak up by itself. Support says it when the limit is reached and once more; the coach keeps
 * at it while you keep coming back.
 */
export function screenOrders(state, level, day) {
  const { limit } = state.screen;
  const voice = state.badDays?.[day] ? SOFT : SCREEN_VOICES[Math.max(0, Math.min(level, SCREEN_VOICES.length) - 1)];
  const fill = (text) => text.replace('{limit}', String(limit));
  const pace = state.prefs?.guide === 'coach' && voice !== SOFT ? { every: 10, most: 8 } : { every: 30, most: 2 };
  return { limit, ...pace, title: state.alterName || 'Your alter', reached: fill(voice.reached), again: voice.again.map(fill) };
}
