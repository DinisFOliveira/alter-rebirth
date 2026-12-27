/**
 * How the app treats you (pure logic): state.prefs.guide is 'support' or 'coach', or nothing until you have chosen.
 * Support measures and stays quiet. Coach speaks first: it asks for one habit at a time, takes your word for when, comes
 * back at that time, and when a habit slips it asks why and changes something.
 *
 * What it keeps, all in state.prefs: why (your own words), promise { id, at, day }, whys { day: { id, why } },
 * nudges { habitId: when it reminds you, see habitReminders.js }, dropped { day, ids } (what you said no to today), weekHabit { id, from } (the one your
 * last week's story picked) and tidied { habitId: day } (what you said to keep, see tidy below).
 */
import { fromMin, nowHHMM, shiftTime, toMin } from './clock';
import { dayKey, parseDay, shiftDay } from './dates';
import { missingHabits } from './alterLines';
import { MANY, automatic, canRemind } from './habitReminders';
import { PLAN_HABITS, isWeekly, nameKey } from './habitPresets';
import { isGym } from './habitWeek';
import { coreFor, coreHabitIds } from './program';
import { progression } from './progression';
import { nightStart } from './sleep';
import { usualTime } from './tickTimes';
import { sessionsPerWeek } from './training';
import { isVacation, lowMoodDays } from './wellbeing';

export const GUIDES = [
  { key: 'support', icon: 'stats-chart', name: 'Support', line: 'Shows your numbers and stays out of the way.' },
  { key: 'coach', icon: 'megaphone', name: 'Coach', line: 'Speaks first, holds you to your word and does not let things slide.' },
];

export const guideOf = (state) => GUIDES.find((g) => g.key === state.prefs?.guide)?.key ?? null;
/** Its name inside a sentence: "your alter" until you give it one. */
export const alterCalled = ({ alterName }) => (!alterName || alterName === 'Your Alter' ? 'your alter' : alterName);

export const isCoach = (state) => guideOf(state) === 'coach';

// ---------- How hard to push ----------

/** What a past day missed of its core habits: 1 for a bad day, half for just one left out of three or more, 0 for a kept one. */
function missOf(state, day) {
  const ids = coreFor(state, day);
  if (!ids.length || isVacation(state, day) || state.badDays?.[day]) return null;
  const done = state.completions?.[day] || [];
  const left = ids.filter((id) => !done.includes(id)).length;
  return left ? (left === 1 && ids.length > 2 ? 0.5 : 1) : 0;
}

/**
 * How much the last days ask for a push: 0 all fine, 1 slipping (two bad days of the last three), 2 failing (four of the
 * last seven). Never on rough days, on vacation or when your mood has been low: pushing then does harm.
 */
export function pressure(state, today) {
  if (state.badDays?.[today] || isVacation(state, today) || lowMoodDays(state, today) >= 2) return 0;
  const from = state.program?.judgeFrom ?? today;
  const missed = (n) => {
    let sum = 0;
    for (let i = 1; i <= n; i += 1) {
      const day = shiftDay(today, -i);
      if (day >= from) sum += missOf(state, day) ?? 0;
    }
    return sum;
  };
  if (missed(7) >= 4) return 2;
  return missed(3) >= 2 ? 1 : 0;
}

// ---------- One thing at a time ----------

/** What you chose yourself: last night's focus for today, and what your week's story said to work on. */
export function chosen(state, today) {
  const week = state.prefs?.weekHabit;
  return [state.journal?.[shiftDay(today, -1)]?.focusHabit, week && shiftDay(week.from, 7) > today ? week.id : null].filter(Boolean);
}

/**
 * The habit to ask for now, or null: first what you chose, then the core ones whose usual time has gone by, the latest
 * first, then the ones with no usual time. One whose hour is still to come isn't late, so it is left alone until the evening.
 * `dropped`: the ones to leave out, instead of those you said "not today" to.
 */
export function nextUp(state, now, dropped = null) {
  const today = dayKey(now);
  // On the way back after a relapse, one or two are enough: with those done it stops asking.
  const { restart, todayNear } = progression(state, today);
  const core = restart && todayNear ? [] : coreFor(state, today);
  const no = dropped ?? (state.prefs?.dropped?.day === today ? state.prefs.dropped.ids : []);
  const time = nowHHMM(now);
  const late = (h) => {
    if (nameKey(h.name) === WEIGH && time >= '12:00') return 0; // a morning thing: later it still counts, but comes last
    const at = usualTime(state, h.id);
    if (!at) return time >= '12:00' ? 1 : -1;
    return toMin(time) - toMin(at);
  };
  const mine = chosen(state, today);
  const place = (h) => (mine.includes(h.id) ? mine.indexOf(h.id) : mine.length);
  const left = missingHabits(state, now).filter((h) => (core.includes(h.id) || mine[0] === h.id) && !no.includes(h.id));
  // In the evening everything left counts, still in the order you usually do it.
  const due = left.map((h) => ({ h, by: late(h) })).filter((x) => time >= '20:00' || x.by >= 0);
  return due.sort((a, b) => place(a.h) - place(b.h) || b.by - a.by)[0]?.h ?? null;
}

const WEIGH = nameKey(PLAN_HABITS.weighIn);

/** Times to do it later today, 'HH:MM', at most three: your usual hour for it, in an hour, and round ones before bed. */
export function laterTimes(state, now, habitId) {
  const from = now.getHours() * 60 + now.getMinutes();
  const night = toMin(nightStart(state));
  const last = (night < 12 * 60 ? 24 * 60 : night) - 30;
  const usual = usualTime(state, habitId);
  const wanted = [usual ? toMin(usual) : null, Math.ceil((from + 60) / 15) * 15, 13 * 60, 18 * 60, 20 * 60, 21 * 60 + 30];
  const out = [];
  for (const m of wanted) {
    if (m == null || m < from + 20 || m > last || out.some((x) => Math.abs(x - m) < 45)) continue;
    out.push(m);
    if (out.length === 3) break;
  }
  return out.sort((a, b) => a - b).map(fromMin);
}

/** 'HH:MM' on a day, in milliseconds. */
export function timeOn(day, hhmm) {
  const at = parseDay(day);
  at.setHours(0, toMin(hhmm), 0, 0);
  return at.getTime();
}

/** Your word: { habit, time, broken } while it stands, or null when there is none, it is done or its day is over. */
export function promiseNow(state, now) {
  const p = state.prefs?.promise;
  const today = dayKey(now);
  if (!p || p.day !== today) return null;
  const habit = state.habits.find((h) => h.id === p.id);
  if (!habit || (state.completions?.[today] || []).includes(p.id)) return null;
  return { habit, time: nowHHMM(new Date(p.at)), broken: now.getTime() >= p.at };
}

// ---------- Why it slipped ----------

/** The answers to "what got in the way?". Each one changes something: that is why it asks. */
export const WHYS = [
  { key: 'forgot', label: 'I forgot' },
  { key: 'time', label: 'No time' },
  { key: 'phone', label: 'My phone' },
  { key: 'mood', label: "Didn't feel like it" },
  { key: 'much', label: 'Too much' },
  { key: 'ill', label: "I'm ill" },
];

/** The ones that make sense for a habit: "I forgot" promises a daily reminder, and Sleep has none (see canRemind). */
export const whysFor = (habit) => WHYS.filter(({ key }) => key !== 'forgot' || canRemind(habit));

const DAYS_KEPT = 60;

/** prefs.whys with today's answer in it; old ones go. */
export function withWhy(state, today, id, why) {
  const first = shiftDay(today, -DAYS_KEPT);
  const kept = Object.fromEntries(Object.entries(state.prefs?.whys || {}).filter(([d]) => d >= first));
  return { ...kept, [today]: { id, why } };
}

/** The answer you gave three times or more in the last three weeks: { why, times, id (the habit it is about most) }, or null. */
export function whyPattern(state, today) {
  const first = shiftDay(today, -21);
  const said = Object.entries(state.prefs?.whys || {}).filter(([d, w]) => d > first && d <= today && w.why !== 'ill').map(([, w]) => w);
  const top = (list, key) => {
    const n = {};
    for (const x of list) n[x[key]] = (n[x[key]] || 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  };
  const [why, times] = top(said, 'why') ?? [];
  if (!times || times < 3) return null;
  return { why, times, id: top(said.filter((w) => w.why === why), 'id')[0] };
}

/** When a daily nudge for a habit makes sense: a little before you usually do it, or else a while after waking up. */
export function nudgeTime(state, habitId) {
  const usual = usualTime(state, habitId);
  if (usual) return shiftTime(usual, -10);
  const wake = state.reminders?.schedule?.wake;
  return wake ? shiftTime(wake, 60) : '09:00';
}

// ---------- What you don't use leaves ----------

const ASK_AGAIN = 60; // days before asking about the same habit again
const ONE_A_WEEK = 7;
const UNUSED = 14;
const LONG = 60;
const AUTOMATIC = 0.95;

/**
 * One question a week, at most, to keep the app no bigger than you need: { kind, habit } or null.
 * - 'many': your core habits can send you many notifications; { count }. It comes first, and only once.
 * - 'rest': Gym asks every day and your program doesn't, so every day of rest looks like a miss ({ times }: its workouts a week).
 * - 'heavy': a core habit missed on five of the last seven days that counted. It costs you every day and gives nothing.
 * - 'unused': a habit not done in two weeks.
 * - 'automatic': a core habit done practically every day for two months. It is yours now, and its place can go to a harder one.
 */
export function tidy(state, today) {
  const count = automatic(state).length;
  if (count >= MANY && !state.prefs?.quietAsked) return { kind: 'many', count };
  const from = state.program?.judgeFrom ?? today;
  const kept = state.prefs?.tidied || {};
  if (pressure(state, today) === 2 || Object.values(kept).some((d) => d > shiftDay(today, -ONE_A_WEEK))) return null;
  // One you turned off says nothing about how it goes.
  const open = (h) => h && !(kept[h.id] > shiftDay(today, -ASK_AGAIN)) && !(state.pauses?.[h.id] || []).some((p) => p.to > shiftDay(today, -UNUSED));
  const find = (id) => state.habits.find((h) => h.id === id);
  const counted = (n) => Array.from({ length: n }, (_, i) => shiftDay(today, -1 - i)).filter((d) => d >= from && !isVacation(state, d) && !state.badDays?.[d]);
  const did = (id, days) => days.filter((d) => (state.completions?.[d] || []).includes(id)).length;
  const core = coreHabitIds(state);

  const gym = state.habits.find((h) => isGym(h) && !isWeekly(h));
  const times = gym && state.training ? sessionsPerWeek(state.training) : 7;
  const trains = counted(UNUSED).some((d) => state.training?.sessions?.[d]?.finished);
  if (open(gym) && trains && times >= 1 && times < 7) return { kind: 'rest', habit: gym, times };

  const week = counted(7);
  if (core.length > 1 && week.length >= 6) {
    const missed = core.map((id) => ({ id, n: week.filter((d) => coreFor(state, d).includes(id)).length - did(id, week) }));
    const worst = missed.filter((x) => x.n >= 5 && open(find(x.id))).sort((a, b) => b.n - a.n)[0];
    if (worst) return { kind: 'heavy', habit: find(worst.id) };
  }
  const fortnight = counted(UNUSED);
  // Only one you did use at some point, or have had around for two weeks: a habit added yesterday is not a leftover.
  if (fortnight.length >= UNUSED - 2) {
    const old = state.habits.find((h) => !core.includes(h.id) && open(h) && !isWeekly(h) && !did(h.id, fortnight) && !(state.completions?.[today] || []).includes(h.id) && (h.added ? h.added < shiftDay(today, -UNUSED) : true));
    if (old) return { kind: 'unused', habit: old };
  }
  const long = counted(LONG);
  if (core.length > 2 && long.length >= LONG - 5) {
    const done = core.find((id) => open(find(id)) && coreFor(state, long[long.length - 1]).includes(id) && did(id, long) >= long.length * AUTOMATIC);
    if (done) return { kind: 'automatic', habit: find(done) };
  }
  return null;
}
