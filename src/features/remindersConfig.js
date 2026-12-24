/**
 * Which reminders to send and when (pure logic, no notifications here; see reminders.js).
 * Reminders are scheduled one by one for the next days, so today's can be skipped once it's done.
 * state.reminders = { on, times: { key: 'HH:MM' }, off: { key: true } }
 */
import { fromMin, shiftTime, toMin } from './clock';
import { addDays, dayKey, parseDay } from './dates';
import { bulkShortfall } from './food';
import { runningTimer } from './habitTimers';
import { coachLine, toneOf } from './coachLines';
import { guideOf, isCoach, pressure } from './guide';
import { VOICES } from './alterLines';
import { nextInbody } from './plan';
import { coreHabitIds, isFirstDay, isPerfectDay } from './program';
import { progression, rulesOn } from './progression';
import { REVIEW_XP, isReviewed } from './review';
import { hasWork, sessionsPerWeek, weekStart, weekVolume } from './training';
import { haircutStatus } from './life';
import { isRestDay, isVacation, minimumDone, minimumIds } from './wellbeing';

/** `open`: where tapping it leads (see links.js). */
export const REMINDERS = [
  { key: 'weigh', open: 'weigh', label: 'Weigh in', time: '07:30', title: '⚖️ Weigh in', body: 'Before you eat or drink, after the toilet. Tap to write it down.' },
  { key: 'train', open: 'workout', label: 'Train (your usual days)', time: '17:30', title: '🏋️ Gym time', body: "Last time's numbers are waiting to be beaten." },
  { key: 'eat', open: 'diary', label: 'Eat more (bulk, only if far behind)', time: '20:00', title: '🍽️ Calories to go', body: 'You are well short of today in the bulk.' },
  { key: 'food', open: 'diary', label: 'Log food', time: '21:00', title: '📝 Log your food', body: 'Calories and protein for today. 30 seconds, and the plan stays accurate.' },
  { key: 'review', open: 'review', label: 'Review the day', time: '22:00', title: '🌙 Review your day', body: `Mood and energy: 30 seconds, +${REVIEW_XP} XP.` },
  { key: 'core', open: 'habits', label: 'Core check (only if missing)', time: '23:00', title: '⏳ Before today ends', body: 'Check your core habits before midnight.' },
  { key: 'bed', open: 'today', label: 'Wind down', time: '23:15', title: '😴 Phone down soon', body: 'Muscle is built asleep. Aim for 7–9 hours.' },
];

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

/** Minutes before bed by which these have to come: a warning after you're asleep saves nothing. */
const BEFORE_BED = { food: 90, core: 75, review: 60 };

/** When a reminder goes out: the time you picked or, until you pick one, a usual time that fits your sleep. */
export function timeOf(settings, key) {
  const usual = settings.times?.[key] || REMINDERS.find((r) => r.key === key).time;
  const sleep = settings.schedule;
  if (settings.times?.[key] || !sleep) return usual;
  if (key === 'weigh') return shiftTime(sleep.wake, 15);
  if (!BEFORE_BED[key]) return usual;
  const bed = toMin(sleep.bed) + (toMin(sleep.bed) < 12 * 60 ? 24 * 60 : 0); // 00:30 is after 23:00
  return fromMin(Math.min(toMin(usual), bed - BEFORE_BED[key]));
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
  { key: 'inbody', label: 'InBody day (9:00)' },
  { key: 'quit', label: 'Quit milestones' },
  { key: 'haircut', label: 'Haircut due (10:00)' },
  { key: 'timer', label: 'Timers (focus, habits, rest between sets)' },
  { key: 'away', label: `If you're away for days (${AWAY_TIME})` },
  { key: 'bills', label: 'Subscription charges (19:00, the day before)' },
];

/** Should this reminder go out on `day`? Today's is skipped once it's done. */
export function shouldRemind(key, state, day, today = dayKey()) {
  const isToday = day === today;
  // On vacation nothing can be lost, so the "save your day" nudges stay quiet.
  if ((key === 'core' || key === 'eat') && isVacation(state, day)) return false;
  switch (key) {
    case 'weigh':
      return !(isToday && state.body.weights[today] != null);
    case 'food':
      return !(isToday && state.body.food[today]?.kcal != null);
    case 'review':
      return !(isToday && isReviewed(state.journal[today]));
    case 'eat':
      // Only today, and only once your logged food shows you're far behind: no guessing for other days.
      return isToday && bulkShortfall(state, today) != null;
    case 'core':
      // No core habits picked: nothing to lose, so no warning.
      if (!coreHabitIds(state).length) return false;
      return !(isToday && (isPerfectDay(state, today) || isRestDay(state, today)));
    case 'train': {
      if (isToday && trainedOn(state, today)) return false;
      // This week's sessions are done: no more gym reminders until Monday.
      const week = weekVolume(state.training, today);
      if (week.sessions >= sessionsPerWeek(state.training) && weekStart(day) === week.from) return false;
      const usual = usualTrainingDays(state, today);
      return !usual || usual.has(parseDay(day).getDay());
    }
    default:
      return true;
  }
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
    const ids = state.badDays?.[today] ? minimumIds(state) : coreHabitIds(state);
    const missing = state.habits.filter((h) => ids.includes(h.id) && !done.includes(h.id)).map((h) => h.name);
    if (missing.length) return `Still to do: ${missing.join(', ')}. ${isFirstDay(state, today) ? 'No strikes on your first day, but every tick is XP.' : rulesOn(state, today).gentle || (rulesOn(state, today).shared && missing.length === 1 && ids.length > 2) ? 'It makes a perfect day.' : "Miss it and it's a strike."}`;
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
export const PUSHY = ['eat', 'core'];
export const isSupport = (state) => guideOf(state) === 'support';

/** Extra ones from your coach, by how much the last days ask for them (see pressure in guide.js). */
const PUSHES = [[], ['13:00'], ['12:30', '18:30']];
const APART = 45; // minutes between one of those and any other

/** A day's reminders, in order: [{ key, at: 'HH:MM', title, body, open }]. Your coach says them in its own voice. */
export function daysReminders(state, day, today = dayKey()) {
  const settings = state.reminders || {};
  const isToday = day === today;
  const coach = isCoach(state) && !isVacation(state, day) && !(isToday && state.badDays?.[today]);
  const level = coach ? progression(state, today).level : 1;
  const tone = toneOf(level);
  const name = state.alterName || 'Your Alter';
  const done = isToday ? state.completions[today] || [] : [];
  const core = coreHabitIds(state);
  const left = state.habits.filter((h) => core.includes(h.id) && !done.includes(h.id));

  const list = REMINDERS.filter((r) => !settings.off?.[r.key] && !(isSupport(state) && PUSHY.includes(r.key)) && shouldRemind(r.key, state, day, today) && !ignored(r.key, state, day, today)).map((r) => {
    const at = timeOf(settings, r.key);
    const usual = { key: r.key, open: r.open, at, title: reminderTitle(r, settings), body: reminderBody(r, state, day, today) };
    if (!coach) return usual;
    if (r.key === 'bed') {
      const { bed } = VOICES[Math.min(level, VOICES.length) - 1];
      return { ...usual, title: name, body: bed[(parseDay(day).getDate() + level) % bed.length].replace('{time}', at) };
    }
    if (r.key === 'core') return { ...usual, title: name, body: coachLine('last', tone, day, { habit: namesOf(isToday ? left : left.slice(0, 1)) }) };
    return { ...usual, title: name, body: coachLine(r.key, tone, day) };
  });

  if (coach && left.length) {
    PUSHES[pressure(state, today)].forEach((at, i) => {
      if (list.some((x) => Math.abs(toMin(x.at) - toMin(at)) < APART)) return;
      const habit = left[i % left.length].name;
      list.push({ key: `push${i}`, open: 'habits', at, title: name, body: coachLine('push', tone, day, { habit }, i) });
    });
  }
  return list.sort((a, b) => (a.at < b.at ? -1 : 1));
}

const namesOf = (habits) => (habits.length > 2 ? `${habits.length} core habits` : habits.map((h) => h.name).join(' and '));

/** Habits you asked to be reminded of, each at its time: they come whatever the other settings are. */
export function daysNudges(state, day, today = dayKey()) {
  if (isVacation(state, day)) return [];
  const level = progression(state, today).level;
  return Object.entries(state.prefs?.nudges || {}).flatMap(([id, at]) => {
    const h = state.habits.find((x) => x.id === id);
    if (!h || (day === today && (state.completions[today] || []).includes(id))) return [];
    return [{ key: `nudge-${id}`, open: 'habits', at, title: `${h.emoji} ${h.name}`, body: isCoach(state) ? coachLine('push', toneOf(level), day, { habit: h.name }) : 'The reminder you asked for.' }];
  });
}

/** Your word (guide.js): { at (ms), title, body, open } while it stands, or null. */
export function promiseReminder(state, nowMs) {
  const p = state.prefs?.promise;
  const h = p && state.habits.find((x) => x.id === p.id);
  if (!h || p.at <= nowMs || (state.completions[p.day] || []).includes(h.id)) return null;
  const at = new Date(p.at);
  const time = fromMin(at.getHours() * 60 + at.getMinutes());
  return { at: p.at, title: state.alterName || 'Your Alter', body: coachLine('due', toneOf(progression(state, dayKey(new Date(nowMs))).level), p.day, { habit: h.name, time }), open: 'habits' };
}

/** Changes whenever the scheduled reminders should change (settings, today's progress, the day). */
export function reminderKey(state, today = dayKey()) {
  const s = state.reminders || {};
  // The timers ring even with daily reminders off.
  const habitTimer = runningTimer(state);
  const asked = [state.prefs?.promise ?? null, daysNudges(state, today, today)];
  if (!s.on) return JSON.stringify(['off', state.timer?.endsAt ?? null, habitTimer, asked]);
  return JSON.stringify([
    today,
    s,
    state.alterName,
    asked,
    daysReminders(state, today, today),
    weekVolume(state.training, today).sessions,
    usualTrainingDays(state, today) ? [...usualTrainingDays(state, today)] : null,
    nextInbody(state, today).due,
    (state.quits || []).map((q) => [q.name, q.startedAt]),
    haircutStatus(state, today)?.dueOn ?? null,
    state.timer?.endsAt ?? null,
    habitTimer,
    (state.money?.subs || []).map((s) => [s.name, s.amount, s.dayOfMonth, s.until]),
    (state.vacations || []).map((v) => [v.from, v.to]),
    !!state.badDays?.[today] && minimumDone(state, today),
  ]);
}
