/**
 * Which reminders to send and when (pure logic, no notifications here; see reminders.js).
 * Reminders are scheduled one by one for the next days, so today's can be skipped once it's done.
 * state.reminders = { on, times: { key: 'HH:MM' }, off: { key: true } }
 */
import { fmtDuration, fromMin, toMin } from './clock';
import { addDays, dayKey, parseDay, shiftDay } from './dates';
import { bulkShortfall } from './food';
import { APART, autoTime, automatic, droppedOn, habitCalls, habitOfReminder, ownReminder, wayOf } from './habitReminders';
import { MACROS_HABIT, PLAN_HABITS, isWeekly, nameKey } from './habitPresets';
import { proteinNow } from './proteinLine';
import { habitStreak } from './habitRuns';
import { runningTimer } from './habitTimers';
import { weekOf } from './habitWeek';
import { GENTLE, coachLine, toneFor } from './coachLines';
import { guideOf, isCoach, pressure } from './guide';
import { bedLine, isHeavy } from './alterLines';
import { habitButtons } from './notifyAnswers';
import { isPaused } from './pauses';
import { nextInbody, wholeDays } from './plan';
import { coreFor, isFirstDay, isPerfectDay } from './program';
import { progression, rulesOn } from './progression';
import { REMINDERS, timeOf } from './reminderTimes';
import { roughReminder } from './quitRules';
import { isReviewed } from './review';
import { sleepMinutes } from './sleep';
import { IN_A_ROW } from './tickTimes';
import { activeProgram, exerciseInfo, hasWork, lastTime, nextDay, sessionsPerWeek, weekStart, weekVolume } from './training';
import { haircutStatus } from './life';
import { badDayAvailable, isRestDay, isVacation, minimumDone, minimumIds } from './wellbeing';

export { REMINDERS, timeOf };

/** How many days ahead reminders are scheduled (iOS keeps at most 64). */
export const DAYS_AHEAD = 8;

/** Days without opening the app after which the daily ones stop: six a day to someone who's away only gets them all turned off. */
export const AWAY_AFTER = 3;
export const AWAY_TIME = '19:00';

/** One hello after a few days away and another after a week, instead; null on the other days. */
export function awayReminder(state, daysAway) {
  if (daysAway !== AWAY_AFTER && daysAway !== 7) return null;
  const name = state.alterName || 'Your Alter';
  return daysAway === 7
    ? { title: `👋 ${name} is still here`, body: 'A week is nothing. Start again with your easiest habit.' }
    : { title: `👋 ${name} is waiting`, body: 'A few days off happen. One tick today and you are back.' };
}

/** The core check says how much of the day is left, whatever its time. */
export function reminderTitle(r, settings) {
  if (r.key !== 'core') return r.title;
  const hours = Math.round((24 * 60 - toMin(timeOf(settings, 'core'))) / 60);
  return hours > 12 ? r.title : `⏳ ${hours > 1 ? `${hours} hours` : hours ? 'One hour' : 'Minutes'} left today`;
}

const trainedOn = (state, day) => hasWork(state.training?.sessions?.[day]);

/** Weekdays (0 = Sunday) you trained on at least twice in the last 4 weeks; null if there's no pattern yet. */
export function usualTrainingDays(state, today = dayKey()) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 1; i <= 28; i += 1) {
    const d = addDays(parseDay(today), -i);
    if (trainedOn(state, dayKey(d))) counts[d.getDay()] += 1;
  }
  const days = new Set(counts.map((c, i) => (c >= 2 ? i : -1)).filter((i) => i >= 0));
  return days.size ? days : null;
}

/** Extra reminders that aren't daily, listed with the others in the reminder settings. */
export const EXTRA_REMINDERS = [
  { key: 'habits', label: 'Core habits still open after their usual time' },
  { key: 'race', label: 'A friend passes you in the week’s race' },
  { key: 'inbody', label: 'InBody day (9:00)' },
  { key: 'quit', label: 'Quits: milestones, and your plan in the first two weeks' },
  { key: 'haircut', label: 'Haircut (10:00, 3 days before)' },
  { key: 'timer', label: 'Timers (focus, habits, rest between sets)' },
  { key: 'away', label: `If you're away for days (${AWAY_TIME})` },
  { key: 'bills', label: 'Subscription charges (19:00, the day before)' },
];

/** Should this reminder go out on `day`? Today's is skipped once it's done. */
export function shouldRemind(key, state, day, today = dayKey()) {
  const isToday = day === today;
  // On holiday or ill nothing can be lost and nobody trains, so those nudges stay quiet.
  if ((key === 'core' || key === 'eat' || key === 'train') && isVacation(state, day)) return false;
  switch (key) {
    case 'weigh':
      return !(isToday && state.body.weights[today] != null);
    case 'food':
      // Breakfast alone isn't the day's log.
      return !(isToday && wholeDays(state.body, Array.from({ length: 14 }, (_, i) => shiftDay(today, -i))).includes(today));
    case 'review':
      return !(isToday && isReviewed(state.journal[today]));
    case 'eat':
      // Only today, and only once your logged food shows you're far behind: no guessing for other days.
      return isToday && bulkShortfall(state, today) != null;
    case 'core': {
      // Nothing left to ask for: no core habits picked, or each one is done or was given a "not today".
      const asked = isToday && state.badDays?.[today] ? minimumIds(state, today) : coreFor(state, day);
      const settled = [...droppedOn(state, day), ...(isToday ? state.completions[today] || [] : [])];
      if (!asked.some((id) => !settled.includes(id))) return false;
      return !(isToday && (isPerfectDay(state, today) || isRestDay(state, today)));
    }
    case 'train': {
      if (isToday && trainedOn(state, today)) return false;
      // This week's sessions are done: no more gym reminders until Monday.
      const week = weekVolume(state.training, today);
      if (week.sessions >= sessionsPerWeek(state.training) && weekStart(day) === week.from) return false;
      // The day you chose for one you missed (see missed.js).
      if (state.training.makeup === day) return true;
      const usual = usualTrainingDays(state, today);
      return !usual || usual.has(parseDay(day).getDay());
    }
    default:
      return true;
  }
}

/** The workout that comes next, and what you did on its first exercise: "Upper A today". Null when another may come before `day`. */
function workoutLine(state, day, today) {
  for (let d = today; d < day; d = shiftDay(d, 1)) if (shouldRemind('train', state, d, today)) return null;
  const { training } = state;
  const program = activeProgram(training);
  const next = program?.days?.find((x) => x.id === nextDay(training, program, day));
  if (!next) return null;
  const first = next.exercises[0]?.name;
  const top = first && lastTime(training, first, day, { withKg: true })?.sets.reduce((a, b) => ((b.kg || 0) > (a.kg || 0) || ((b.kg || 0) === (a.kg || 0) && b.reps > a.reps) ? b : a));
  const did = !top ? '' : ` Last time ${top.kg ? `${Math.round(top.kg * 100) / 100} kg × ` : ''}${top.reps}${exerciseInfo(first).secs ? ' s' : top.kg ? '' : ' reps'}.`;
  return { title: `🏋️ ${next.name} today`, body: first ? `First: ${first}.${did}` : null, name: next.name };
}

/** The text for a reminder; today's core check names what's still missing. */
export function reminderBody(r, state, day, today = dayKey()) {
  if (r.key === 'eat') {
    const short = bulkShortfall(state, today);
    if (short != null) {
      return `About ${Math.round(short / 50) * 50} kcal still to eat today. Easy wins: a big shake with milk, oats and whey, or a bowl of rice.`;
    }
  }
  if (r.key === 'core' && day === today) {
    const done = state.completions[today] || [];
    const ids = state.badDays?.[today] ? minimumIds(state, today) : coreFor(state, today);
    const missing = state.habits.filter((h) => ids.includes(h.id) && !done.includes(h.id) && !droppedOn(state, day).includes(h.id)).map((h) => h.name);
    if (missing.length) return `Still to do: ${missing.join(', ')}. ${isFirstDay(state, today) ? 'No strikes on your first day, but every tick is XP.' : state.badDays?.[today] ? 'That is enough for today.' : rulesOn(state, today).gentle || progression(state, today).todayNear || (rulesOn(state, today).shared && missing.length === 1 && ids.length > 2) ? 'That makes a perfect day.' : "Leave it like this and it's a strike."}`;
  }
  return r.body;
}

// ---------- What goes out in a day ----------

const QUIET_AFTER = 10; // days of never doing what a reminder asks for: from then on it only comes on Sundays
const LOGGED = {
  weigh: (state, d) => state.body.weights[d] != null,
  food: (state, d) => state.body.food[d]?.kcal != null,
  review: (state, d) => isReviewed(state.journal[d]),
};

/** You have shown for days that you don't want this one. A reminder that is never heeded only teaches you to swipe them all away. */
export function ignored(key, state, day, today = dayKey()) {
  const did = LOGGED[key];
  if (!did || parseDay(day).getDay() === 0) return false;
  const back = (n) => dayKey(addDays(parseDay(today), -n));
  if (!(state.program?.judgeFrom && state.program.judgeFrom <= back(QUIET_AFTER))) return false;
  return !Array.from({ length: QUIET_AFTER + 1 }, (_, i) => back(i)).some((d) => did(state, d));
}

/** The ones that push. With "Support" on they stay home: it reminds you to measure, not to do. */
export const PUSHY = ['eat', 'core', 'habits'];
export const isSupport = (state) => guideOf(state) === 'support';

/** Extra ones from your coach, by how much the last days ask for them (see pressure in guide.js). */
const PUSHES = [[], ['13:00'], ['13:00']]; // a second one made it six a day for someone struggling, and those get ignored
const SHORT_NIGHT = 6 * 60; // under this it says to go light instead of to go

/** When a daily reminder goes out: at the time of the habit that took it over (see habitReminders.js), or at its own. Null when it is off. */
function timeFor(key, state, day) {
  const settings = state.reminders || {};
  const habit = habitOfReminder(state, key);
  if (!habit) return settings.off?.[key] ? null : timeOf(settings, key);
  const way = wayOf(state, habit);
  if (way === 'off' || isPaused(state, habit.id, day) || droppedOn(state, day).includes(habit.id)) return null;
  return way === 'auto' ? autoTime(state, habit) : way;
}

/** A day's reminders, in order: [{ key, at: 'HH:MM', title, body, open }]. Your coach says them in its own voice. */
export function daysReminders(state, day, today = dayKey()) {
  const settings = state.reminders || {};
  const isToday = day === today;
  const coach = isCoach(state) && !isVacation(state, day) && !(isToday && state.badDays?.[today]);
  const level = coach ? progression(state, today).level : 1;
  const tone = toneFor(state, level, today);
  const heavy = isHeavy(state, today);
  const name = state.alterName || 'Your Alter';
  const done = isToday ? state.completions[today] || [] : [];
  const core = coreFor(state, day);
  const left = state.habits.filter((h) => core.includes(h.id) && !done.includes(h.id) && !droppedOn(state, day).includes(h.id));

  const going = REMINDERS.filter((r) => !(isSupport(state) && PUSHY.includes(r.key)) && shouldRemind(r.key, state, day, today)).flatMap((r) => {
    const at = timeFor(r.key, state, day);
    const own = habitOfReminder(state, r.key);
    // One you chose for the habit itself comes even if you never heed it.
    return at && (state.prefs?.nudges?.[own?.id] || !ignored(r.key, state, day, today)) ? [{ r, at, own }] : [];
  });
  const list = going.map(({ r, at, own }) => {
    const buttons = own ? habitButtons([own]) : r.key === 'bed' ? { category: 'bed' } : r.key === 'core' && isToday ? { ...(left.length === 1 ? habitButtons(left, true) : {}), left: left.map((h) => h.name) } : {};
    const usual = { key: r.key, open: r.open, at, title: reminderTitle(r, settings), body: reminderBody(r, state, day, today), ...buttons };
    const workout = r.key === 'train' ? workoutLine(state, day, today) : null;
    if (!coach) return workout ? { ...usual, title: workout.title, body: workout.body ?? usual.body } : usual;
    if (r.key === 'bed') return { ...usual, title: name, body: bedLine(state, level, day, at) };
    if (r.key === 'core') {
      // On a heavy day it says the way out instead of what is missing.
      const body = heavy && isToday && badDayAvailable(state, today).ok ? GENTLE.offer[parseDay(day).getDate() % GENTLE.offer.length] : coachLine('last', tone, day, { habit: namesOf(isToday ? left : left.slice(0, 1)) });
      return { ...usual, title: name, body };
    }
    const slept = r.key === 'train' && isToday && !heavy ? sleepMinutes(state.sleep?.[today]) : null;
    if (slept != null && slept < SHORT_NIGHT) return { ...usual, title: name, body: coachLine('tired', tone, day, { slept: fmtDuration(slept) }) };
    if (workout) return { ...usual, title: name, body: `${workout.name} today. ${coachLine(r.key, tone, day)}` };
    return { ...usual, title: name, body: coachLine(r.key, tone, day) };
  });

  // Nothing extra on heavy days: the ones above are enough. Nor when your habits speak up themselves.
  if (coach && left.length && !heavy && !automatic(state).some((h) => !ownReminder(h))) {
    PUSHES[pressure(state, today)].forEach((at, i) => {
      if (list.some((x) => Math.abs(toMin(x.at) - toMin(at)) < APART)) return;
      const habit = left[i % left.length].name;
      list.push({ key: `push${i}`, open: 'habits', at, title: name, body: coachLine('push', tone, day, { habit }, i * 10) });
    });
  }
  return list.sort((a, b) => (a.at < b.at ? -1 : 1));
}

const namesOf = (habits) => (habits.length > 2 ? `${habits.length} core habits` : habits.map((h) => h.name).join(' and '));

const joined = (names) => [names.slice(0, -1).join(', '), names[names.length - 1]].filter(Boolean).join(' and ');
const NAMED = 3;
const FOOD = [PLAN_HABITS.protein, MACROS_HABIT].map(nameKey);

/** What a reminder of one or more habits says: their names and one short line. For another day than today it can't know how they go. */
function habitNote(state, habits, day, today, i = 0) {
  const note = { open: 'habits', ...habitButtons(habits) };
  const names = habits.map((h) => h.name);
  if (habits.length > NAMED) return { ...note, title: `${habits.length} habits`, body: `${joined(names)}.` };
  if (habits.length > 1) return { ...note, title: joined(names), body: 'Still open today.' };
  const [h] = habits;
  const title = `${h.emoji} ${h.name}`;
  if (isCoach(state)) return { ...note, title, body: coachLine('own', toneFor(state, progression(state, today).level, today), day, {}, i * 7 + 3) };
  if (isWeekly(h)) return { ...note, title, body: weekOf(state, h, day).due ? 'Your week needs it today.' : 'Still open this week.' };
  // The one figure that is worth its place: how much is missing. Food is only logged here, so it is right with the app closed too.
  const food = day === today && FOOD.includes(nameKey(h.name)) ? proteinNow(state, new Date()) : null;
  if (food) return { ...note, title, body: `${food.left} g to go.` };
  const run = day === today ? habitStreak(state, h.id, parseDay(today)) : 0;
  return { ...note, title, body: run > 2 ? `${run} days in a row so far.` : 'Still open today.' };
}

/** The time of the check at the end of the day, or null when it doesn't come. */
const checkTime = (state) => (state.reminders?.on && !state.reminders.off?.core && !isSupport(state) ? timeOf(state.reminders, 'core') : null);

/** What "Automatic" does for a habit, in one line. */
export function autoNote(state, habit) {
  const own = ownReminder(habit);
  const at = autoTime(state, habit);
  if (own) return own === 'train' ? `On your usual training days, at ${at}.` : `At ${at}, if you have not done it yet.`;
  const check = checkTime(state);
  const core = !!state.program?.coreIds?.includes(habit.id);
  if (check && core && at && toMin(at) >= toMin(check) - APART) return `In the check before you go to bed, at ${check}.`;
  if (!at) return `${check && core ? `Only in the check at ${check}` : 'Quiet'} until you do it ${IN_A_ROW} times in a row at about the same hour.`;
  if (isWeekly(habit)) return `At ${at}, on a day your week needs it.`;
  return `At ${at}, a little after your usual hour, only if it is still open.`;
}

/** The reminders of the habits themselves (see habitReminders.js). The ones you asked for come whatever the other settings are. */
export function daysNudges(state, day, today = dayKey()) {
  const check = checkTime(state);
  const heavy = day === today && isHeavy(state, today);
  const busy = state.reminders?.on ? daysReminders(state, day, today).filter((r) => r.key !== 'core').map((r) => r.at) : [];
  return habitCalls(state, day, today, check, busy)
    .filter((c) => c.picked || !heavy)
    .map(({ at, habits, picked }, i) => ({ key: `nudge-${habits.map((h) => h.id).join('-')}`, at, picked, ...habitNote(state, habits, day, today, i) }));
}

/** On holiday, ill or on a rough day nothing asks, not even what you had said yourself. */
const isOff = (state, day) => isVacation(state, day) || !!state.badDays?.[day];

/** The ones you put off for an hour with the button on them (see notifyAnswers.js), still to come: `at` is in ms. */
export function laterNudges(state, nowMs) {
  const today = dayKey(new Date(nowMs));
  const done = state.completions[today] || [];
  return (state.prefs?.later || []).flatMap(({ at, day, ids }) => {
    if (day !== today || at <= nowMs || isOff(state, day)) return [];
    const habits = state.habits.filter((h) => ids.includes(h.id) && !done.includes(h.id) && !isPaused(state, h.id, day) && !droppedOn(state, day).includes(h.id));
    return habits.length ? [{ at, day, ...habitNote(state, habits, day, today) }] : [];
  });
}

/** How the end of a block names what it kept quiet. The extra pushes of the coach aren't here: they just don't come. */
const THEN = { weigh: 'weigh in', train: 'go train', eat: 'eat something', food: 'log your food', review: 'review your day', core: 'check your core habits', bed: 'get to bed' };

/** The focus block or the habit's countdown that is running, { from, to } in ms, or null. A break can be interrupted. */
export function quietNow(state) {
  // Its end doesn't ring, so nothing could wait for it.
  if (state.reminders?.off?.timer) return null;
  const { timer } = state;
  if (timer?.mode === 'focus') return { from: timer.startedAt, to: timer.endsAt };
  const run = runningTimer(state);
  return run ? { from: run.endsAt - state.habitTimers[run.id].total, to: run.endsAt } : null;
}

export const isQuiet = (quiet, ms) => !!quiet && ms >= quiet.from && ms <= quiet.to;

/** The daily reminders that would ring in the middle of it, said with its end: " Then: log your food and review your day." Or ''. */
export function thenLine(state, quiet, today = dayKey()) {
  if (!quiet || !state.reminders?.on) return '';
  const held = [today, shiftDay(today, 1)].flatMap((day) => daysReminders(state, day, today).filter((r) => isQuiet(quiet, parseDay(day).setHours(0, toMin(r.at)))));
  const list = held.map((r) => THEN[r.key]).filter(Boolean);
  return list.length ? ` Then: ${[list.slice(0, -1).join(', '), list[list.length - 1]].filter(Boolean).join(' and ')}.` : '';
}

const SLEEPING = '22:00';

/** `ms`, or half an hour after you wake up when it falls in the night: good news can wait for the morning. */
export function awakeAt(ms, wake = '08:00') {
  const at = new Date(ms);
  const time = fromMin(at.getHours() * 60 + at.getMinutes());
  const up = fromMin(toMin(wake) + 30);
  if (time >= up && time < SLEEPING) return ms;
  const day = parseDay(time >= SLEEPING ? shiftDay(dayKey(at), 1) : dayKey(at));
  return day.setHours(Math.floor(toMin(up) / 60), toMin(up) % 60, 0, 0);
}

/** Your word (guide.js): { at (ms), title, body, open } while it stands, or null. */
export function promiseReminder(state, nowMs) {
  const p = state.prefs?.promise;
  const h = p && state.habits.find((x) => x.id === p.id);
  if (!h || p.at <= nowMs || (state.completions[p.day] || []).includes(h.id) || isPaused(state, h.id, p.day) || isOff(state, p.day)) return null;
  const at = new Date(p.at);
  const time = fromMin(at.getHours() * 60 + at.getMinutes());
  return { at: p.at, title: state.alterName || 'Your Alter', body: coachLine('due', toneFor(state, progression(state, dayKey(new Date(nowMs))).level, dayKey(new Date(nowMs))), p.day, { habit: h.name, time }), open: 'habits', ...habitButtons([h]) };
}

/** Changes whenever the scheduled reminders should change (settings, today's progress, the day). */
export function reminderKey(state, today = dayKey()) {
  const s = state.reminders || {};
  // The timers ring even with daily reminders off.
  const habitTimer = runningTimer(state);
  const { nudges = null, dropped = null } = state.prefs || {};
  const morning = parseDay(today).getTime(); // what is due from here on: a word you kept, or a habit you deleted, leaves the list
  const names = state.habits.map((h) => [h.id, h.name, h.emoji]);
  const asked = [promiseReminder(state, morning), nudges, laterNudges(state, morning), dropped, names, state.program?.coreIds, state.pauses, daysNudges(state, today, today)];
  const wave = state.prefs?.wave?.endsAt ?? null;
  if (!s.on) return JSON.stringify([today, 'off', state.timer?.endsAt ?? null, habitTimer, asked, wave]);
  return JSON.stringify([
    today,
    s,
    state.alterName,
    asked,
    daysReminders(state, today, today),
    weekVolume(state.training, today).sessions,
    usualTrainingDays(state, today) ? [...usualTrainingDays(state, today)] : null,
    state.training.makeup ?? null,
    nextInbody(state, today).due,
    (state.quits || []).map((q) => [q.startedAt, q.plan]),
    roughReminder(state, today),
    wave,
    haircutStatus(state, today)?.dueOn ?? null,
    state.timer?.endsAt ?? null,
    habitTimer,
    (state.money?.subs || []).map((s) => [s.name, s.amount, s.since, s.until, s.dayOfMonth, s.month, s.weeks, s.from]),
    (state.vacations || []).map((v) => [v.from, v.to, v.why]),
    !!state.badDays?.[today] && minimumDone(state, today),
  ]);
}
