/**
 * The week as a story (WeekStory.js): its pages, worked out from what you already record. A page with nothing to
 * show isn't there, and a hard week is never a list of what went wrong.
 */
import { stageIndexFor } from './alter';
import { balance } from './balance';
import { fmtDuration, minutesBetween, roundQuarter, shiftTime } from './clock';
import { daysBetween, parseDay, shiftDay } from './dates';
import { foundWins, weekSummary } from './insights';
import { WHYS, whyPattern } from './guide';
import { focusTimeOn } from './life';
import { perObject } from './memo';
import { dayKind, daySummary, eur } from './money';
import { foodTargets, kcalGoal } from './nutrition';
import { wholeDays } from './plan';
import { coreFor, hasCore, isPerfectDay } from './program';
import { progression } from './progression';
import { WINS } from './review';
import { sleepGoal } from './habitGoals';
import { sleepMinutes } from './sleep';
import { sleepLook } from './sleepStats';
import { hasWork, prsOn, sessionSummary, sessionsPerWeek, weekStart } from './training';
import { isRestDay, isVacation } from './wellbeing';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const dayName = (day) => parseDay(day).toLocaleDateString('en-GB', { weekday: 'long' });
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
/** The one with the most points, the first of them in a tie. */
const most = (items, points) => items.reduce((best, x) => (best === null || points(x) > points(best) ? x : best), null);

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** "14 to 20 December", or "28 Dec to 3 Jan" across two months. */
export function rangeText(from, to) {
  const at = (day, month) => parseDay(day).toLocaleDateString('en-GB', { day: 'numeric', ...(month ? { month } : {}) });
  if (from === to) return at(from, 'long');
  return from.slice(0, 7) === to.slice(0, 7) ? `${at(from)} to ${at(to, 'long')}` : `${at(from, 'short')} to ${at(to, 'short')}`;
}

/** How a day shines: { kind, part }, see weekLights. */
export function lightOf(state, day) {
  const light = (kind, part = 0) => ({ kind, part });
  if (isPerfectDay(state, day)) return light('perfect', 1);
  if (isVacation(state, day)) return light('away');
  const done = state.completions?.[day] || [];
  const core = coreFor(state, day);
  const part = core.length ? core.filter((id) => done.includes(id)).length / core.length : done.length ? 0.4 : 0;
  return light(isRestDay(state, day) ? 'rest' : 'part', part);
}

/**
 * The seven lights of the week `end` is in: { day, letter, kind, part }. `part` (0 to 1) is how much of the day's
 * core habits was done, so a day that wasn't perfect still shines a little.
 */
export function weekLights(state, end) {
  const monday = weekStart(end);
  const start = weekSummary(state, end)?.from ?? end;
  return LETTERS.map((letter, i) => {
    const day = shiftDay(monday, i);
    return { day, letter, ...(day > end || day < start ? { kind: 'none', part: 0 } : lightOf(state, day)) };
  });
}

/** Was anything at all recorded from `from` to `to`? */
function anything(state, from, to) {
  for (let d = from; d <= to; d = shiftDay(d, 1)) {
    if (state.completions?.[d]?.length || state.journal?.[d] || state.sleep?.[d] || state.body?.food?.[d] || hasWork(state.training?.sessions?.[d])) return true;
  }
  return false;
}

/**
 * The last day of the week to look back on at any time: this one from Sunday evening, else the one before. In your
 * first week it is the week so far. null with nothing recorded.
 */
export function storyEnd(state, today, now) {
  const sunday = now.getDay() === 0 && now.getHours() >= 18;
  const last = shiftDay(weekStart(today), -1);
  const ends = sunday ? [today, last] : [last, today];
  return ends.find((end) => weekSummary(state, end) && anything(state, weekStart(end), end)) ?? null;
}

// ---------- The pages ----------

function lightsPage(state, week) {
  const { days, lights, streak, before } = week;
  const perfect = lights.filter((l) => l.kind === 'perfect').length;
  const away = lights.filter((l) => l.kind === 'away').length;
  const ticks = sum(days.map((d) => state.completions?.[d]?.length || 0));
  const page = { key: 'lights', lights, streak, perfect };
  if (perfect) {
    const up = before ? perfect - before.perfect : 0;
    return {
      ...page,
      big: `${perfect}`,
      of: `of ${days.length}`,
      title: perfect === 1 ? 'perfect day' : 'perfect days',
      text:
        perfect === 7
          ? 'Every light is on. A perfect week.'
          : streak > perfect
            ? `${streak} in a row and counting.`
            : up > 0
              ? `${up} more than the week before.`
              : perfect === 1
                ? 'One light on, and it stays on.'
                : 'Each one is a light that stays on.',
    };
  }
  if (away >= 4) return { ...page, big: null, title: 'You were away', text: 'The sky kept your place.' };
  if (!ticks) return { ...page, big: null, title: 'A quiet week', text: 'Some weeks are for getting through. You are here, and that counts.' };
  return { ...page, big: `${ticks}`, title: ticks === 1 ? 'habit done' : 'habits done', text: days.length < 4 ? 'That is how it starts.' : 'In a week that was not easy. They all count.' };
}

/** The daily habit you did the most; between equals the one that grew, then the one you've kept up the longest. */
function habitPage(state, week) {
  const { days, before } = week;
  const done = (id, d) => !!state.completions?.[d]?.includes(id);
  const runOf = (id) => {
    let n = 0;
    for (let d = done(id, week.to) ? week.to : shiftDay(week.to, -1); done(id, d); d = shiftDay(d, -1)) n += 1;
    return n;
  };
  const all = (state.habits || [])
    .filter((h) => h.per !== 'week')
    .map((habit) => {
      const count = days.filter((d) => done(habit.id, d)).length;
      const last = before ? days.filter((d) => done(habit.id, shiftDay(d, -7))).length : count;
      return { habit, count, up: count - last, last, run: count > 1 ? runOf(habit.id) : 0 };
    })
    .filter((x) => x.count > 1);
  const best = most(all, (x) => x.count * 1e6 + Math.max(0, x.up) * 1e4 + Math.min(9999, x.run));
  if (!best) return null;
  const { habit, count, up, last, run } = best;
  return {
    key: 'habit',
    habit,
    big: `${count}`,
    of: `of ${days.length} days`,
    done: LETTERS.map((letter, i) => {
      const day = shiftDay(weekStart(week.to), i);
      return { day, letter, on: day <= week.to && done(habit.id, day), out: !days.includes(day) };
    }),
    title: habit.name,
    text: run > 7 ? `${run} days in a row.` : up > 1 ? `Up from ${last} the week before.` : count === days.length ? 'Not one day missed.' : 'The one you came back to the most.',
  };
}

/** What the kilos of a week weigh as much as. */
const THINGS = [
  [30000, 'a humpback whale', 'humpback whales'],
  [12000, 'a city bus', 'city buses'],
  [5000, 'an elephant', 'elephants'],
  [1200, 'a small car', 'small cars'],
  [400, 'a grand piano', 'grand pianos'],
  [70, 'a washing machine', 'washing machines'],
];
export function asHeavyAs(kg) {
  const thing = THINGS.find(([w]) => kg >= w * 0.95);
  if (!thing) return null;
  const n = Math.round(kg / thing[0]);
  return n <= 1 ? `About as heavy as ${thing[1]}.` : `About as heavy as ${n} ${thing[2]}.`;
}

function trainPage(state, week) {
  const days = week.days.filter((d) => hasWork(state.training?.sessions?.[d]));
  if (!days.length) return null;
  const workouts = days.map((day) => ({ day, name: dayName(day), ...sessionSummary(state.training, day) }));
  const kg = sum(workouts.map((w) => w.volume));
  const sets = sum(workouts.map((w) => w.sets));
  const records = [...new Set(workouts.flatMap((w) => w.prs))];
  const planned = sessionsPerWeek(state.training);
  return {
    key: 'train',
    workouts,
    records,
    big: kg > 0 ? thousands(kg) : `${sets}`,
    of: kg > 0 ? 'kg' : null,
    title: kg > 0 ? 'lifted this week' : sets === 1 ? 'set done' : 'sets done',
    text: (kg > 0 && asHeavyAs(kg)) || 'Every one of them counts.',
    facts: [
      { icon: 'barbell', text: days.length >= planned && planned > 0 ? `${plural(days.length, 'workout')}, all you had planned` : plural(days.length, 'workout') },
      records.length ? { icon: 'trophy', text: `New ${records.length === 1 ? 'record' : 'records'}: ${list(records.length > 2 ? [...records.slice(0, 2), `${records.length - 2} more`] : records)}` } : null,
    ].filter(Boolean),
  };
}

/** The middle one of some times, counted from noon so 23:30 comes before 00:30. */
function middleTime(times) {
  const sorted = times.map((t) => minutesBetween('12:00', t)).sort((a, b) => a - b);
  return shiftTime('12:00', sorted[Math.floor((sorted.length - 1) / 2)]);
}
const apart = (a, b) => Math.min(minutesBetween(a, b), minutesBetween(b, a));

function sleepPage(state, week) {
  const nights = week.days.map((day) => ({ day, ...state.sleep?.[day], mins: sleepMinutes(state.sleep?.[day]) })).filter((n) => n.mins > 0);
  if (nights.length < 3) return null;
  const avg = Math.round(sum(nights.map((n) => n.mins)) / nights.length);
  const usual = state.reminders?.schedule ?? { bed: middleTime(nights.map((n) => n.bed)), wake: middleTime(nights.map((n) => n.wake)) };
  const steady = most(nights, (n) => -apart(n.bed, usual.bed) - apart(n.wake, usual.wake));
  const goal = sleepGoal(state);
  const enough = `${fmtDuration(goal)} or more`;
  const long = nights.filter((n) => n.mins >= goal).length;
  return {
    key: 'sleep',
    // The whole week, Monday first, on one axis from the evening to the morning.
    look: sleepLook(state, shiftDay(weekStart(week.to), 6), 7),
    steady: steady.day,
    big: fmtDuration(avg),
    title: 'of sleep a night',
    text: avg >= goal ? (long === nights.length ? `Every night was ${enough}.` : `${plural(long, 'night')} of ${enough}.`) : long ? `${plural(long, 'night')} of ${enough}. More of those.` : 'A bit short. An easy thing to win back.',
    facts: [{ icon: 'moon', text: `Steadiest: ${dayName(steady.day)}, ${steady.bed} to ${steady.wake}` }],
  };
}

/**
 * What the week's days left of their share of the budget. Days with nothing logged and nothing said don't count:
 * silence isn't money saved.
 */
function moneyPage(state, week) {
  if (!state.money?.budget) return null;
  let share = 0;
  let month = '';
  const days = week.days.map((day) => {
    const { allowance, spent } = daySummary(state, day);
    // The first of the month starts a new budget.
    if (day.slice(0, 7) !== month) {
      share = Math.max(0, allowance ?? 0);
      month = day.slice(0, 7);
    }
    return { day, share, spent, known: dayKind(state, day) !== 'empty' };
  });
  const known = days.filter((d) => d.known);
  const had = sum(known.map((d) => d.share));
  const spent = sum(known.map((d) => d.spent));
  if (known.length < 3 || had - spent < 1) return null;
  return {
    key: 'money',
    score: (had - spent) / had,
    coins: weekLightsOf(week, (day) => {
      const d = days.find((x) => x.day === day);
      return d?.known && d.share > 0 ? Math.max(0, Math.min(1, (d.share - d.spent) / d.share)) : 0;
    }),
    big: eur(Math.floor(had - spent)),
    title: 'kept this week',
    text: spent ? `You had ${eur(Math.round(had))} and used ${eur(Math.round(spent))}.` : 'You spent nothing at all.',
  };
}
/** One value for each weekday, Monday first. */
const weekLightsOf = (week, value) => week.lights.map(({ day, letter }) => ({ day, letter, value: value(day) }));

function foodPage(state, week) {
  const { food = {} } = state.body || {};
  const logged = wholeDays({ food }, week.days);
  if (logged.length < 3) return null;
  const goal = !!state.nutrition?.goal;
  const avg = sum(logged.map((d) => food[d].kcal)) / logged.length;
  const target = goal ? sum(logged.map((d) => kcalGoal(state, d))) / logged.length : null;
  const hit = goal ? week.days.filter((d) => food[d]?.protein != null && food[d].protein >= foodTargets(state, d).protein).length : 0;
  const near = goal && Math.abs(avg - target) <= 150;
  const kg = week.summary.weightChange;
  return {
    key: 'food',
    score: goal ? hit / week.days.length : 0.3,
    bars: weekLightsOf(week, (day) => food[day]?.kcal || 0),
    target,
    hits: goal ? week.days.filter((d) => food[d]?.protein != null && food[d].protein >= foodTargets(state, d).protein) : [],
    ...(hit > 1
      ? { big: `${hit}`, of: `of ${week.days.length}`, title: 'days with your protein', text: near ? 'And your calories right on target.' : `${thousands(avg)} kcal a day on average.` }
      : { big: thousands(avg), of: 'kcal', title: 'a day on average', text: near ? 'Right on your target.' : `${plural(logged.length, 'day')} of food logged.` }),
    facts: kg != null && Math.abs(kg) >= 0.05 ? [{ icon: 'scale', text: `${kg > 0 ? '+' : '-'}${Math.abs(kg).toFixed(1)} kg against last week` }] : [],
  };
}

/**
 * What fell behind, when no other page says so: the story picks the good news, and a week with the money out of hand
 * can't look like a good one. `told` is the keys of the pages there are. Not after a week with rough days.
 */
function balancePage(state, week, told) {
  const parts = balance(state, week.to);
  if (parts?.weakest.level !== 'low' || week.days.filter((d) => state.badDays?.[d]).length >= 2) return null;
  const { areas, weakest, strongest } = parts;
  if (weakest.key === 'habits' || told.includes(weakest.key === 'training' ? 'train' : weakest.key)) return null;
  return {
    key: 'balance',
    areas,
    title: `${weakest.label} fell behind`,
    text: `${weakest.note}. ${strongest.level === 'good' ? `${strongest.label} went well, but one can’t pay for the other.` : 'It is where next week can change the most.'}`,
  };
}

/** The best day: the one with the most in it, by its XP, its records, how you felt and what you told the review. */
function momentPage(state, week) {
  const days = week.days.map((day) => {
    const entry = state.journal?.[day];
    const records = hasWork(state.training?.sessions?.[day]) ? prsOn(state.training, day) : [];
    const found = foundWins(state, day);
    const wins = (entry?.wins || []).filter?.((k) => !found.includes(k)).map((k) => WINS.find((w) => w.key === k)?.label).filter(Boolean) ?? [];
    const social = (state.social?.log || []).some((e) => e.day === day);
    const perfect = isPerfectDay(state, day);
    const xp = week.earned[day] || 0;
    const mood = entry?.mood >= 4 ? entry.mood : 0;
    const focus = focusTimeOn(state, day);
    return {
      day,
      mood,
      xp,
      perfect,
      points: xp + 40 * Math.min(2, records.length) + (mood === 5 ? 50 : mood === 4 ? 20 : 0) + (social ? 20 : 0) + 5 * wins.length,
      lines: [
        records.length ? `🏆 New record: ${records[0]}` : null,
        social ? '🗣️ Social challenge done' : null,
        // Your own words beat the app's.
        ...wins.slice(0, records.length || social ? 1 : 2),
        perfect ? '🔥 Perfect day' : null,
        focus >= 45 ? `⏱️ ${fmtDuration(focus)} of focus` : null,
        !records.length && hasWork(state.training?.sessions?.[day]) ? `🏋️ ${sessionSummary(state.training, day).name}` : null,
      ]
        .filter(Boolean)
        .slice(0, 3),
    };
  });
  const best = most(days, (d) => d.points);
  if (!best?.lines.length) return null;
  return {
    key: 'moment',
    ...best,
    streak: progression(state, best.day).streak,
    name: dayName(best.day),
    title: best.mood === 5 ? 'You felt great' : best.xp ? `+${best.xp} XP in one day` : 'The best of the week',
  };
}

// ---------- One thing for next week ----------

const COUNTED = { 3: 'Three times', 4: 'Four times', 5: 'Five times' };
const CAUSES = {
  forgot: (h) => ['Tie it to something', `Do ${h} right after a thing you never forget, like brushing your teeth.`],
  time: (h) => [`${h} first`, 'What goes first in the morning gets done.'],
  phone: () => ['The phone sleeps in the kitchen', 'Out of reach is the only limit that works.'],
  mood: (h) => ['Five minutes count', `${h} for five minutes is a yes. Stop after that if you want.`],
  much: () => ['One core habit less', 'Fewer that you keep beat many that you don’t.'],
};

/**
 * The one thing that would help most next week: { key, icon, title, why }. Small, and about what to do, never about
 * what went wrong.
 */
export function weekFocus(state, week) {
  const { days, lights } = week;
  const away = lights.filter((l) => l.kind === 'away').length;
  if (away >= 4) return { key: 'back', icon: 'leaf', title: 'Come back gently', why: 'One core habit on Monday is enough to start again.' };

  // The same answer three times is a cause, and it can be taken away. A habit that keeps failing can't.
  const said = whyPattern(state, week.to);
  if (said) {
    const about = (state.habits || []).find((h) => h.id === said.id)?.name ?? 'it';
    const [title, end] = CAUSES[said.why](about);
    return { key: 'cause', id: said.id, icon: 'key', title, why: `${COUNTED[said.times] ?? `${said.times} times`} you told me: “${WHYS.find((w) => w.key === said.why).label}”. ${end}` };
  }
  // One part of life can't pay for another: the week is as good as its weakest one.
  const parts = balance(state, week.to);
  if (parts?.lopsided && parts.weakest.key === 'money') return { key: 'money', icon: 'wallet', title: 'Money first', why: `${parts.strongest.label} went well. Money: ${parts.weakest.note.toLowerCase()}.` };

  const judged = days.filter((d) => hasCore(state, d) && !isVacation(state, d) && !isRestDay(state, d));
  const perfect = judged.filter((d) => isPerfectDay(state, d)).length;
  const habit = (id) => (state.habits || []).find((h) => h.id === id);
  const missing = (d) => coreFor(state, d).filter((id) => !state.completions?.[d]?.includes(id));
  const core = (state.program?.coreIds || []).filter(habit);
  const doneOn = (id) => days.filter((d) => state.completions?.[d]?.includes(id)).length;
  if (!perfect && (judged.length >= 4 || days.length < 4) && core.length) {
    const easy = habit(most(core, doneOn));
    return { key: 'one', id: easy.id, icon: 'sunny', title: 'One perfect day', why: `Just one, early in the week. Start with ${easy.name}, your easiest.` };
  }

  // The habit that was the only thing between you and a perfect day.
  const alone = (id) => judged.filter((d) => !isPerfectDay(state, d) && missing(d).length === 1 && missing(d)[0] === id).length;
  const last = most(core, alone);
  if (last && core.length > 1 && alone(last) >= 2) return { key: 'piece', id: last, icon: 'flag', title: `${habit(last).name} first`, why: `It was the only thing missing on ${alone(last)} days.` };

  const nights = days.map((d) => state.sleep?.[d]).filter((n) => sleepMinutes(n) > 0);
  const avg = nights.length ? Math.round(sum(nights.map(sleepMinutes)) / nights.length) : null;
  const bed = nights.length ? middleTime(nights.map((n) => n.bed)) : null;
  if (nights.length >= 3 && avg < sleepGoal(state)) {
    const wanted = state.reminders?.schedule?.bed;
    const late = wanted && minutesBetween(wanted, bed) >= 15 && minutesBetween(wanted, bed) < 6 * 60;
    return { key: 'bed', icon: 'moon', title: `In bed by ${late ? wanted : roundQuarter(shiftTime(bed, -30))}`, why: `You slept ${fmtDuration(avg)} a night. A little earlier adds up.` };
  }

  const trained = days.filter((d) => hasWork(state.training?.sessions?.[d])).length;
  const planned = sessionsPerWeek(state.training);
  if (trained > 0 && trained < planned && days.length === 7) return { key: 'train', icon: 'barbell', title: 'One more workout', why: `You did ${trained} of ${planned}. Choose the day now.` };

  const { food = {} } = state.body || {};
  const ate = state.nutrition?.goal ? days.filter((d) => food[d]?.protein != null) : [];
  const hit = ate.filter((d) => food[d].protein >= foodTargets(state, d).protein).length;
  if (ate.length >= 4 && hit < ate.length * 0.6) return { key: 'protein', icon: 'nutrition', title: 'Protein at breakfast', why: `You got there on ${hit} of ${ate.length} days. An early start makes it easy.` };

  const spread = nights.length >= 4 ? Math.round(sum(nights.map((n) => apart(n.bed, bed))) / nights.length) : 0;
  if (spread >= 45) return { key: 'steady', icon: 'moon', title: 'The same bedtime', why: `Around ${roundQuarter(bed)} is your usual one.` };

  const rare = most(core, (id) => -doneOn(id));
  const times = rare ? doneOn(rare) : 7;
  if (days.length === 7 && times <= 5) {
    const { name } = habit(rare);
    return { key: 'more', id: rare, icon: 'trending-up', title: times ? `${name}, one more day` : `${name}, once`, why: times ? `You did it on ${plural(times, 'day')}. Next week, ${times + 1}.` : 'One day is a good start.' };
  }

  return { key: 'again', icon: 'repeat', title: 'The same again', why: days.length < 4 ? 'A good start. Keep the rhythm.' : 'This week worked. Keep the rhythm.' };
}

function endPage(state, week, pages) {
  const { prog, first, days } = week;
  const xp = sum(days.map((d) => week.earned[d] || 0));
  const page = (key) => pages.find((p) => p?.key === key);
  const [train, sleep, lights] = [page('train'), page('sleep'), page('lights')];
  const parts = balance(state, week.to);
  const uneven = parts?.lopsided ? parts : null;
  const upTo = first && first.level < prog.level ? prog.level : null; // a level you moved up to this week
  return {
    key: 'end',
    big: `+${thousands(xp)}`,
    of: 'XP',
    level: prog.level,
    rank: prog.rank,
    stage: stageIndexFor(prog.level),
    lights: week.lights,
    streak: prog.streak,
    focus: weekFocus(state, week),
    title: upTo ? `You reached level ${upTo}` : lights.perfect >= 5 ? (uneven ? `Strong week. ${uneven.weakest.label} stayed behind.` : 'What a week') : 'That was your week',
    // What the picture you share says: nothing about money or food.
    lines: [
      lights.perfect ? `${lights.perfect} of ${days.length} days perfect` : lights.big ? `${lights.big} ${lights.title}` : null,
      train ? `${plural(train.workouts.length, 'workout')}${train.of ? ` · ${train.big} kg` : ''}` : null,
      sleep ? `${sleep.big} of sleep a night` : null,
      train?.records.length ? plural(train.records.length, 'new record') : null,
    ]
      .filter(Boolean)
      .slice(0, 3),
  };
}

/** What VoiceOver reads for a page. */
function spoken(page) {
  const facts = (page.facts || []).map((f) => f.text);
  const bits =
    page.key === 'moment'
      ? [`Your best day: ${page.name}`, page.title, ...page.lines]
      : page.key === 'end'
        ? [page.title, `${page.big} XP`, `Next week: ${page.focus.title}`, page.focus.why]
        : [[page.big, page.of, page.title].filter(Boolean).join(' '), page.text, ...facts];
  return bits.map((b) => b.replace(/\.$/, '')).join('. ');
}

const made = perObject(() => new Map());

/** The story of the week that ends (so far) on `end`: { from, to, range, pages }, or null with nothing to tell. */
export function weekStory(state, end) {
  const known = made(state);
  if (known.has(end)) return known.get(end);
  const summary = weekSummary(state, end);
  let story = null;
  if (summary && anything(state, summary.from, end)) {
    const { from } = summary;
    const prog = progression(state, end);
    const eve = shiftDay(from, -1);
    const before = weekSummary(state, eve);
    const week = {
      from,
      to: end,
      summary,
      before: before?.days === 7 ? before : null,
      days: Array.from({ length: daysBetween(from, end) + 1 }, (_, i) => shiftDay(from, i)),
      lights: weekLights(state, end),
      earned: prog.earned,
      streak: prog.streak,
      prog,
      first: before ? progression(state, eve) : null,
    };
    // Of money and food, the one that went better.
    const kept = [moneyPage(state, week), foodPage(state, week)].filter(Boolean);
    const pages = [lightsPage(state, week), habitPage(state, week), trainPage(state, week), sleepPage(state, week), most(kept, (p) => p.score)].filter(Boolean);
    pages.push(...[balancePage(state, week, pages.map((p) => p.key)), momentPage(state, week)].filter(Boolean));
    pages.push(endPage(state, week, pages));
    story = { from, to: end, range: rangeText(from, end), pages: pages.map((p) => ({ ...p, say: spoken(p) })) };
  }
  known.set(end, story);
  return story;
}

/** A week in a few words, for the way in: "5 perfect days · 4 workouts". */
export function weekLine(state, end) {
  const w = weekSummary(state, end);
  if (!w) return '';
  const bits = [w.perfect ? plural(w.perfect, 'perfect day') : null, w.workouts ? plural(w.workouts, 'workout') : null].filter(Boolean);
  return bits.join(' · ') || 'A look back, in a minute';
}
