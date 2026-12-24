/**
 * The leaderboard with your friends (pure logic): what you send, and who is ahead in what. Asking the server is in
 * boardApi.js, and the server itself in /server.
 *
 * state.board, or null while you aren't in a group:
 *   { code, id, name, members, at, sent, news }
 *   name: yours, typed for the group. Never the alter's: that one is private
 *   members = [{ id, name, at, scores }], you included; sent: the scores you sent last, as text; news: who passed whom
 * scores = {
 *   lifts: { 'Bench press': [kg, reps] },   the best set ever, kg 0 for moves with your own weight
 *   past: { 'Bench press': [82, 82, 86.5] },  the best one at the end of each of the last 12 weeks, this one last
 *   week: { from, days, sets, kg, by },     this week's workouts; by: the sets so far at the end of each day
 *   up: { part, lifts, line } | null,       how much stronger than four weeks ago (0.05 is 5%), over how many lifts;
 *                                           line: how it got there, a point every four days
 * }
 * Only exercises of the app's own list are sent: a name you made up stays yours.
 */
import { EXERCISES } from './exercises';
import { dayKey, daysBetween, shiftDay } from './dates';
import { perObject } from './memo';
import { countSets, e1rm, hasWork, isWork, sessionKg, weekStart } from './training';

/** A set longer than this says little about how heavy you can go. */
const MOST_REPS = 12;
const MOST_LIFTS = 40;
/** Progress: the last four weeks, next to the eight before them. */
const NOW_DAYS = 28;
const BEFORE_DAYS = 56;
/** Of a line that shows how someone got where they are. */
const PAST_WEEKS = 12;
const UP_POINTS = 7;
/** One good day on one machine isn't getting stronger: it takes this many lifts. */
export const UP_LIFTS = 3;

const back = (day, n) => shiftDay(day, -n);

/** The best set of each day, for every exercise that can be compared: { name: { own, days: [{ day, v, kg, reps }] } }. */
const bestSets = perObject((sessions) => {
  const out = {};
  for (const day of Object.keys(sessions).sort()) {
    if (sessions[day].finished === false) continue;
    for (const ex of sessions[day].exercises || []) {
      const info = EXERCISES[ex.name];
      if (!info || info.secs) continue;
      const own = info.equip === 'bodyweight';
      for (const s of ex.sets) {
        // A pull-up with a belt can't be measured against one without it.
        if (!isWork(s) || !(s.reps > 0) || (own ? s.kg > 0 : !(s.kg > 0) || s.reps > MOST_REPS)) continue;
        const v = own ? s.reps : e1rm(s.kg, s.reps);
        const line = (out[ex.name] ||= { own, days: [] });
        const last = line.days[line.days.length - 1];
        const set = { day, v, kg: own ? 0 : s.kg, reps: s.reps };
        if (last?.day !== day) line.days.push(set);
        else if (v > last.v) Object.assign(last, set);
      }
    }
  }
  return out;
});

const r1 = (n) => Math.round(n * 10) / 10;
const r3 = (n) => Math.round(n * 1000) / 1000;
const top = (days) => days.reduce((a, b) => (b.v > a.v ? b : a));

/** How much stronger you got: the average over your lifts, or null while there is too little to tell. */
function progress(lines, today) {
  const now = back(today, NOW_DAYS - 1);
  const before = back(now, BEFORE_DAYS);
  const parts = [];
  for (const { own, days } of Object.values(lines)) {
    if (own) continue;
    const old = days.filter((d) => d.day >= before && d.day < now);
    const recent = days.filter((d) => d.day >= now && d.day <= today);
    // New to it: the first day is where you started.
    const from = old.length ? top(old) : recent.shift();
    if (!from || !recent.length) continue;
    parts.push((until) => {
      const so = recent.filter((d) => d.day <= until);
      return so.length ? Math.min(0.5, Math.max(-0.2, top(so).v / from.v - 1)) : 0;
    });
  }
  if (parts.length < UP_LIFTS) return null;
  const at = (until) => Math.max(0, r3(parts.reduce((n, part) => n + part(until), 0) / parts.length));
  const line = Array.from({ length: UP_POINTS }, (_, i) => at(back(today, ((UP_POINTS - 1 - i) * NOW_DAYS) / UP_POINTS)));
  return { part: at(today), lifts: parts.length, line: [0, ...line] };
}

/** Everything the others get to see. */
export function myScores(training, today) {
  const sessions = training?.sessions || {};
  const lines = bestSets(sessions);
  const from = weekStart(today);
  const soFar = daysBetween(from, today) + 1;
  const week = { from, days: 0, sets: 0, kg: 0, by: Array(soFar).fill(0) };
  for (const [day, s] of Object.entries(sessions)) {
    if (day < from || day > today || s.finished === false || !hasWork(s)) continue;
    week.days += 1;
    week.sets += countSets(s);
    week.kg += Math.round(sessionKg(s));
    for (let i = daysBetween(from, day); i < soFar; i += 1) week.by[i] += countSets(s);
  }
  const last = (name) => lines[name].days[lines[name].days.length - 1].day;
  const names = Object.keys(lines).sort((a, b) => last(b).localeCompare(last(a)) || a.localeCompare(b));
  const lifts = {};
  const past = {};
  for (const name of names.slice(0, MOST_LIFTS)) {
    const { days } = lines[name];
    const { kg, reps } = top(days);
    lifts[name] = [kg, reps];
    past[name] = Array.from({ length: PAST_WEEKS }, (_, i) => {
      const next = shiftDay(from, -7 * (PAST_WEEKS - 2 - i)); // the Monday after that week
      const done = days.filter((d) => d.day < next && d.day <= today);
      return done.length ? r1(top(done).v) : null;
    });
  }
  return { lifts, past, week, up: progress(lines, today) };
}

// ---------- The tables ----------

const plain = (kg) => `${Math.round(kg * 100) / 100}`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** What a set is worth in a table: kilos of an estimated max, or repetitions. */
export const worth = ([kg, reps]) => (kg > 0 ? e1rm(kg, reps) : reps);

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
      return { id: m.id, name: m.name, score: sets, value: plural(sets, 'set'), sub: days ? `${plural(days, 'workout')}${kg ? ` · ${kg.toLocaleString('en-GB')} kg moved` : ''}` : 'Nothing yet' };
    }),
    id
  );
}

/** Who got stronger. The ones it can't tell about come last, without a place: too few workouts, or gone quiet. */
export function progressTable({ members, id }, today) {
  const quiet = (m) => daysBetween(dayKey(new Date(m.at)), today) >= NOW_DAYS;
  const has = (m) => m.scores?.up?.lifts >= UP_LIFTS && !quiet(m);
  return [
    ...ranked(
      members.filter(has).map(({ id: who, name, scores: { up } }) => ({ id: who, name, score: Math.round(up.part * 1000), value: `+${(up.part * 100).toFixed(1)}%`, sub: plural(up.lifts, 'lift') })),
      id
    ),
    ...members.filter((m) => !has(m)).map((m) => ({ id: m.id, name: m.name, me: m.id === id, rank: null, value: '–', sub: quiet(m) ? 'Quiet for four weeks' : 'Needs two weeks of workouts' })),
  ];
}

/** The ones everybody asks about. */
const CLASSICS = ['Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Pull-up'];

/** The lifts at least two of you have done: the classics, then the most shared and the biggest. */
export function sharedLifts({ members }) {
  const count = {};
  for (const m of members) for (const name of Object.keys(m.scores?.lifts || {})) if (EXERCISES[name]) count[name] = (count[name] || 0) + 1;
  const place = (name) => (CLASSICS.includes(name) ? CLASSICS.indexOf(name) : CLASSICS.length);
  return Object.keys(count)
    .filter((name) => count[name] > 1)
    .sort((a, b) => place(a) - place(b) || count[b] - count[a] || (EXERCISES[b].rest || 0) - (EXERCISES[a].rest || 0) || a.localeCompare(b));
}

/** One lift: by estimated max, so nobody has to try a single to win. */
export function liftTable({ members, id }, name) {
  return ranked(
    members
      .filter((m) => m.scores?.lifts?.[name])
      .map((m) => {
        const set = m.scores.lifts[name];
        const [kg, reps] = set;
        return { id: m.id, name: m.name, score: Math.floor(worth(set) + 1e-6), value: kg > 0 ? `${Math.floor(worth(set) + 1e-6)} kg` : plural(reps, 'rep'), sub: kg > 0 ? `${plain(kg)} kg × ${reps}` : 'In one set' };
      }),
    id
  );
}

/** How far you are from the one ahead, or how far ahead you are: { place, text }. */
export function standing(rows, view) {
  const me = rows.find((r) => r.me && r.rank);
  if (!me) return { place: null, text: view === 'up' ? 'Two weeks of workouts and you’re in' : 'You haven’t done this one yet' };
  const others = rows.filter((r) => !r.me && r.rank);
  const place = ordinal(me.rank);
  const other = me.rank === 1 ? others[0] : others.filter((r) => r.rank < me.rank).pop();
  if (!other) return { place, text: 'Nobody else is here yet' };
  const gap = Math.abs(me.score - other.score);
  if (!gap) return { place, text: `Level with ${other.name}` };
  const much = view === 'up' ? `${(gap / 10).toFixed(1)}%` : view === 'week' ? plural(gap, 'set') : me.value.endsWith('kg') ? `${gap} kg` : plural(gap, 'rep');
  return { place, text: me.rank === 1 ? `${much} ahead of ${other.name}` : `${much} behind ${other.name}` };
}

// ---------- News ----------

/** Who passed whom between two answers, the best news first, or null: { text, good }. */
export function newsBetween(before, after, today) {
  const table = (board, name) => (name ? liftTable(board, name) : weekTable(board, today));
  const place = (rows, id) => rows.find((r) => r.id === id)?.rank;
  const shared = sharedLifts(before);
  const found = [];
  for (const name of [...sharedLifts(after).filter((n) => shared.includes(n)), null]) {
    const [old, now] = [table(before, name), table(after, name)];
    const [mine, mineNow] = [place(old, after.id), place(now, after.id)];
    if (!mine || !mineNow) continue;
    for (const r of now) {
      const theirs = place(old, r.id);
      if (r.me || !theirs) continue;
      const where = name ? `on ${name}` : 'this week';
      // A draw in the week is mostly Monday, with everyone at zero: starting first isn't passing.
      if (!name && theirs === mine) continue;
      if (theirs <= mine && mineNow < r.rank) found.push({ text: `You passed ${r.name} ${where}`, good: true });
      else if (mine <= theirs && r.rank < mineNow) found.push({ text: `${r.name} passed you ${where}`, good: false });
    }
  }
  return found.find((n) => n.good) || found[0] || null;
}

/** The group after the server answered. News stay until you open the leaderboard. */
export function withMembers(board, members, sent, today, at) {
  const next = { ...board, members, sent, at };
  return { ...next, news: (board.members?.length ? newsBetween(board, next, today) : null) || board.news || null };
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
export const invitation = (code) => `Train with me in Alter Rebirth. Open Train, tap Friends and join with the code ${codeText(code)}`;
