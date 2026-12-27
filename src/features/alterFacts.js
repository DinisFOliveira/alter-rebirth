/**
 * What your alter notices by itself (pure logic). Nothing here is a guess: every sentence is counted from what you
 * logged, says what was counted, and only comes when there are enough days to say it. It never says why something
 * happens, and nothing sad is ever brought back.
 */
import { nowHHMM, toMin } from './clock';
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { kindOf } from './habitGoals';
import { isWeekly } from './habitPresets';
import { timesOf } from './habitWeek';
import { spendsBetween, eur } from './money';
import { perObject } from './memo';
import { habitsOn } from './pauses';
import { shortDate } from './plan';
import { coreFor, isPerfectDay } from './program';
import { progression } from './progression';
import { proteinMoment } from './proteinLine';
import { SLEEP_GOAL_MIN, lateNight, sleepMinutes } from './sleep';
import { usualTime } from './tickTimes';
import { tipThatWorked } from './tipChange';
import { countSets, hasWork, isWork, prsOn, sessionKg, sessionMinutes } from './training';
import { isRestDay, isVacation } from './wellbeing';

const LOOK_BACK = 84; // days: twelve of every weekday
const EACH = 8; // at least this many of each kind before two kinds are compared
const SURE = 2.4; // and this many times what chance alone would give
const SURE_DAY = 3; // more for the worst of seven weekdays: some day is always the worst

const known = perObject(() => new Map());
/** Worked out once a day for as long as nothing changes. */
function once(state, key, compute) {
  const memo = known(state);
  if (!memo.has(key)) memo.set(key, compute());
  return memo.get(key);
}

const monthOf = (day) => parseDay(day).toLocaleDateString('en-GB', { month: 'long' });
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const word = (n) => WORDS[n] ?? String(n);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const kgText = (kg) => `${Math.round(kg * 100) / 100} kg`;

/** The past days that were judged, newest first. */
const judged = (state, today, n = LOOK_BACK) =>
  Array.from({ length: n }, (_, i) => shiftDay(today, -1 - i)).filter((d) => d >= (state.program?.judgeFrom ?? today) && !isVacation(state, d) && !state.badDays?.[d] && coreFor(state, d).length);

/** Two shares apart by more than chance: yes of n against yes2 of n2, in margins of error. */
function apart(yes, n, yes2, n2) {
  const p = (yes + yes2) / (n + n2);
  const margin = Math.sqrt(p * (1 - p) * (1 / n + 1 / n2));
  return margin ? (yes / n - yes2 / n2) / margin : 0;
}

// ---------- Things that go together ----------

/** Your hardest day of the week, against all the others. */
function weekday(state, today) {
  const days = judged(state, today);
  const by = DAYS.map((name, i) => {
    const list = days.filter((d) => parseDay(d).getDay() === i);
    return { name, n: list.length, yes: list.filter((d) => isPerfectDay(state, d)).length };
  });
  const worst = by.filter((d) => d.n >= 6).sort((a, b) => a.yes / a.n - b.yes / b.n)[0];
  if (!worst) return null;
  const rest = by.filter((d) => d !== worst).reduce((a, d) => ({ n: a.n + d.n, yes: a.yes + d.yes }), { n: 0, yes: 0 });
  if (rest.n < 20 || apart(rest.yes, rest.n, worst.yes, worst.n) < SURE_DAY) return null;
  return `${worst.name}s are the hard ones: ${worst.yes} of the last ${worst.n} were perfect. The other days, ${Math.round((rest.yes / rest.n) * 10)} in 10.`;
}

/** The two kinds of a list of days: how many of each, and how many of those had it. */
const split = (days, kind, had) => {
  const [a, b] = [days.filter((d) => kind(d) === true), days.filter((d) => kind(d) === false)];
  return { n: a.length, yes: a.filter(had).length, n2: b.length, yes2: b.filter(had).length };
};
const clear = ({ n, yes, n2, yes2 }) => n >= EACH && n2 >= EACH && apart(yes, n, yes2, n2) >= SURE;
const sleptWell = (state) => (d) => {
  const mins = sleepMinutes(state.sleep?.[d]);
  return mins == null ? null : mins >= SLEEP_GOAL_MIN;
};

/** Every other core habit done: a short night misses its own habit by definition, so that one can't be counted here. */
function restDone(state) {
  const sleep = state.habits.find((h) => kindOf(h) === 'sleep')?.id;
  return (d) => coreFor(state, d).every((id) => id === sleep || state.completions[d]?.includes(id));
}

function sleepDays(state, today) {
  const x = split(judged(state, today), sleptWell(state), restDone(state));
  return clear(x) ? `After 7 hours of sleep or more you did all the rest on ${x.yes} of ${x.n} days. After less, on ${x.yes2} of ${x.n2}.` : null;
}

function sleepRecords(state, today) {
  const days = Array.from({ length: LOOK_BACK }, (_, i) => shiftDay(today, -1 - i)).filter((d) => hasWork(state.training?.sessions?.[d]));
  const x = split(days, sleptWell(state), (d) => prsOn(state.training, d).length > 0);
  return clear(x) ? `You set a record in ${x.yes} of ${x.n} workouts after 7 hours of sleep. After less, in ${x.yes2} of ${x.n2}.` : null;
}

function firstTick(state, today) {
  const start = (d) => Object.values(state.tickedAt?.[d] || {}).filter((t) => t >= '05:00').sort()[0];
  const x = split(judged(state, today), (d) => (start(d) ? start(d) < '10:00' : null), (d) => isPerfectDay(state, d));
  return clear(x) ? `When your first tick comes before 10, ${x.yes} of ${x.n} days end perfect. When it comes later, ${x.yes2} of ${x.n2}.` : null;
}

function spendDay(state, today) {
  if (!state.money?.log?.length) return null;
  const first = state.money.log.reduce((a, e) => (e.day < a ? e.day : a), today);
  const days = Array.from({ length: LOOK_BACK }, (_, i) => shiftDay(today, -1 - i)).filter((d) => d >= first);
  if (days.length < 8 * 7) return null;
  const spent = {};
  for (const e of spendsBetween(state, days[days.length - 1], days[0])) if (e.cat !== 'subs') spent[e.day] = (spent[e.day] || 0) + e.amount;
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const by = DAYS.map((name, i) => ({ name, all: days.filter((d) => parseDay(d).getDay() === i).map((d) => spent[d] || 0) }));
  const top = by.map((d) => ({ ...d, avg: mean(d.all) })).sort((a, b) => b.avg - a.avg)[0];
  const rest = by.filter((d) => d.name !== top.name).flatMap((d) => d.all);
  const other = mean(rest);
  const error = Math.sqrt(mean(top.all.map((v) => (v - top.avg) ** 2)) / top.all.length + mean(rest.map((v) => (v - other) ** 2)) / rest.length);
  if (!(other > 0) || top.avg < other * 1.6 || (top.avg - other) / error < SURE) return null;
  return `${top.name} is your expensive day: ${eur(Math.round(top.avg))} on average. The others, ${eur(Math.round(other))}.`;
}

// ---------- Things you did ----------

/** After a missed day, how often the next one was perfect. */
function bounce(state, today) {
  const days = judged(state, today).reverse();
  let missed = 0;
  let back = 0;
  days.forEach((d, i) => {
    if (i + 1 >= days.length || isPerfectDay(state, d) || days[i + 1] !== shiftDay(d, 1)) return;
    missed += 1;
    if (isPerfectDay(state, days[i + 1])) back += 1;
  });
  return missed >= 5 && back / missed >= 0.5 ? `You come back. Of the last ${missed} days that went wrong, ${back} had a perfect one right after.` : null;
}

const topSet = (ex) => Math.max(0, ...ex.sets.filter(isWork).map((s) => s.kg || 0));
const topOn = (state, day, name) => Math.max(0, ...(state.training.sessions[day]?.exercises || []).filter((e) => e.name === name).map(topSet));

/** The lift that grew the most since you began it. */
function lift(state, today) {
  const sessions = state.training?.sessions || {};
  const by = {};
  for (const d of Object.keys(sessions).filter((x) => x <= today).sort()) for (const e of sessions[d].exercises) if (topSet(e) > 0) (by[e.name] ||= []).push([d, topSet(e)]);
  const best = Object.entries(by)
    .map(([name, list]) => ({ name, n: list.length, from: list[0], now: list[list.length - 1] }))
    .filter((x) => x.n >= 6 && daysBetween(x.from[0], x.now[0]) >= 42 && daysBetween(x.now[0], today) <= 21 && x.now[1] >= x.from[1] * 1.1)
    .sort((a, b) => b.now[1] / b.from[1] - a.now[1] / a.from[1])[0];
  return best ? `${best.name}: ${kgText(best.from[1])} in ${monthOf(best.from[0])}, ${kgText(best.now[1])} now.` : null;
}

function tonnes(state, today) {
  const days = Object.keys(state.training?.sessions || {}).filter((d) => d <= today).sort();
  const kg = days.reduce((n, d) => n + sessionKg(state.training.sessions[d]), 0);
  return kg >= 20000 && days.length >= 10 ? `You have lifted ${Math.round(kg / 1000)} tonnes since ${monthOf(days[0])}. I added it all up.` : null;
}

/** The habit you do at the same time every day. */
function clockwork(state) {
  const best = state.habits
    .filter((h) => kindOf(h) !== 'sleep')
    .map((h) => {
      const mins = Object.values(state.tickedAt || {}).map((t) => t[h.id]).filter(Boolean).map(toMin).filter((m) => m >= 240).sort((a, b) => a - b).slice();
      const at = (p) => mins[Math.round((mins.length - 1) * p)];
      return { h, n: mins.length, wide: mins.length ? at(0.75) - at(0.25) : Infinity, usual: usualTime(state, h.id) };
    })
    .filter((x) => x.n >= 20 && x.wide <= 30 && x.usual)
    .sort((a, b) => a.wide - b.wide)[0];
  return best ? `${best.h.name}, around ${best.usual}. Half of the time in the same ${Math.max(5, Math.round(best.wide / 5) * 5)} minutes. You are a clock.` : null;
}

function weekendSleep(state, today) {
  const [free, week] = [[], []];
  for (let i = 0; i < 42; i += 1) {
    const d = shiftDay(today, -i);
    const mins = sleepMinutes(state.sleep?.[d]);
    if (mins) ([0, 6].includes(parseDay(d).getDay()) ? free : week).push(mins);
  }
  if (free.length < 5 || week.length < 12) return null;
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const more = Math.round((mean(free) - mean(week)) / 5) * 5;
  return more >= 60 ? `At the weekend you sleep ${Math.floor(more / 60)} h ${more % 60 ? `${more % 60} min ` : ''}more than in the week.` : null;
}

/** Something went up after you took up one of the tips. */
function tip(state, today) {
  const c = tipThatWorked(state, today);
  return c && `${c.what} went from ${c.before} to ${c.after} ${c.unit.replace(' in mood', '')} since “${c.name}”, ${shortDate(c.since)}.`;
}

const FACTS = { lift, tip, weekday, clockwork, sleepDays, spendDay, tonnes, sleepRecords, bounce, firstTick, weekendSleep };

/** Everything true about you today that you may not have noticed: [{ key, text }]. */
export const factsOf = (state, today) =>
  once(state, `facts ${today}`, () =>
    Object.entries(FACTS).flatMap(([key, make]) => {
      const text = make(state, today);
      return text ? [{ key: `fact:${key}`, text }] : [];
    })
  );

/** The one for your coach's bubble, twice a week: they take turns, and when today's has nothing to say there is none. Only
 * that one is worked out, because Today asks for it again after every tick. */
export function factOfDay(state, today) {
  const keys = Object.keys(FACTS);
  const key = keys[Math.floor(daysBetween('2026-01-01', today) / 3.5) % keys.length];
  const text = once(state, `fact ${today}`, () => FACTS[key](state, today));
  return text ? { key: `fact:${key}`, text } : null;
}

// ---------- Memories ----------

const KEPT_UP = 0.6; // of the days since: a habit that went nowhere is no nice memory
const AGO = [[12, 'A year ago today'], [6, 'Six months ago today'], [3, 'Three months ago today'], [1, 'A month ago today']];

/** The same date some months back, or null when that month doesn't have it. */
function monthsBack(today, n) {
  const d = parseDay(today);
  const date = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  d.setDate(date);
  return d.getDate() === date ? dayKey(d) : null;
}

/** What happened on this day, some months back: only a lift that has grown or a habit that began. */
export function memoryOf(state, today) {
  for (const [n, when] of AGO) {
    const day = monthsBack(today, n);
    if (!day) continue;
    const then = state.training?.sessions?.[day];
    if (hasWork(then)) {
      const best = then.exercises
        .map((e) => ({ name: e.name, was: topSet(e), now: Math.max(0, ...Array.from({ length: 21 }, (_, i) => topOn(state, shiftDay(today, -i), e.name))) }))
        .filter((x) => x.was > 0 && x.now > x.was)
        .sort((a, b) => b.now / b.was - a.now / a.was)[0];
      if (best) return { key: `memory:${today}`, text: `${when}: ${best.name}, ${kgText(best.was)}. Now it is ${kgText(best.now)}.` };
    }
    const began = state.habits.find((h) => state.completions[day]?.includes(h.id) && !Object.keys(state.completions).some((d) => d < day && state.completions[d].includes(h.id)));
    const since = began ? Object.keys(state.completions).filter((d) => d > day && d <= today && state.completions[d].includes(began.id)).length : 0;
    if (began && since >= KEPT_UP * (isWeekly(began) ? timesOf(began) / 7 : 1) * daysBetween(day, today)) return { key: `memory:${today}`, text: `${when}: ${began.name}, for the first time. ${since} times since.` };
  }
  return null;
}

// ---------- Once ----------

const COUNTS = [100, 1000, 5000, 10000];
const BACK = ['You fell, and here is a perfect day. That is the whole story.', 'Back on your feet. I never put your things away.', 'A perfect day, right after the bad ones. Remember this one.', 'You are back. I kept everything where it was.'];

/** The day a run of perfect days would be the longest: { run, best } with today in it. What pauses a streak pauses it here. */
function runs(state, today) {
  let best = 0;
  let run = 0;
  for (let d = state.program?.startDay ?? today; d <= today; d = shiftDay(d, 1)) {
    if (d === today) break;
    if (isPerfectDay(state, d) && !isVacation(state, d)) run += 1;
    else if (!isVacation(state, d) && !isRestDay(state, d) && !oneShort(state, d)) {
      best = Math.max(best, run);
      run = 0;
    }
  }
  return { run: run + (isPerfectDay(state, today) ? 1 : 0), best };
}
function oneShort(state, d) {
  const core = coreFor(state, d);
  return core.length > 2 && core.filter((id) => state.completions[d]?.includes(id)).length === core.length - 1;
}

/** Things that happen one time, on the day they happen: { key, text } or null. */
export function firstOf(state, today) {
  const start = state.program?.startDay ?? today;
  const perfect = isPerfectDay(state, today);
  const before = Object.keys(state.completions).filter((d) => d < today);
  if (perfect && !before.some((d) => d >= start && isPerfectDay(state, d))) return { key: 'once:perfect', text: 'Your first perfect day. There is only ever one first.' };
  const back = progression(state, today).events.find((e) => e.type === 'comeback' && e.day === today);
  if (back) return { key: `once:back ${today}`, text: BACK[Math.floor(daysBetween('2026-01-01', today) / 7) % BACK.length] };
  const daily = habitsOn(state, today).filter((h) => !isWeekly(h));
  const all = (d) => daily.every((h) => state.completions[d]?.includes(h.id));
  if (daily.length >= 5 && all(today) && !before.some(all)) return { key: 'once:all', text: 'Everything. Even the extras. That never happened before.' };
  const past = before.reduce((n, d) => n + state.completions[d].length, 0);
  const count = COUNTS.find((n) => past < n && past + (state.completions[today]?.length || 0) >= n);
  if (count) return { key: `once:tick${count}`, text: `One of today's ticks was number ${count.toLocaleString('en-US')}. I counted every one.` };
  const sessions = Object.keys(state.training?.sessions || {}).filter((d) => hasWork(state.training.sessions[d]));
  if (sessions.length === 1 && sessions[0] === today) return { key: 'once:gym', text: 'Your first workout with me. I will remember the numbers.' };
  const age = daysBetween(start, today);
  if (age === 100) return { key: 'once:100', text: '100 days since we started. I am still here, and so are you.' };
  if (age && age % 365 === 0) return { key: `once:year${age}`, text: `${age === 365 ? 'A year' : `${word(age / 365)} years`} ago today you opened me for the first time.` };
  const { run, best } = runs(state, today);
  if (best >= 5 && perfect && run === best + 1) return { key: `once:run${run}`, text: `${run} perfect days in a row. You never had a longer run.` };
  if (best >= 5 && !perfect && best - run >= 0 && best - run < 2) return { key: `once:near${best}`, text: `${word(best - run + 1)} more perfect day${best === run ? '' : 's'} and this is your longest run ever.` };
  const night = state.sleep?.[today];
  if (night && night.bed >= '20:00') {
    const earlier = Object.keys(state.sleep).filter((d) => d < today).sort().reverse();
    const n = earlier.findIndex((d) => state.sleep[d].bed >= '20:00');
    const nights = n < 0 ? earlier.length : n;
    if (nights >= 6) return { key: `once:bed ${today}`, text: `In bed before midnight. First time in ${nights + 1} nights.` };
  }
  return null;
}

// ---------- The date ----------

function dateLine(today) {
  const md = today.slice(5);
  if (md === '12-25') return 'Merry Christmas. I got you nothing. You already have me.';
  if (md === '01-01') return 'A new year. Same list. That is the trick.';
  const noon = (d) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)), 12).getTimezoneOffset();
  const moved = noon(shiftDay(today, -1)) - noon(today);
  if (moved > 0) return 'The clocks went forward last night. If you feel an hour short, you are.';
  if (moved < 0) return 'The clocks went back last night. One free hour. Spend it in bed.';
  return null;
}

// ---------- What you just did ----------

const JUST = 40; // minutes
const LONG_AWAY = 7; // on every tick it has to be rarer
const AWAY = 4; // days without a habit before doing it again is news

/** The days in a row a daily habit was done up to `day`, that one included. */
function streakTo(state, id, day) {
  let n = 0;
  for (let d = day; state.completions[d]?.includes(id) || isVacation(state, d); d = shiftDay(d, -1)) if (state.completions[d]?.includes(id)) n += 1;
  return n;
}
/** The days since a habit was last done before `day`, or null when it never was. */
function gapBefore(state, id, day) {
  const last = Object.keys(state.completions).filter((d) => d < day && state.completions[d].includes(id)).sort().pop();
  return last ? daysBetween(last, day) - 1 : null;
}
const NOD_EVERY = 21;
const BEST = ['A new best on {exercise}. I felt that one.', '{exercise}: a new best. So that is what that noise was.', '{exercise} went up. So did I.', 'New best on {exercise}. Somebody write that on a wall.', 'A new best on {exercise}. The old you is a little annoyed.', '{exercise}: new record. I would know, I was under it too.'];
const AFTER = ['{sets}. Now eat something and sit down.', '{sets}. I did not lift anything and I am tired.', 'I counted {sets} from in here. Well done.', '{sets}. Tomorrow you will know exactly where they went.', '{sets}. That one is in the bank.'];
const DID = ['{habit}, done. I saw.', '{habit}. Good.', 'I felt that. {habit}.', 'That was {habit}. One less.', '{habit} at {time}. Noted.', 'One more in: {habit}. What else?', 'So that was {habit}. Not so bad.', 'Thank you for {habit}. I needed that.'];

/** The last thing you ticked or trained, while it is still fresh: { key, text } or null. */
export function justDid(state, now, heard) {
  const day = dayKey(now);
  const session = state.training?.sessions?.[day];
  if (session?.finished && now.getTime() - session.finishedAt < 90 * 60000 && now.getTime() >= session.finishedAt && hasWork(session)) {
    const [record] = prsOn(state.training, day);
    const n = countSets(session);
    const minutes = sessionMinutes(session);
    const lines = record ? BEST : AFTER;
    // One for each workout there has been, so two in a row are never the same.
    const line = lines[Object.keys(state.training.sessions).filter((d) => d <= day).length % lines.length];
    return { key: `did:gym ${day}`, text: line.replace('{exercise}', () => record).replace('{sets}', `${plural(n, 'set')}${minutes ? ` in ${plural(minutes, 'minute')}` : ''}`) };
  }
  const time = nowHHMM(now);
  const [id, at] = Object.entries(state.tickedAt?.[day] || {}).filter(([, t]) => t <= time && toMin(time) - toMin(t) <= JUST).sort((a, b) => (a[1] < b[1] ? 1 : -1))[0] ?? [];
  const habit = id && state.habits.find((h) => h.id === id);
  if (!habit || kindOf(habit) === 'sleep') return null;
  const key = `did:${id} ${day}`;
  if (!isWeekly(habit)) {
    const gap = gapBefore(state, id, day);
    if (gap >= AWAY && !isVacation(state, shiftDay(day, -1))) return { key, text: `${habit.name} again. It had been ${gap} days.` };
    const run = streakTo(state, id, day);
    if (run >= 5 && run % 5 === 0) return { key, text: `${habit.name}, ${run} days in a row. I am not saying anything. I am just saying.` };
  }
  const usual = usualTime(state, id);
  if (usual && toMin(usual) - toMin(at) >= 120) return { key, text: `${habit.name} already? You usually get to it around ${usual}.` };
  // Nothing special about it: a nod, and each only once in a while.
  const nod = isPerfectDay(state, day) ? null : DID.find((l) => !heard?.[l] || daysBetween(heard[l], day) >= NOD_EVERY);
  return nod ? { key: nod, text: nod.replace('{habit}', () => habit.name).replace('{time}', at) } : null;
}

/** What a tick is worth saying beside its XP, or null, which is most of the time. `state` is from before the tick. */
export function tickNote(state, habit, now) {
  if (isWeekly(habit) || kindOf(habit) === 'sleep') return null;
  const day = dayKey(now);
  const gap = gapBefore(state, habit.id, day);
  if (gap >= LONG_AWAY && !isVacation(state, shiftDay(day, -1))) return `back after ${gap} days`;
  const run = streakTo(state, habit.id, shiftDay(day, -1)) + 1;
  if (run < 8) return null;
  let best = 0;
  let n = 0;
  // Every day from the first one up to where this run began.
  for (let d = Object.keys(state.completions).sort()[0], end = shiftDay(day, -run); d <= end; d = shiftDay(d, 1)) {
    if (state.completions[d]?.includes(habit.id)) n += 1;
    else if (!isVacation(state, d)) n = 0;
    best = Math.max(best, n);
  }
  return best >= 5 && run === best + 1 ? `your longest run: ${run} days` : null;
}

// ---------- Your own words ----------

const QUOTE = 60;

/** What you wrote in your last review that you wanted to do better, given back once in the morning. Never on a hard day. */
function ownWords(state, now) {
  if (nowHHMM(now) >= '17:00') return null;
  const day = shiftDay(dayKey(now), -1);
  const entry = state.journal?.[day];
  const said = entry?.improve?.trim().replace(/\s+/g, ' ').replace(/[.“”"]+$/g, '');
  return said && said.length <= QUOTE && !(entry.mood < 3) ? { key: `own:${day}`, text: `In your review you wrote: “${said}”. I kept it for you.` } : null;
}

// ---------- Bedtime ----------

const LATE = 3; // late nights in the last seven

function lateCount(state, now) {
  if (now.getHours() < 1 || now.getHours() >= 5) return null;
  const day = dayKey(now);
  const n = Array.from({ length: 6 }, (_, i) => shiftDay(day, -1 - i)).filter((d) => lateNight(state, d)).length + 1;
  return n >= LATE ? { key: 'late', text: `Night number ${n} after one, this week. I count so that you do not have to.` } : null;
}

// ---------- All together ----------

const FACT_EVERY = 28; // days before the same fact comes back, with its new numbers
const FACT_APART = 3; // days between any two of them
const MEMORY_EVERY = 7;
const LATE_EVERY = 14;

/**
 * Something worth saying besides the habits, or null: { key, text }. The first tap gets what is about right now, the
 * second something it noticed, or the first one when the day asks for nothing else. `heard` keeps each from coming twice.
 */
export function moment(state, now, { turn = 0, heard, asleep = false }) {
  const day = dayKey(now);
  const since = (key) => (heard[key] ? daysBetween(heard[key], day) : Infinity);
  const fresh = (x, every = Infinity) => (x && since(x.key) >= every ? x : null);
  if (asleep) return turn ? null : fresh(lateCount(state, now), LATE_EVERY);
  if (!turn) {
    const date = dateLine(day);
    const now1 = fresh(firstOf(state, day)) ?? fresh(justDid(state, now, heard), NOD_EVERY) ?? fresh(ownWords(state, now)) ?? fresh(proteinMoment(state, now)) ?? fresh(date && { key: `date:${day}`, text: date });
    if (now1) return now1;
    if (coreFor(state, day).length && !isPerfectDay(state, day)) return null;
  }
  const recent = Object.keys(heard).some((k) => (k.startsWith('fact:') || k.startsWith('memory:')) && since(k) < FACT_APART);
  if (recent) return null;
  const remembered = Object.keys(heard).some((k) => k.startsWith('memory:') && since(k) < MEMORY_EVERY);
  return (remembered ? null : fresh(memoryOf(state, day))) ?? factsOf(state, day).filter((f) => since(f.key) >= FACT_EVERY).sort((a, b) => since(b.key) - since(a.key))[0] ?? null;
}
