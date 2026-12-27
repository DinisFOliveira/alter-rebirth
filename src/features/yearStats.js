/**
 * The whole year as a story (played by WeekStory.js, drawn by YearPages.js): its pages, worked out from what is recorded.
 * A page with nothing to show isn't there.
 */
import { stageIndexFor, stages } from './alter';
import { fmtDuration } from './clock';
import { daysBetween, parseDay, shiftDay } from './dates';
import { perObject } from './memo';
import { eur } from './money';
import { hasCore, isPerfectDay } from './program';
import { progression } from './progression';
import { quitLook } from './quitRules';
import { sleepGoal } from './habitGoals';
import { sleepMinutes } from './sleep';
import { exerciseHistory, hasWork, prsOn, sessionKg } from './training';
import { ladder, liftOf, weightText } from './strength';
import { lightOf } from './weekStats';

const DAY = 24 * 60 * 60 * 1000;
/** Fewer days than this are no story yet. */
export const YEAR_MIN = 7;
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const SHOWN = 5;

const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const plural = (n, one, many = `${one}s`) => `${thousands(n)} ${n === 1 ? one : many}`;
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
const most = (items, points) => items.reduce((best, x) => (best === null || points(x) > points(best) ? x : best), null);
const monthName = (year, m) => new Date(year, m, 1).toLocaleDateString('en-GB', { month: 'long' });

/** The days of a year the app has seen so far: { from, to }, or null with too few. */
export function yearSpan(state, year, today) {
  const start = state.program?.startDay || today;
  const from = start > `${year}-01-01` ? start : `${year}-01-01`;
  const to = today < `${year}-12-31` ? today : `${year}-12-31`;
  return from <= to && daysBetween(from, to) + 1 >= YEAR_MIN ? { from, to } : null;
}

/** The year whose story is on its door: this one from the 26th of December, the last one until the 14th of January. Null the rest of the time. */
export function yearToShow(state, today) {
  const year = Number(today.slice(0, 4));
  const date = today.slice(5);
  const show = date >= '12-26' ? year : date <= '01-14' ? year - 1 : null;
  return show && yearSpan(state, show, today) ? show : null;
}

/**
 * The year cut into columns: its months, from the first one with the app on. A year that only just began goes by weeks.
 * [{ letter, days }], each day with the `row` it goes in, of `rows`.
 */
function columnsOf(days, year) {
  const first = days[0].month;
  if (days[days.length - 1].month - first >= 2) {
    const columns = MONTHS.slice(first).map((letter, i) => ({ letter, days: days.filter((d) => d.month === first + i).map((d) => ({ ...d, row: d.date - 1 })) }));
    return { rows: 31, columns };
  }
  const weekday = (parseDay(days[0].day).getDay() + 6) % 7;
  const columns = Array.from({ length: Math.ceil((weekday + days.length) / 7) }, (_, w) => {
    const own = days.map((d, i) => ({ ...d, row: (weekday + i) % 7, week: Math.floor((weekday + i) / 7) })).filter((d) => d.week === w);
    return { letter: new Date(year, own[0].month, own[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), days: own };
  });
  return { rows: 7, columns };
}

function daysPage(state, y) {
  let run = 0;
  let best = 0;
  for (const d of y.days) {
    if (d.kind === 'perfect') run += 1;
    else if (d.kind === 'part' && d.counts) run = 0;
    best = Math.max(best, run);
  }
  const page = { key: 'yearDays', columns: y.columns, rows: y.rows };
  if (!y.perfect) return { ...page, big: thousands(y.ticks), title: y.ticks === 1 ? 'habit done' : 'habits done', text: 'Every one of them a light, however small.' };
  return { ...page, big: `${y.perfect}`, of: `of ${y.counted}`, title: y.perfect === 1 ? 'perfect day' : 'perfect days', text: best > 1 ? `Your longest run: ${best} in a row.` : 'One light on, and it stays on.' };
}

function habitsPage(state, y) {
  const counts = {};
  for (const { day } of y.days) for (const id of state.completions?.[day] || []) counts[id] = (counts[id] || 0) + 1;
  const all = [...(state.habits || []), ...(state.archivedHabits || [])];
  const list = Object.entries(counts)
    .map(([id, count]) => ({ habit: all.find((h) => h.id === id), count }))
    .filter((x) => x.habit)
    .sort((a, b) => b.count - a.count)
    .slice(0, SHOWN);
  if (!list.length || y.ticks < 10) return null;
  return { key: 'yearHabits', list, big: thousands(y.ticks), title: 'habits done', text: `${list[0].habit.name} the most: ${plural(list[0].count, 'time')}.` };
}

/** The exercise whose best grew the most in the year, { name, from, to } in kg, or null. */
function grownLift(training, from, to) {
  const names = new Set(Object.entries(training?.sessions || {}).flatMap(([d, s]) => (d >= from && d <= to ? s.exercises.map((e) => e.name) : [])));
  const lifts = [...names].flatMap((name) => {
    const line = liftOf(training, name);
    if (line?.unit !== 'kg' || exerciseHistory(training, name).length < 4) return [];
    const points = line.points.filter((p) => p.day >= from && p.day <= to);
    if (points.length < 4) return [];
    const best = Math.max(...points.map((p) => p.v));
    return [{ name, from: Math.floor(points[0].v), to: Math.floor(best), part: best / points[0].v }];
  });
  const lift = most(lifts, (l) => l.part);
  return lift && lift.to > lift.from ? lift : null;
}

function trainPage(state, y) {
  const days = y.days.filter((d) => hasWork(state.training?.sessions?.[d.day]));
  if (days.length < 3) return null;
  const kg = sum(days.map((d) => sessionKg(state.training.sessions[d.day])));
  const records = sum(days.map((d) => prsOn(state.training, d.day).length));
  const lift = grownLift(state.training, y.from, y.to);
  const [big, of] = kg >= 1000 ? weightText(kg).split(' ') : [`${days.length}`, null];
  const than = ladder(kg).last;
  return {
    key: 'yearTrain',
    bars: y.columns.map((c) => ({ letter: c.letter, value: c.days.filter((d) => days.some((x) => x.day === d.day)).length })),
    workouts: days.length,
    big,
    of,
    title: of ? 'lifted' : 'workouts',
    text: than ? `More than ${than.name}.` : 'Every one of them counts.',
    facts: [
      { icon: 'barbell', text: plural(days.length, 'workout') + (records ? `, ${plural(records, 'record')}` : '') },
      lift ? { icon: 'trending-up', text: `${lift.name}: from ${lift.from} to ${lift.to} kg` } : null,
    ].filter(Boolean),
    line: `${plural(days.length, 'workout')}${of ? ` · ${big} ${of}` : ''}`,
  };
}

function sleepPage(state, y) {
  const nights = y.days.map((d) => ({ day: d.day, mins: sleepMinutes(state.sleep?.[d.day]) })).filter((n) => n.mins > 0);
  if (nights.length < YEAR_MIN) return null;
  const all = sum(nights.map((n) => n.mins));
  const goal = sleepGoal(state);
  const whole = Math.round(all / 1440);
  return {
    key: 'yearSleep',
    moons: y.columns.map((c) => {
      const own = nights.filter((n) => c.days.some((d) => d.day === n.day)).map((n) => n.mins);
      return { letter: c.letter, part: own.length ? Math.min(1, sum(own) / own.length / goal) : null };
    }),
    big: fmtDuration(Math.round(all / nights.length)),
    title: 'of sleep a night',
    text: whole > 1 ? `${plural(nights.length, 'night')}. Together, ${whole} whole days asleep.` : `${plural(nights.length, 'night')} so far.`,
  };
}

function quitPage(state, y) {
  const at = Math.min(Date.now(), parseDay(shiftDay(y.to, 1)).getTime());
  const all = (state.quits || []).filter((q) => q.startedAt < at).map((quit) => ({ quit, look: quitLook(quit, at) }));
  const best = most(all, (x) => x.look.total);
  const days = best ? Math.floor(best.look.total / DAY) : 0;
  if (days < YEAR_MIN) return null;
  return {
    key: 'yearQuit',
    id: best.quit.id,
    look: { built: best.look.built, home: best.look.home, boat: best.look.boat },
    big: `${days}`,
    of: 'days',
    title: `without ${best.quit.name.toLowerCase()}`,
    text: best.look.saved >= 1 ? `And ${eur(Math.floor(best.look.saved))} still yours.` : 'One boat home for each of them.',
  };
}

function monthPage(state, y) {
  const months = MONTHS.map((_, m) => {
    const days = y.days.filter((d) => d.month === m);
    const counted = days.filter((d) => d.counts).length;
    return { month: m, days, counted, perfect: days.filter((d) => d.kind === 'perfect').length };
  }).filter((m) => m.counted >= 10);
  if (months.length < 2) return null;
  const best = most(months, (m) => m.perfect / m.counted);
  if (best.perfect < 3) return null;
  const first = new Date(y.year, best.month, 1);
  return {
    key: 'yearMonth',
    lead: (first.getDay() + 6) % 7,
    count: new Date(y.year, best.month + 1, 0).getDate(),
    days: best.days,
    big: `${best.perfect}`,
    of: 'perfect days',
    title: `${monthName(y.year, best.month)} was your best month`,
    text: `${Math.round((100 * best.perfect) / best.counted)}% of its days.`,
  };
}

function growPage(state, y) {
  const now = progression(state, y.to);
  const was = progression(state, shiftDay(y.from, -1));
  const names = stages();
  const [from, to] = [stageIndexFor(was.level), stageIndexFor(now.level)];
  if (now.level <= was.level) return null;
  return {
    key: 'yearGrow',
    from,
    to,
    big: `${now.level - was.level}`,
    of: now.level - was.level === 1 ? 'level' : 'levels',
    title: `From level ${was.level} to ${now.level}`,
    text: from === to ? `${thousands(sum(y.days.map((d) => now.earned[d.day] || 0)))} XP on the way.` : `${names[from].name} became ${now.rank}.`,
  };
}

/** What the next year can bring: a little more of what this one was. The story stays until mid January, so it says which year. */
function nextYear(y) {
  const tenth = y.counted ? Math.round((10 * y.perfect) / y.counted) : 0;
  if (!y.perfect) return { key: 'year', icon: 'sunny', title: 'The first perfect day', why: 'Start with one, in January.' };
  if (tenth >= 9) return { key: 'year', icon: 'repeat', title: 'The same again', why: `${tenth} of every 10 days perfect. There is not much to add to that.` };
  return { key: 'year', icon: 'trending-up', title: `${tenth + 1} good days in every 10`, why: tenth ? `In ${y.year} it was ${tenth}. One more is all it takes.` : 'Not all of them. Just one more in each ten.' };
}

function endPage(state, y, pages) {
  const prog = progression(state, y.to);
  const page = (key) => pages.find((p) => p?.key === key);
  const xp = sum(y.days.map((d) => prog.earned[d.day] || 0));
  return {
    key: 'end',
    big: `+${thousands(xp)}`,
    of: 'XP',
    level: prog.level,
    rank: prog.rank,
    stage: stageIndexFor(prog.level),
    streak: prog.streak,
    columns: y.columns,
    rows: y.rows,
    focus: nextYear(y),
    title: `That was your ${y.year}`,
    // On the picture you share: nothing about money, sleep or what you quit.
    lines: [y.perfect ? plural(y.perfect, 'perfect day') : null, y.ticks ? `${plural(y.ticks, 'habit')} done` : null, page('yearTrain')?.line].filter(Boolean),
  };
}

function spoken(page, year) {
  const bits = page.key === 'end' ? [page.title, `${page.big} XP`, `In ${year + 1}: ${page.focus.title}`, page.focus.why] : [[page.big, page.of, page.title].filter(Boolean).join(' '), page.text, ...(page.facts || []).map((f) => f.text)];
  return bits.map((b) => b.replace(/\.$/, '')).join('. ');
}

const made = perObject(() => new Map());

/** The story of a year up to `today`: { year, from, to, kicker, range, pages }, or null with too little to tell. */
export function yearStory(state, year, today) {
  const span = yearSpan(state, year, today);
  if (!span) return null;
  const known = made(state);
  const key = `${year}${span.to}`;
  if (known.has(key)) return known.get(key);
  const days = Array.from({ length: daysBetween(span.from, span.to) + 1 }, (_, i) => {
    const day = shiftDay(span.from, i);
    const light = lightOf(state, day);
    // Today only counts once it is won.
    const counts = light.kind === 'perfect' || (light.kind === 'part' && hasCore(state, day) && day < today);
    return { day, month: Number(day.slice(5, 7)) - 1, date: Number(day.slice(8)), counts, ...light };
  });
  const y = {
    year,
    ...span,
    days,
    ...columnsOf(days, year),
    ticks: sum(days.map((d) => state.completions?.[d.day]?.length || 0)),
    perfect: days.filter((d) => isPerfectDay(state, d.day)).length,
    counted: days.filter((d) => d.counts).length,
  };
  const pages = [daysPage, habitsPage, trainPage, sleepPage, quitPage, monthPage, growPage].map((page) => page(state, y)).filter(Boolean);
  pages.push(endPage(state, y, pages));
  const since = span.from > `${year}-01-01` ? `since ${parseDay(span.from).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : '';
  const story = { year, ...span, kicker: `YOUR ${year}`, range: since, pages: pages.map((p) => ({ ...p, say: spoken(p, year) })) };
  known.set(key, story);
  return story;
}

/** A year in a few words, for the way in. */
export function yearLine(state, year, today) {
  const story = yearStory(state, year, today);
  return story ? story.pages[story.pages.length - 1].lines.slice(0, 2).join(' · ') : '';
}
