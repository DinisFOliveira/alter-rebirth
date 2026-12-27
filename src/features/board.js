/**
 * The leaderboard with your friends (pure logic): what you send, and who is ahead in what. Asking the server is in
 * boardApi.js, and the server itself in /server.
 *
 * state.board, or null while you aren't in a group:
 *   { code, id, name, members, at, sent, news, race }
 *   name: yours, typed for the group. Never the alter's: that one is private
 *   members = [{ id, name, at, scores }], you included; sent: the scores you sent last, as text
 *   news: { text, good, week }: who passed whom; race: on which side of each friend you are this week, see rivals.js
 * scores = {
 *   lifts: { 'Bench press': [kg, reps] },   the best set of the last 12 weeks. With your own weight, kg is what you added to it
 *   past: { 'Bench press': [82, 82, 86.5] },  what it was at the end of each of those weeks, this one last
 *   week: { from, days, sets, kg, by },     this week's workouts; by: the sets so far at the end of each day
 *   weeks: [40, 52, 0, ...],                the sets of the 8 weeks before it, the latest last
 *   records: { month, by, last },           this month's: by: how many so far at the end of each day, and the latest:
 *                                           [[exercise, day, kg, reps, and the best until then: kg, reps]]
 * }
 * What you stop doing goes away after those 12 weeks: a place has to be kept.
 * Only exercises of the app's own list are sent: a name you made up stays yours.
 */
import { EXERCISES } from './exercises';
import { daysBetween, shiftDay } from './dates';
import { perObject } from './memo';
import { passes, raceMarks, whoText } from './rivals';
import { capped, labelOf, PLACES, placesOf, pointsIn, setText, toBeat, worth } from './strongest';
import { countSets, hasWork, isWork, prsOn, sessionKg, setScore, weekStart } from './training';

const MOST_LIFTS = 40;
/** 60 kg on one of these isn't 60 kg on the one in another gym. */
const DIFFER = ['machine', 'cable'];
/** How long a set counts, and how far back a line goes. */
const PAST_WEEKS = 12;
/** Finished weeks you can look back on. */
export const OLD_WEEKS = 8;
const MOST_NEWS = 6;

/** The best set of each day, for every exercise that can be compared: { name: { days: [{ day, v, kg, reps }] } }. */
const bestSets = perObject((sessions) => {
  const out = {};
  for (const day of Object.keys(sessions).sort()) {
    if (sessions[day].finished === false) continue;
    for (const ex of sessions[day].exercises || []) {
      const info = EXERCISES[ex.name];
      if (!info || info.secs) continue;
      const own = info.equip === 'bodyweight';
      for (const s of ex.sets) {
        if (!isWork(s) || !(s.reps > 0) || (!own && !(s.kg > 0))) continue;
        const kg = s.kg > 0 ? s.kg : 0;
        const v = worth(ex.name, [kg, s.reps]);
        const line = (out[ex.name] ||= { days: [] });
        const last = line.days[line.days.length - 1];
        const set = { day, v, kg, reps: s.reps };
        if (last?.day !== day) line.days.push(set);
        else if (v > last.v) Object.assign(last, set);
      }
    }
  }
  return out;
});

const r1 = (n) => Math.round(n * 10) / 10;
const top = (days) => days.reduce((a, b) => (b.v > a.v ? b : a));

const mondayBack = (from, n) => shiftDay(from, -7 * n);

/** This month's records, the same ones Train counts in each workout, and the latest with the set they beat. */
function recordsOf(sessions, today) {
  const month = today.slice(0, 7);
  const by = Array(Number(today.slice(8))).fill(0);
  const last = [];
  const best = {};
  for (const day of Object.keys(sessions).sort()) {
    if (day > today) break;
    const done = sessions[day].finished !== false;
    const names = done && day.slice(0, 7) === month ? prsOn({ sessions }, day) : [];
    for (let i = Number(day.slice(8)) - 1; names.length && i < by.length; i += 1) by[i] += names.length;
    for (const { name, sets } of sessions[day].exercises || []) {
      const set = sets.filter((s) => isWork(s) && s.reps > 0).reduce((a, b) => (a && setScore(a) >= setScore(b) ? a : b), null);
      if (!set || (best[name] && setScore(best[name]) >= setScore(set))) continue;
      // The name of an exercise you made up stays on your phone.
      if (names.includes(name) && best[name] && EXERCISES[name] && !EXERCISES[name].secs) last.push([name, day, set.kg || 0, set.reps, best[name].kg || 0, best[name].reps]);
      best[name] = set;
    }
  }
  return { month, by, last: last.reverse().slice(0, MOST_NEWS) };
}

/** The best one in the 12 weeks up to a day. `but`: a day to leave out. */
const bestAt = (days, end, but) => {
  const start = shiftDay(end, -7 * PAST_WEEKS);
  const those = days.filter((d) => d.day > start && d.day <= end && d.day !== but);
  return those.length ? top(those) : null;
};

/** Your best set of every exercise in the 12 weeks up to a day: { lift: [kg, reps] }. */
export function bestSetsBy(sessions, end, but) {
  const found = Object.entries(bestSets(sessions)).map(([lift, { days }]) => [lift, bestAt(days, end, but)]);
  return Object.fromEntries(found.filter((x) => x[1]).map(([lift, { kg, reps }]) => [lift, [kg, reps]]));
}

/** Everything the others get to see. */
export function myScores(training, today) {
  const sessions = training?.sessions || {};
  const lines = bestSets(sessions);
  const from = weekStart(today);
  const soFar = daysBetween(from, today) + 1;
  const week = { from, days: 0, sets: 0, kg: 0, by: Array(soFar).fill(0) };
  const weeks = Array(OLD_WEEKS).fill(0);
  for (const [day, s] of Object.entries(sessions)) {
    if (day > today || s.finished === false || !hasWork(s)) continue;
    if (day < from) {
      const ago = daysBetween(weekStart(day), from) / 7;
      if (ago <= OLD_WEEKS) weeks[OLD_WEEKS - ago] += countSets(s);
      continue;
    }
    week.days += 1;
    week.sets += countSets(s);
    week.kg += Math.round(sessionKg(s));
    for (let i = daysBetween(from, day); i < soFar; i += 1) week.by[i] += countSets(s);
  }
  const oldest = shiftDay(today, -7 * PAST_WEEKS);
  const last = (name) => lines[name].days[lines[name].days.length - 1].day;
  const names = Object.keys(lines).filter((name) => last(name) > oldest && last(name) <= today).sort((a, b) => last(b).localeCompare(last(a)) || a.localeCompare(b));
  const lifts = {};
  const past = {};
  for (const name of names.slice(0, MOST_LIFTS)) {
    const { days } = lines[name];
    const { kg, reps } = bestAt(days, today);
    lifts[name] = [kg, reps];
    past[name] = Array.from({ length: PAST_WEEKS }, (_, i) => {
      const sunday = shiftDay(from, 6 - 7 * (PAST_WEEKS - 1 - i));
      const set = bestAt(days, sunday < today ? sunday : today);
      return set ? r1(set.v) : null;
    });
  }
  return { lifts, past, week, weeks, records: recordsOf(sessions, today) };
}

// ---------- The tables ----------

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Best first, by `score`. The same result shares the place. */
function ranked(rows, me) {
  const sorted = [...rows].sort((a, b) => b.score - a.score || (b.id === me) - (a.id === me) || a.name.localeCompare(b.name));
  return sorted.map((r) => ({ ...r, me: r.id === me, rank: sorted.findIndex((x) => x.score === r.score) + 1 }));
}

/** This week, by sets: everyone's count the same, however heavy. A new week starts at zero for everyone, also for who hasn't opened the app yet. */
export function weekTable({ members, id }, today) {
  const from = weekStart(today);
  return ranked(
    members.map((m) => {
      const { days = 0, sets = 0, kg = 0 } = m.scores?.week?.from === from ? m.scores.week : {};
      return { id: m.id, name: m.name, score: sets, value: plural(sets, 'set'), sub: days ? `${plural(days, 'workout')}${kg ? ` · ${kg.toLocaleString('en-GB')} kg` : ''}` : 'Nothing yet' };
    }),
    id
  );
}

/** The sets someone did in the week of that Monday. */
function setsIn({ scores }, monday) {
  const { week, weeks } = scores || {};
  if (!week) return 0;
  const ago = daysBetween(monday, week.from) / 7;
  return ago === 0 ? week.sets : (ago > 0 && weeks?.[weeks.length - ago]) || 0;
}

/** Who won the weeks before this one, oldest first: [{ from, sets, ids }]. A draw has two winners, a week off none. */
export function pastWeeks({ members }, today) {
  return Array.from({ length: OLD_WEEKS }, (_, i) => {
    const from = mondayBack(weekStart(today), OLD_WEEKS - i);
    const all = members.map((m) => [m.id, setsIn(m, from)]);
    const sets = Math.max(...all.map((x) => x[1]));
    return { from, sets, ids: sets ? all.filter((x) => x[1] === sets).map((x) => x[0]) : [] };
  });
}

/** This month's records, everyone against their own best: the strongest has no head start. */
export function monthTable({ members, id }, today) {
  return ranked(
    members.map((m) => {
      const { by = [], last = [] } = m.scores?.records?.month === today.slice(0, 7) ? m.scores.records : {};
      const n = by[by.length - 1] || 0;
      return { id: m.id, name: m.name, score: n, value: plural(n, 'record'), sub: n ? (last[0] ? `Last: ${last[0][0]}` : '') : 'Nothing yet' };
    }),
    id
  );
}

/** The group's latest records this month: [{ key, id, name, me, lift, day, set, was }]. */
export function latestRecords({ members, id }, today) {
  return members
    .flatMap((m) =>
      (m.scores?.records?.month === today.slice(0, 7) ? m.scores.records.last || [] : []).map(([lift, day, kg, reps, kg0, reps0]) => ({ key: `${m.id} ${day} ${lift}`, id: m.id, name: m.name, me: m.id === id, lift, day, set: setText(lift, kg, reps), was: setText(lift, kg0, reps0) }))
    )
    .sort((a, b) => b.day.localeCompare(a.day) || b.me - a.me)
    .slice(0, MOST_NEWS);
}

// ---------- The body ----------

/** Best sets as numbers, for the points: { lift: estimated max, or repetitions }. */
export const valuesOf = (lifts) => Object.fromEntries(Object.entries(lifts || {}).filter(([lift]) => EXERCISES[lift]).map(([lift, set]) => [lift, capped(lift, worth(lift, set), set[0])]));

/** One muscle, by points (see strongest.js). `from`: the exercises they come from. */
export function muscleTable({ members, id }, muscle) {
  return ranked(
    members.flatMap((m) => {
      const lifts = m.scores?.lifts;
      const got = pointsIn(valuesOf(lifts), muscle);
      if (!got) return [];
      const [{ lift }] = got.from;
      return [{ id: m.id, name: m.name, score: Math.floor(got.points + 1e-6), value: `${Math.floor(got.points + 1e-6)}`, sub: `${setText(lift, ...lifts[lift])} · ${lift}`, from: got.from, sets: lifts }];
    }),
    id
  );
}

/** Whose each muscle is: { chest: rows, ... }, the strongest first. */
export const bodyOf = (board) => Object.fromEntries(PLACES.map((m) => [m, muscleTable(board, m)]));

/** How many muscles each one holds, the most first. Two who are level both do. */
export function heldTable({ members, id }, body) {
  return ranked(
    members.map((m) => ({ id: m.id, name: m.name, score: PLACES.filter((p) => body[p].some((r) => r.id === m.id && r.rank === 1)).length })),
    id
  );
}

/** The muscle to look at first: the one you are closest to taking. With all of them yours, the one closest to being lost. */
export function nextMuscle(body) {
  const mine = PLACES.map((m) => {
    const me = body[m].find((r) => r.me);
    const first = body[m][0];
    if (!first) return null;
    const second = body[m].find((r) => !r.me);
    return me?.rank === 1 ? { m, gap: second ? 10 + (me.score - second.score) / me.score : 30 } : { m, gap: me ? (first.score - me.score) / first.score : 5 };
  }).filter(Boolean);
  return mine.sort((a, b) => a.gap - b.gap)[0]?.m || PLACES[0];
}

/** What takes a muscle, in your own exercise, or what keeps it: one line. */
export function planFor(rows, muscle) {
  const me = rows.find((r) => r.me);
  if (!rows.length) return 'Free for the first one who trains it.';
  if (me?.rank === 1) {
    const second = rows.find((r) => !r.me);
    return !second ? 'Nobody else trained it in 12 weeks.' : second.rank === 1 ? 'You share it. One more rep makes it yours.' : null;
  }
  if (!me) return `Train it to get in. ${rows[0].name} has ${rows[0].score} points.`;
  const set = toBeat(me.sets, valuesOf(me.sets), muscle, rows[0].score);
  return set ? `${set.lift} ${setText(set.lift, set.kg, set.reps)} takes it.` : 'Too far for one set. It takes a few weeks.';
}

/** The lifts for a muscle that at least two of you do, the most shared first. Not on machines, which differ from gym to gym. */
export function sharedLifts({ members }, muscle) {
  const count = {};
  for (const m of members) for (const name of Object.keys(m.scores?.lifts || {})) if (placesOf(name).includes(muscle) && !DIFFER.includes(EXERCISES[name].equip)) count[name] = (count[name] || 0) + 1;
  const order = Object.keys(EXERCISES);
  return Object.keys(count)
    .filter((name) => count[name] > 1)
    .sort((a, b) => count[b] - count[a] || order.indexOf(a) - order.indexOf(b));
}

/** One lift: by estimated max, so nobody has to try a single to win. With your own weight, by repetitions. */
export function liftTable({ members, id }, name) {
  return ranked(
    members
      .filter((m) => m.scores?.lifts?.[name])
      .map((m) => {
        const set = m.scores.lifts[name];
        const own = EXERCISES[name].equip === 'bodyweight';
        const score = Math.floor(worth(name, set) + 1e-6);
        return { id: m.id, name: m.name, score, value: own ? plural(score, 'rep') : `${score} kg`, sub: !own ? setText(name, ...set) : set[0] > 0 ? `As hard as ${setText(name, ...set)}` : 'In one set' };
      }),
    id
  );
}

/** How far you are from the one ahead, or how far ahead you are: { place, text }. */
export function standing(rows, view) {
  const me = rows.find((r) => r.me && r.rank);
  if (!me) return { place: null, text: view === 'body' ? 'Not yours yet' : 'You haven’t done this one yet' };
  const others = rows.filter((r) => !r.me && r.rank);
  const place = ordinal(me.rank);
  const other = me.rank === 1 ? others[0] : others.filter((r) => r.rank < me.rank).pop();
  if (!other) return { place, text: 'Nobody else is here yet' };
  const gap = Math.abs(me.score - other.score);
  if (!gap) return { place, text: `Level with ${other.name}` };
  const much = view === 'body' ? plural(gap, 'point') : view === 'month' ? plural(gap, 'record') : view === 'week' ? plural(gap, 'set') : me.value.endsWith('kg') ? `${gap} kg` : plural(gap, 'rep');
  return { place, text: me.rank === 1 ? `${much} ahead of ${other.name}` : `${much} behind ${other.name}` };
}

// ---------- News ----------

/** Who took what between two answers, the best news first, or null: { text, good }. */
export function newsBetween(before, after, today) {
  const found = [];
  const [old, now] = [bodyOf(before), bodyOf(after)];
  for (const m of PLACES) {
    const holds = (rows, id) => rows.some((r) => r.id === id && r.rank === 1);
    const what = labelOf(m).toLowerCase();
    if (now[m].length < 2 || !old[m].length) continue;
    const had = old[m][0];
    const has = now[m][0];
    if (has.me && !holds(old[m], has.id) && now[m][1].rank > 1) found.push({ text: `You took ${what} from ${had.name}`, good: true });
    // Only when you were still training it: what you let go isn't taken. And joining the group isn't taking either.
    else if (!has.me && had.me && before.members.some((x) => x.id === has.id) && old[m][1]?.rank !== 1 && now[m].some((r) => r.me)) found.push({ text: `${has.name} took ${what} from you`, good: false });
  }
  const was = raceMarks(before, today);
  const { passed, passedBy } = passes(was, raceMarks({ ...after, race: was }, today), after.members);
  if (passed.length) found.push({ text: `You passed ${whoText(passed)} this week`, good: true, week: true });
  if (passedBy.length) found.push({ text: `${whoText(passedBy)} passed you this week`, good: false, week: true });
  return found.find((n) => n.good) || found[0] || null;
}

/** The group after the server answered. News stay until you open the leaderboard. */
export function withMembers(board, members, sent, today, at) {
  const next = { ...board, members, sent, at };
  const news = board.members?.length ? newsBetween(board, next, today) : null;
  return { ...next, race: raceMarks({ ...next, race: raceMarks(board, today) }, today), news: news || board.news || null };
}

const ORDINALS = ['th', 'st', 'nd', 'rd'];
export const ordinal = (n) => `${n}${(n % 100 > 10 && n % 100 < 14 ? null : ORDINALS[n % 10]) || 'th'}`;

/** One line about how it is going, for Train. */
export function boardLine(board, today) {
  if (board.news) return board.news.text;
  if (board.members.length < 2) return 'Send the code to a friend';
  const rows = weekTable(board, today);
  const me = rows.find((r) => r.me);
  if (!rows.some((r) => r.score)) return 'Nobody trained this week yet';
  if (!me?.score) return `${rows[0].name} leads this week`;
  return `${ordinal(me.rank)} of ${rows.length} this week`;
}

// ---------- Codes ----------

/** The code in what someone typed or pasted, also inside the whole invitation. Null when there is none. */
export function readCode(text) {
  const t = String(text || '').toUpperCase();
  const inside = /(?:^|[^A-Z0-9])([A-HJ-NP-Z2-9]{4})-([A-HJ-NP-Z2-9]{4})(?![A-Z0-9])/.exec(t);
  if (inside) return inside[1] + inside[2];
  const all = t.replace(/[\s-]/g, '');
  return /^[A-HJ-NP-Z2-9]{8}$/.test(all) ? all : null;
}
export const codeText = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;
/** Where friends get the app. The build puts it in (testflight.yml): this repository is public and the link has few places. */
const JOIN_LINK = process.env.EXPO_PUBLIC_JOIN_LINK || '';
/** What a friend needs to be in your group: the app for their phone, when there is a link to it (`needsLink`: say it even with one phone's only), and the code. */
export function invitation(code, { iphone = JOIN_LINK, android = '', needsLink = false } = {}) {
  const join = `tap Compete with friends and join with the code ${codeText(code)}`;
  if (!iphone && !needsLink) return `Train with me in Alter Rebirth. Open Train, ${join}`;
  const links = [iphone && `iPhone: ${iphone}`, android && `Android: ${android}`].filter(Boolean);
  return `Train with me in Alter Rebirth.\n\n1. Get the app\n${links.join('\n')}\n\n2. In Train, ${join}`;
}
