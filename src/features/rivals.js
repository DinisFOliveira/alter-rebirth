/**
 * Passing a friend in the week's race, and being passed (pure logic). board.race = { from, ahead: [ids], behind: [ids] }:
 * on which side of each friend you were last, since that Monday. Being level changes nothing: whoever was ahead still is,
 * so nobody passes anybody by catching up. On Monday it starts again, and the first to train passes nobody.
 */
import { weekStart } from './training';

/** The sets someone did in the week of that Monday. */
export const setsSince = (member, from) => (member?.scores?.week?.from === from ? member.scores.week.sets || 0 : 0);

/** Where you are now, from where you were (`race`, or null when nobody was looking). */
export function raceMarks({ members = [], id, race = null }, today) {
  const from = weekStart(today);
  const was = race?.from === from ? race : { ahead: [], behind: [] };
  const mine = setsSince(members.find((m) => m.id === id), from);
  const sides = members.filter((m) => m.id !== id).map((m) => {
    const gap = mine - setsSince(m, from);
    return [m.id, gap || (was.ahead.includes(m.id) ? 1 : was.behind.includes(m.id) ? -1 : 0)];
  });
  return { from, ahead: sides.filter((x) => x[1] > 0).map((x) => x[0]), behind: sides.filter((x) => x[1] < 0).map((x) => x[0]) };
}

/** Who changed sides between two of those: { passed (by you), passedBy }, as members of the group. */
export function passes(before, now, members) {
  if (before?.from !== now.from) return { passed: [], passedBy: [] };
  const both = (a, b) => members.filter((m) => a.includes(m.id) && b.includes(m.id));
  return { passed: both(before.behind, now.ahead), passedBy: both(before.ahead, now.behind) };
}

/** "Rui", "Rui and Marta" or "3 friends". */
export const whoText = (members) => (members.length > 2 ? `${members.length} friends` : members.map((m) => m.name).join(' and '));
