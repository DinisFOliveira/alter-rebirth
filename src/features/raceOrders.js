/**
 * What happens in the week's race while you aren't looking (pure logic): the line on a finished workout, the party when
 * you pass a friend, and what the iPhone needs to tell you that one passed you with the app closed (modules/alter-race).
 */
import { standing, weekTable } from './board';
import { addDays, dayKey, parseDay, shiftDay } from './dates';
import { shiftTime } from './clock';
import { raceMarks, setsSince } from './rivals';
import { activeProgram, countSets, nextDay, weekStart } from './training';
import { isVacation } from './wellbeing';

/** Nobody is told anything from bedtime until this long after getting up. */
const AFTER_WAKE = 30;
const NIGHT = { bed: '22:30', wake: '08:00' };
const LOOK = 7; // days: longer than that without opening the app, the race is another one

/** The group with your scores as they are on this iPhone now. */
export const withMine = (board, scores) => ({ ...board, members: board.members.map((m) => (m.id === board.id ? { ...m, scores } : m)) });

/** Under a finished workout: { text, passed }, or null when nobody else is in this week's race. */
export function raceLine(board, scores, session, day, today) {
  const from = weekStart(today);
  if (!board || day < from || !board.members.some((m) => m.id !== board.id && setsSince(m, from))) return null;
  const rows = weekTable(withMine(board, scores), today);
  const mine = scores.week.sets;
  const before = mine - countSets(session);
  const passed = rows.filter((r) => !r.me && r.score > before && r.score < mine);
  const { place, text } = standing(rows, 'week');
  const here = `${place} of ${rows.length} this week`;
  if (!passed.length) return { passed: false, text: `${here}. ${text}` };
  return { passed: true, text: `You passed ${passed.length > 2 ? `${passed.length} friends` : passed.map((r) => r.name).join(' and ')}. ${here}` };
}

/** The confetti for the news that you passed someone or took a muscle (`news` as in board.js). */
export function raceParty(board, today) {
  const rows = weekTable(board, today);
  const { place, text } = standing(rows, 'week');
  const { news } = board;
  return { key: `race-${news.text}-${board.at}`, emoji: '🏁', title: news.text.replace(/ this week$/, ''), sub: news.week ? `${place} of ${rows.length} this week. ${text}` : 'Now keep it.' };
}

/** The workout that comes next, with the sets it has: { name, sets }, or null. */
function nextWorkout(training, today) {
  const program = activeProgram(training);
  const day = training?.sessions?.[today] ? dayKey(addDays(parseDay(today), 1)) : today;
  const next = program?.days?.find((d) => d.id === nextDay(training, program, day));
  const sets = next?.exercises?.reduce((n, e) => n + (Number(e.sets) || 0), 0);
  return sets ? { name: next.name, sets } : null;
}

/**
 * For the iPhone, which asks the server now and then: { url, body (what you sent last), id, from (the race's Monday), mine (your
 * sets), ahead (the friends you are in front of), quiet: [from, to], mute: [days], next }. Null when there is nothing to
 * look for: no group, reminders off, or this one.
 */
export function raceOrders(state, scores, today, server) {
  const { board, reminders } = state;
  if (!board?.code || board.sample || !server || board.members.length < 2 || !reminders?.on || reminders.off?.race) return null;
  const now = withMine(board, scores);
  const { from, ahead } = raceMarks(now, today);
  const { bed, wake } = reminders.schedule || NIGHT;
  return {
    url: `${server}/groups/${board.code}/scores`,
    body: JSON.stringify({ name: board.name, scores }),
    id: board.id,
    from,
    mine: scores.week.sets,
    ahead,
    quiet: [bed, shiftTime(wake, AFTER_WAKE)],
    mute: Array.from({ length: LOOK }, (_, i) => shiftDay(today, i)).filter((d) => isVacation(state, d)),
    next: nextWorkout(state.training, today),
  };
}
