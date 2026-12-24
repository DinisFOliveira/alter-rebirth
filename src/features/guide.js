/**
 * How the app treats you (pure logic): state.prefs.guide is 'support' or 'coach', or nothing until you have chosen.
 * Support measures and stays quiet. Coach speaks first: it asks for one habit at a time, takes your word for when, comes
 * back at that time, and when a habit slips it asks why and changes something.
 *
 * What it keeps, all in state.prefs: promise { id, at, day }, whys { day: { id, why } }, nudges { habitId: 'HH:MM' }
 * and dropped { day, ids } (what you said no to today).
 */
import { fromMin, nowHHMM, shiftTime, toMin } from './clock';
import { dayKey, parseDay, shiftDay } from './dates';
import { missingHabits } from './alterLines';
import { PLAN_HABITS, nameKey } from './habitPresets';
import { coreFor, coreHabitIds } from './program';
import { nightStart } from './sleep';
import { usualTime } from './tickTimes';
import { isVacation, lowMoodDays } from './wellbeing';

export const GUIDES = [
  { key: 'support', icon: 'stats-chart', name: 'Support', line: 'Shows your numbers and stays out of the way.' },
  { key: 'coach', icon: 'megaphone', name: 'Coach', line: 'Speaks first, holds you to your word and does not let things slide.' },
];

export const guideOf = (state) => GUIDES.find((g) => g.key === state.prefs?.guide)?.key ?? null;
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

/**
 * The core habit to ask for now, or null: first the ones whose usual time has gone by, the latest first, then the ones
 * with no usual time. One whose hour is still to come isn't late, so it is left alone until the evening.
 */
export function nextUp(state, now) {
  const today = dayKey(now);
  const core = coreHabitIds(state);
  const no = state.prefs?.dropped?.day === today ? state.prefs.dropped.ids : [];
  const time = nowHHMM(now);
  const late = (h) => {
    if (nameKey(h.name) === WEIGH && time >= '12:00') return 0; // a morning thing: later it still counts, but comes last
    const at = usualTime(state, h.id);
    if (!at) return time >= '12:00' ? 0 : -1;
    return toMin(time) - toMin(at);
  };
  const left = missingHabits(state, now).filter((h) => core.includes(h.id) && !no.includes(h.id));
  if (time >= '20:00') return left[0] ?? null;
  return left.map((h) => ({ h, by: late(h) })).filter((x) => x.by >= 0).sort((a, b) => b.by - a.by)[0]?.h ?? null;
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
  { key: 'mood', label: "Didn't feel like it" },
  { key: 'much', label: "It's too much" },
];

const DAYS_KEPT = 60;

/** prefs.whys with today's answer in it; old ones go. */
export function withWhy(state, today, id, why) {
  const first = shiftDay(today, -DAYS_KEPT);
  const kept = Object.fromEntries(Object.entries(state.prefs?.whys || {}).filter(([d]) => d >= first));
  return { ...kept, [today]: { id, why } };
}

/** When a daily nudge for a habit makes sense: a little before you usually do it, or else a while after waking up. */
export function nudgeTime(state, habitId) {
  const usual = usualTime(state, habitId);
  if (usual) return shiftTime(usual, -10);
  const wake = state.reminders?.schedule?.wake;
  return wake ? shiftTime(wake, 60) : '09:00';
}

/** Core habits you keep leaving out: missed on at least five of the last seven days that counted. The first one, or null. */
export function heavyHabit(state, today) {
  const ids = coreHabitIds(state);
  if (ids.length < 2) return null;
  const from = state.program?.judgeFrom ?? today;
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, -1 - i)).filter((d) => d >= from && !isVacation(state, d) && !state.badDays?.[d]);
  const missed = (id) => days.filter((d) => coreFor(state, d).includes(id) && !(state.completions?.[d] || []).includes(id)).length;
  const id = ids.map((x) => ({ x, n: missed(x) })).filter(({ n }) => n >= 5).sort((a, b) => b.n - a.n)[0]?.x;
  return state.habits.find((h) => h.id === id) ?? null;
}
