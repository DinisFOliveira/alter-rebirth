/**
 * Alter levels: a hard system where XP can be lost.
 *
 * XP is replayed day by day from your history, so it's always consistent:
 * - Every habit gives its XP, a saved review gives REVIEW_XP.
 * - Perfect days (every core habit done) build a streak, and the streak multiplies that day's XP,
 *   +5% per day, up to ×2. Days that aren't perfect earn ×1.
 * - A missed day (a past day that wasn't perfect) costs 50 XP × the misses in a row, resets the
 *   streak and adds a strike.
 * - 3 strikes = relapse: your alter drops back to the start of the previous level (and can lose
 *   its evolution). Strikes go back to 0.
 * - 7 perfect days in a row heal one strike.
 * - A minimum day (see wellbeing.js) with the minimum done is not a miss: no penalty, no strike,
 *   the streak pauses.
 * - Milestones (7, 30, 100, 200 perfect days in a cycle) give bonus XP.
 * Days are judged from program.judgeFrom (the day these rules arrived) and never today,
 * which is still open.
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { cycleFor } from './plan';
import { MILESTONES, isPerfectDay } from './program';
import { REVIEW_XP, isReviewed } from './review';
import { isRestDay } from './wellbeing';

export const RULES = {
  strikesToRelapse: 3,
  healAfter: 7,
  missPenalty: 50,
  streakBonus: 0.05,
  maxMultiplier: 2,
};

const DEFAULT_HABIT_XP = 10;
const RANKS = ['Beginner', 'Apprentice', 'Committed', 'Disciplined', 'Focused', 'Relentless', 'Unstoppable', 'Master', 'Legend'];

/** XP needed to go from `level` to the next one. Grows faster than linearly. */
export const xpToNext = (level) => Math.round(150 * level ** 1.5);

/** Total XP at the start of a level. */
export function levelStartXp(level) {
  let total = 0;
  for (let l = 1; l < level; l += 1) total += xpToNext(l);
  return total;
}

export function levelInfo(xp) {
  let level = 1;
  let into = Math.max(0, xp);
  while (into >= xpToNext(level)) {
    into -= xpToNext(level);
    level += 1;
  }
  const rank = RANKS[Math.min(Math.floor((level - 1) / 2), RANKS.length - 1)];
  return { level, into, need: xpToNext(level), rank };
}

export const multiplierFor = (streakDays) => Math.min(RULES.maxMultiplier, 1 + RULES.streakBonus * streakDays);

/** Replays the whole history and returns XP, level, streak, strikes and what happened. */
export function progression(state, today = dayKey()) {
  const xpById = Object.fromEntries(state.habits.map((h) => [h.id, h.xp]));
  const startDay = state.program?.startDay || today;
  const judgeFrom = state.program?.judgeFrom || today;

  let first = startDay;
  for (const k of Object.keys(state.completions)) if (k < first) first = k;
  for (const k of Object.keys(state.journal)) if (k < first) first = k;

  let xp = state.xpBank || 0;
  let streak = 0;
  let strikes = 0;
  let missesInRow = 0;
  let healRun = 0;
  let lost = 0;
  const events = [];
  const perfectInCycle = {};

  const days = Math.max(0, daysBetween(first, today));
  for (let i = 0; i <= days; i += 1) {
    const d = dayKey(addDays(parseDay(first), i));
    const done = state.completions[d] || [];
    let base = done.reduce((n, id) => n + (xpById[id] ?? DEFAULT_HABIT_XP), 0);
    if (isReviewed(state.journal[d])) base += REVIEW_XP;

    const ruled = d >= judgeFrom;
    const perfect = d >= startDay && isPerfectDay(state, d);
    const mult = ruled && perfect ? multiplierFor(streak + 1) : 1;
    xp += Math.round(base * mult);

    const cycle = cycleFor(state.plan, d);
    if (perfect && d >= cycle.start) {
      const key = cycle.key;
      perfectInCycle[key] = (perfectInCycle[key] || 0) + 1;
      const m = MILESTONES.find((x) => x.day === perfectInCycle[key]);
      if (m) {
        xp += m.xp;
        events.push({ day: d, type: 'milestone', xp: m.xp, text: `${m.day} perfect days` });
      }
    }

    if (ruled && d < today) {
      if (perfect) {
        streak += 1;
        missesInRow = 0;
        healRun += 1;
        if (strikes > 0 && healRun >= RULES.healAfter) {
          strikes -= 1;
          healRun = 0;
          events.push({ day: d, type: 'heal', xp: 0, text: `${RULES.healAfter} perfect days healed a strike` });
        }
      } else if (isRestDay(state, d)) {
        events.push({ day: d, type: 'rest', xp: 0, text: 'Minimum day · no strike' });
      } else {
        streak = 0;
        healRun = 0;
        missesInRow += 1;
        strikes += 1;
        const penalty = Math.min(xp, RULES.missPenalty * missesInRow);
        xp -= penalty;
        lost += penalty;
        events.push({ day: d, type: 'miss', xp: -penalty, text: `Missed day · strike ${strikes}/${RULES.strikesToRelapse}` });
        if (strikes >= RULES.strikesToRelapse) {
          const from = levelInfo(xp).level;
          const to = Math.max(1, from - 1);
          const drop = xp - levelStartXp(to);
          xp -= drop;
          lost += drop;
          strikes = 0;
          events.push({ day: d, type: 'relapse', xp: -drop, text: `Relapse · level ${from} → ${to}` });
        }
      }
    }
  }

  const todayPerfect = startDay <= today && isPerfectDay(state, today);
  const todayRest = !todayPerfect && isRestDay(state, today);
  return {
    xp,
    ...levelInfo(xp),
    streak: streak + (todayPerfect ? 1 : 0),
    // What finishing today's core habits is worth (or is already giving).
    multiplier: multiplierFor(streak + 1),
    todayPerfect,
    todayRest,
    strikes,
    healIn: strikes > 0 ? RULES.healAfter - healRun : null,
    lost,
    // What missing today would cost: the penalty, and whether it's the strike that relapses.
    missCost: RULES.missPenalty * (missesInRow + 1),
    missRelapses: strikes + 1 >= RULES.strikesToRelapse,
    events: events.slice(-8).reverse(),
    judgeFrom,
  };
}
