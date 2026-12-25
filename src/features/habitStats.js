/**
 * How each habit is going (pure logic, no UI), from the ticks alone: its strength, its plant in the garden,
 * streaks, milestones, the last half year and which habit goes with your fuller days.
 */
import { shiftDay, daysBetween, parseDay } from './dates';
import { PLAN_HABITS, nameKey } from './habitPresets';
import { perObject } from './memo';
import { timesOf } from './habitWeek';
import { habitParts, habitStreak, habitWeekStreak, isDayOff, isWeekOff, isWeekly } from './store';
import { usualTime } from './tickTimes';
import { sessionsPerWeek } from './training';

// ---------- Strength ----------

/**
 * Strength goes from 0 to 100. A day done closes 3% of what is missing, a day without it loses 2% of what
 * there is: two months of nearly every day reach 80, and one miss barely shows. Vacation and rough days count
 * only if you did it anyway.
 */
const KEEP_DONE = 0.97;
const KEEP_MISS = 0.98;

/** What the habit looks like in the garden. In a row, they come on the 1st, 7th, 21st and 50th time. */
export const STAGES = [
  { name: 'Seed', from: 0 },
  { name: 'Sprout', from: 0 },
  { name: 'Young plant', from: 19 },
  { name: 'Half grown', from: 47 },
  { name: 'Fully grown', from: 78 },
];
/** A plant goes back a size only this far under the line where it grew, and one size at most: it never dies. */
const SLACK = 15;

const WEEKS = 26;

/** The days since the first tick up to today, and which of them don't count (away, or a rough day). Kept for one state. */
const calendars = perObject(() => new Map());
function calendar(state, today) {
  const known = calendars(state);
  if (!known.has(today)) {
    const ticks = {};
    let first = today;
    for (const day of Object.keys(state.completions || {}).sort()) {
      if (day > today) break;
      for (const id of new Set(state.completions[day] || [])) {
        if (!ticks[id]) ticks[id] = [];
        ticks[id].push(day);
        if (day < first) first = day;
      }
    }
    const days = [];
    for (let d = first; d <= today; d = shiftDay(d, 1)) days.push(d);
    const off = days.map((d) => isDayOff(state, d));
    const exams = (state.vacations || []).some((v) => v.why === 'exams');
    known.set(today, { ticks, days, off, exams, paused: state.pauses || {}, weekday: (parseDay(first).getDay() + 6) % 7, stats: new Map() });
  }
  return known.get(today);
}

/** The days that don't count for a habit: its own when it was turned off, and in exams only for the ones they don't ask for. */
const offFor = (state, { days, off, exams, paused }, habit) => (exams || paused[habit.id] ? days.map((d) => isDayOff(state, d, habit.id)) : off);

/** How many times a week a habit asks for: as many as it says, the workouts of your program for a daily Gym, or every day. */
function timesAWeek(state, habit) {
  if (isWeekly(habit)) return timesOf(habit);
  if (nameKey(habit.name) !== nameKey(PLAN_HABITS.gym)) return 7;
  const n = state.training ? sessionsPerWeek(state.training) : 7;
  return n >= 1 ? n : 7;
}

/** Strength day by day since the first time, with the size of the plant. */
function grow({ days, off, weekday }, from, done, habit, times) {
  const weekly = isWeekly(habit) && times === 1;
  const gain = 1 - KEEP_DONE ** (7 / times);
  let value = 0;
  let stage = 0;
  let best = 0;
  let inWeek = 0; // for a weekly habit: done since Monday
  let offInWeek = 0;
  let idle = 0; // days that count since the last time
  const series = [];
  for (let i = from; i < days.length; i += 1) {
    const isToday = i === days.length - 1;
    const monday = (weekday + i) % 7 === 0;
    const sunday = (weekday + i) % 7 === 6;
    if (monday) {
      inWeek = 0;
      offInWeek = 0;
    }
    const did = done.has(days[i]);
    if (off[i]) offInWeek += 1;
    if (did) {
      if (!weekly || !inWeek) value += (100 - value) * gain;
      inWeek += 1;
      idle = 0;
    } else if (!isToday && !off[i]) {
      idle += 1;
      if (weekly) {
        // The week is judged when it ends, unless you were away in it.
        if (sunday && !inWeek && !offInWeek) value *= KEEP_MISS ** 7;
      } else if (times === 7) value *= KEEP_MISS;
      else {
        // Days of rest are part of a program: only a week short of workouts counts.
        let had = 0;
        let asked = times;
        for (let k = Math.max(from, i - 6); k <= i; k += 1) {
          if (done.has(days[k])) had += 1;
          else if (off[k]) asked -= 1;
        }
        if (i - from >= 6 && had < asked) value *= KEEP_MISS;
      }
    }
    if (did && !stage) stage = 1;
    while (stage && stage < STAGES.length - 1 && value >= STAGES[stage + 1].from) stage += 1;
    best = Math.max(best, stage);
    if (stage > 1 && stage >= best && value < STAGES[stage].from - SLACK) stage -= 1;
    series.push({ day: days[i], value, stage, did });
  }
  return { series, idle };
}

// ---------- Milestones ----------

const MILESTONES = [1, 7, 21, 50, 100, 200, 365, 500, 1000];
const AFTER = 500; // and then every 500

/** The highest milestone in `total` times (0 before the first), and the next one. */
export function milestoneAt(total) {
  const top = MILESTONES[MILESTONES.length - 1];
  if (total >= top) {
    const last = top + Math.floor((total - top) / AFTER) * AFTER;
    return { last, next: last + AFTER };
  }
  const next = MILESTONES.find((m) => m > total);
  return { last: MILESTONES[MILESTONES.indexOf(next) - 1] ?? 0, next };
}

// ---------- One habit ----------

/** The most times in a row, `step` days apart; the ones missed in between that were off don't end it. */
const longestRun = (keys, step, off) => {
  const follows = (a, b) => {
    let d = shiftDay(a, step);
    while (d < b && off(d)) d = shiftDay(d, step);
    return d >= b;
  };
  let best = 0;
  let run = 0;
  keys.forEach((k, i) => {
    run = i && follows(keys[i - 1], k) ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
};

/** The Mondays of the weeks a habit was done as many times as it asked for; `list` are its days, in order. */
function fullWeeks(habit, list) {
  const had = {};
  for (const day of list) {
    const monday = shiftDay(day, -((parseDay(day).getDay() + 6) % 7));
    had[monday] = (had[monday] || 0) + 1;
  }
  return Object.keys(had).filter((monday) => had[monday] >= timesOf(habit, monday));
}

/** The last 26 weeks of a habit, Monday first: a list of weeks of 7 { day, kind }. */
export function heatMap(state, habit, today) {
  const cal = calendar(state, today);
  const { ticks, days } = cal;
  const off = offFor(state, cal, habit);
  const done = new Set(ticks[habit.id] || []);
  const first = ticks[habit.id]?.[0];
  const offDays = new Set(days.filter((_, i) => off[i]));
  const parts = !!habitParts(habit);
  const monday = shiftDay(today, -((parseDay(today).getDay() + 6) % 7));
  return Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (__, i) => {
      const day = shiftDay(monday, (w - WEEKS + 1) * 7 + i);
      let kind = 'miss';
      if (day > today) kind = 'future';
      else if (done.has(day)) kind = 'done';
      else if (parts && state.parts?.[day]?.[habit.id]?.length) kind = 'part';
      else if (!first || day < first) kind = 'before';
      else if (day === today) kind = 'open';
      else if (offDays.has(day)) kind = 'off';
      return { day, kind };
    })
  );
}

/** Everything about one habit up to `today`. Safe with a habit never done: zeros and empty lists. */
export function habitStats(state, habit, today) {
  const cal = calendar(state, today);
  if (cal.stats.has(habit)) return cal.stats.get(habit);
  const off = offFor(state, cal, habit);
  const list = cal.ticks[habit.id] || [];
  const done = new Set(list);
  const total = list.length;
  const first = list[0] ?? null;
  const weekly = isWeekly(habit);
  const times = timesAWeek(state, habit);
  const once = weekly && times === 1;
  const from = first ? daysBetween(cal.days[0], first) : cal.days.length;
  const { series, idle } = grow({ ...cal, off }, from, done, habit, times);
  const last = series[series.length - 1];
  const now = parseDay(today);
  // Share of the Mondays, Tuesdays... it was done on; for one done once a week, of the times it was done.
  const weekdays = Array.from({ length: 7 }, () => ({ done: 0, of: once ? total : 0 }));
  for (let i = from; i < cal.days.length; i += 1) {
    const at = weekdays[(cal.weekday + i) % 7];
    const did = done.has(cal.days[i]);
    if (did) at.done += 1;
    if (!once && (did || (!off[i] && cal.days[i] < today))) at.of += 1;
  }
  // Leaning starts after about two misses in its own rhythm, and is complete some ten later (four for a weekly one).
  const gap = idle / (7 / times);
  const month = series.length > 30 ? series[series.length - 31].value : 0;
  const stats = {
    id: habit.id,
    first,
    total,
    age: series.length, // days since the first time, today included
    doneToday: done.has(today),
    streak: weekly ? habitWeekStreak(state, habit.id, now) : habitStreak(state, habit.id, now),
    best: weekly
      ? longestRun(fullWeeks(habit, list), 7, (monday) => isWeekOff(state, shiftDay(monday, 6), habit.id))
      : longestRun(list, 1, (d) => isDayOff(state, d, habit.id)),
    unit: weekly ? 'week' : 'day',
    times,
    strength: Math.round(last?.value ?? 0),
    stage: last?.stage ?? 0,
    lean: Math.max(0, Math.min(1, (gap - 2) / (times === 1 ? 4 : 10))),
    // Points up in the last 30 days, or since the first time.
    up: last ? Math.round(last.value) - Math.round(month) : 0,
    last30: series.slice(-30).filter((d) => d.did).length,
    series,
    weekdays,
    milestone: milestoneAt(total),
    usual: usualTime(state, habit.id),
  };
  cal.stats.set(habit, stats);
  return stats;
}

// ---------- What is about to grow ----------

const SOON = 5; // times

/**
 * The plant that is closest to its next size, in words, when a few more times are enough: "Read: 2 more and it
 * grows". `list`: [{ habit, stats }]. Null when none is close.
 */
export function nextBloom(list) {
  let found = null;
  for (const { habit, stats } of list) {
    const to = stats.stage + 1;
    if (!stats.total || to >= STAGES.length) continue;
    const value = stats.series[stats.series.length - 1].value;
    // The same sum as in grow(): every time closes a part of what is missing.
    const keep = KEEP_DONE ** (7 / stats.times);
    const left = Math.max(1, Math.ceil(Math.log((100 - STAGES[to].from) / (100 - value)) / Math.log(keep) - 1e-9));
    if (left <= SOON && (!found || left < found.left)) found = { left, text: `${habit.name}: ${left} more and it ${to === STAGES.length - 1 ? 'is fully grown' : 'grows'}` };
  }
  return found && found.text;
}

// ---------- The party ----------

const PARTY_FROM = 7; // on the first day every habit is a first time: no party for those

/**
 * Habits that reached a milestone today or yesterday and had no party for it yet: [{ habit, times }].
 * habit.cheered is the last one that did, so unticking and ticking again brings no second one.
 */
export function milestonesToCheer(state, today) {
  const { ticks } = calendar(state, today);
  const since = shiftDay(today, -1);
  return state.habits.flatMap((habit) => {
    const list = ticks[habit.id] || [];
    const { last } = milestoneAt(list.length);
    return last >= PARTY_FROM && (habit.cheered || 0) < last && list[last - 1] >= since ? [{ habit, times: last }] : [];
  });
}

const WORDS = {
  7: 'It has roots now.',
  21: 'It is starting to feel normal.',
  50: 'This is just something you do.',
  100: 'Three digits. Few people get here.',
  200: 'Two hundred small wins.',
  365: "A whole year's worth.",
  500: 'This is who you are.',
  1000: 'One thousand. Nothing to add.',
};
const PLANTS = ['🌱', '🌱', '🌿', '🌷', '🌳'];

/** The words of the party for one or more milestones at once. */
export function milestoneParty(state, list, today) {
  const key = `habit-${list.map((x) => `${x.habit.id}-${x.times}`).join('-')}`;
  if (list.length > 1) return { key, emoji: '🌳', title: `${list.length} milestones`, sub: list.map((x) => `${x.habit.name} ${x.times}`).join(' · ') };
  const [{ habit, times }] = list;
  return { key, emoji: PLANTS[habitStats(state, habit, today).stage], title: `${habit.name}, ${times} times`, sub: WORDS[times] ?? 'And still going.' };
}

// ---------- What goes with your fuller days ----------

const LOOK_BACK = 120;
const MIN_DAYS = 21;
const MIN_SIDE = 5;
const MIN_GAP = 0.15; // 15 points
const SURE = 2.6; // times the gap has to beat its own margin of error

/**
 * The daily habit whose days have most of the other habits done too: { habit, with, without, days } (shares from
 * 0 to 1), or null while nothing stands out. A habit's own tick never counts for it. It says they go together, not why.
 * Days with nothing ticked are left out: the app wasn't opened, and they would make every habit look good.
 */
export function bestCompany(state, today) {
  const { ticks } = calendar(state, today);
  const habits = state.habits.filter((h) => !isWeekly(h) && ticks[h.id]);
  if (habits.length < 3) return null;
  const start = state.program?.startDay || today;
  const days = [];
  for (let n = 1; n <= LOOK_BACK; n += 1) {
    const d = shiftDay(today, -n);
    if (d < start) break;
    if (!isDayOff(state, d) && habits.some((h) => state.completions[d]?.includes(h.id))) days.push(d);
  }
  let found = null;
  for (const habit of habits) {
    const sides = [[], []]; // without, with
    for (const d of days) {
      if (d < ticks[habit.id][0]) continue;
      const others = habits.filter((h) => h !== habit && ticks[h.id][0] <= d);
      if (others.length < 2) continue;
      const done = state.completions[d];
      sides[done.includes(habit.id) ? 1 : 0].push(others.filter((h) => done.includes(h.id)).length / others.length);
    }
    const [without, withIt] = sides;
    if (withIt.length + without.length < MIN_DAYS || Math.min(withIt.length, without.length) < MIN_SIDE) continue;
    const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const spread = (xs, m) => xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1) / xs.length;
    const [a, b] = [mean(withIt), mean(without)];
    const gap = a - b;
    if (gap < MIN_GAP || gap < SURE * Math.sqrt(spread(withIt, a) + spread(without, b))) continue;
    if (!found || gap > found.with - found.without) found = { habit, with: a, without: b, days: withIt.length + without.length };
  }
  return found;
}
