/** Playing without losing anything: in your first week, and offered when the hard rules keep knocking you down (pure logic). The rules are in progression.js. */
import { shiftDay } from './dates';
import { NEW_RULES, RULE_SETS, ruleSetOn } from './progression';

/** This many relapses in this many days: at that point the rules take more than you can win back. */
export const FALLS = 3;
export const WITHIN = 21;
/** The question stays this long after the last fall, and a "no" keeps it away for this long. */
const STAYS = 3;
const AGAIN = 60;

/** Is today a day to offer it? { falls } or null. `relapses`: their days, oldest first, from progression(). */
export function gentleAsk(state, relapses, today) {
  if (ruleSetOn(state, today).gentle) return null;
  const said = state.prefs?.gentleAsked;
  if (said && said > shiftDay(today, -AGAIN)) return null;
  const falls = relapses.filter((d) => d < today && d >= shiftDay(today, -WITHIN));
  return falls.length >= FALLS && falls.at(-1) >= shiftDay(today, -STAYS) ? { falls: falls.length } : null;
}

/** program.xpRules with nothing to lose (`on`) or with strikes again, from `from`. The days before keep their rules. */
export function withGentle(xpRules, on, from) {
  const before = (xpRules || []).filter((e) => e.from < from);
  const key = on ? 'gentle' : NEW_RULES;
  return before.at(-1)?.key === key ? before : [...before, { from, key, soft: true }];
}

/** The rules someone new starts with: a week to learn the app with nothing to lose, then strikes. */
const LEARNING = 7;
export const newRules = (day) => [
  { from: day, key: 'gentle', soft: true },
  { from: shiftDay(day, LEARNING), key: NEW_RULES, soft: true },
];

/** In that first week: the day strikes start. Null once they have, or if you chose otherwise. */
export function strikesFrom(state, today) {
  if (!ruleSetOn(state, today).gentle) return null;
  return (state.program?.xpRules || []).find((e) => e.from > today && !RULE_SETS[e.key]?.gentle)?.from ?? null;
}

/** Is it on, or will it be from tomorrow? For the switch in Settings. */
export const gentleNext = (state, today) => ruleSetOn(state, shiftDay(today, 1)).gentle;
