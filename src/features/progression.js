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
 * - 5 perfect days in a row heal one strike.
 * - A minimum day (see wellbeing.js) with the minimum done is not a miss: no penalty, no strike,
 *   the streak pauses.
 * - Every 5 perfect days in a row give a streak bonus (STREAK_XP). Today counts as soon as it's
 *   perfect. A missed day starts the count again; a minimum day or a vacation pauses it.
 * - A finished workout gives WORKOUT_XP, plus PR_XP per exercise with a new record.
 * - After a relapse, the first perfect day is a comeback (+COMEBACK_XP), and 3 perfect days in a row
 *   win back half of the XP the relapse took (redemption).
 * - Vacation days (see wellbeing.js) are never judged: no penalty, no strike, no multiplier, no
 *   streak bonus. Habits still give their plain XP.
 * - Focus blocks and social challenges (even the ones that went badly) give XP too.
 * Days are judged from program.judgeFrom (the day these rules arrived) and never today,
 * which is still open.
 */
import { STAGES } from './alter';
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { STREAK_BLOCK, STREAK_XP, hasCore, isFirstDay, isPerfectDay } from './program';
import { REVIEW_XP, isReviewed } from './review';
import { prsOn } from './training';
import { isRestDay, isVacation } from './wellbeing';

export const RULES = {
  strikesToRelapse: 3,
  healAfter: 5,
  missPenalty: 50,
  streakBonus: 0.05,
  maxMultiplier: 2,
};

export const WORKOUT_XP = 25;
export const PR_XP = 10;
export const COMEBACK_XP = 50;
export const REDEEM_DAYS = 3;
export const FOCUS_XP = 5;
export const SOCIAL_XP = 40;

/** XP from what you did on a day, before any multiplier: habits, review, workout, focus, courage. */
function dayParts(state, d, xpById) {
  const done = state.completions[d] || [];
  let habits = done.reduce((n, id) => n + (xpById[id] ?? DEFAULT_HABIT_XP), 0);
  if (isReviewed(state.journal[d])) habits += REVIEW_XP;
  const w = state.training?.sessions?.[d];
  const prs = w?.finished ? prsOn(state.training, d).length : 0;
  const workout = w?.finished ? WORKOUT_XP + PR_XP * prs : 0;
  const focus = FOCUS_XP * (state.focus?.[d] || 0);
  const social = SOCIAL_XP * (state.social?.log || []).filter((e) => e.day === d).length;
  return { habits, workout, prs, extra: focus + social };
}

const DEFAULT_HABIT_XP = 10;
/**
 * Total XP at the start of each level, 1 to MAX_LEVEL. Early levels come in days, the last ones in
 * months: around 120 XP a day reaches level 5 in about 3 weeks and level 10 in about 6 months.
 */
const LEVEL_XP = [0, 300, 800, 1600, 2800, 4500, 7000, 10500, 15000, 21000];
export const MAX_LEVEL = LEVEL_XP.length;

/** Total XP at the start of a level. */
export const levelStartXp = (level) => LEVEL_XP[Math.max(1, Math.min(level, MAX_LEVEL)) - 1];

/** Level, XP into it and XP it needs (0 at the top level); the rank is the alter of that level. */
export function levelInfo(xp) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= LEVEL_XP[level]) level += 1;
  const max = level === MAX_LEVEL;
  const into = Math.max(0, xp - LEVEL_XP[level - 1]);
  const need = max ? 0 : LEVEL_XP[level] - LEVEL_XP[level - 1];
  return { level, into, need, max, rank: STAGES[level - 1].name };
}

export const multiplierFor = (streakDays) => Math.min(RULES.maxMultiplier, 1 + RULES.streakBonus * streakDays);

/** Replays the whole history and returns XP, level, streak, strikes and what happened. */
export function progression(state, today = dayKey()) {
  const xpById = Object.fromEntries([...(state.archivedHabits || []), ...state.habits].map((h) => [h.id, h.xp]));
  const startDay = state.program?.startDay || today;
  const judgeFrom = state.program?.judgeFrom || today;

  let first = startDay;
  for (const k of Object.keys(state.completions)) if (k < first) first = k;
  for (const k of Object.keys(state.journal)) if (k < first) first = k;
  for (const k of Object.keys(state.training?.sessions || {})) if (k < first) first = k;
  for (const k of Object.keys(state.focus || {})) if (k < first) first = k;
  for (const e of state.social?.log || []) if (e.day < first) first = e.day;

  let xp = state.xpBank || 0;
  let streak = 0;
  let strikes = 0;
  let missesInRow = 0;
  let healRun = 0;
  let lost = 0;
  const events = [];
  let pendingComeback = false;
  let comebacks = 0;
  let redemption = null; // { lost, run } after a relapse
  const earned = {}; // XP each day gave, bonuses included (what a miss took isn't in here)

  const days = Math.max(0, daysBetween(first, today));
  for (let i = 0; i <= days; i += 1) {
    const d = dayKey(addDays(parseDay(first), i));
    const parts = dayParts(state, d, xpById);
    const vacation = isVacation(state, d);
    // Days without core habits (none picked yet) aren't judged either.
    const ruled = d >= judgeFrom && !vacation && hasCore(state, d);
    const perfect = d >= startDay && !vacation && isPerfectDay(state, d);
    const mult = ruled && perfect ? multiplierFor(streak + 1) : 1;
    const before = xp;
    xp += Math.round(parts.habits * mult) + parts.workout + parts.extra;
    if (parts.workout && d < today) {
      events.push({ day: d, type: 'workout', xp: parts.workout, text: `Workout${parts.prs ? ` · ${parts.prs} PR${parts.prs === 1 ? '' : 's'}` : ''}` });
    }

    // Comeback and redemption after a relapse (today counts as soon as it's perfect).
    if (ruled && perfect && pendingComeback) {
      xp += COMEBACK_XP;
      pendingComeback = false;
      comebacks += 1;
      events.push({ day: d, type: 'comeback', xp: COMEBACK_XP, text: 'Comeback · first perfect day after a relapse' });
    }
    if (ruled && perfect && redemption) {
      redemption.run += 1;
      if (redemption.run >= REDEEM_DAYS) {
        const back = Math.round(redemption.lost / 2);
        xp += back;
        lost -= back;
        events.push({ day: d, type: 'redeem', xp: back, text: `Redemption · ${REDEEM_DAYS} perfect days won back half` });
        redemption = null;
      }
    }

    // Streak bonus: this perfect day closes a block of 5 in a row (the streak so far counts past days only).
    if (ruled && perfect && (streak + 1) % STREAK_BLOCK === 0) {
      xp += STREAK_XP;
      events.push({ day: d, type: 'streak', xp: STREAK_XP, text: `${streak + 1} perfect days in a row` });
    }
    earned[d] = xp - before;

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
      } else if (!isFirstDay(state, d)) {
        streak = 0;
        healRun = 0;
        if (redemption) redemption.run = 0;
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
          pendingComeback = true;
          redemption = drop > 0 ? { lost: drop, run: 0 } : null; // nothing taken, nothing to win back
          events.push({ day: d, type: 'relapse', xp: -drop, text: to < from ? `Relapse · level ${from} → ${to}` : 'Relapse' });
        }
      }
    }
  }

  const todayVacation = isVacation(state, today);
  const todayPerfect = startDay <= today && !todayVacation && isPerfectDay(state, today);
  const todayRest = !todayPerfect && isRestDay(state, today);
  // Was yesterday a judged miss? (For "never miss twice".)
  const lastEvent = events[events.length - 1];
  const yesterday = dayKey(addDays(parseDay(today), -1));
  const missedYesterday = events.some((e) => e.day === yesterday && (e.type === 'miss' || e.type === 'relapse'));
  return {
    xp,
    ...levelInfo(xp),
    streak: streak + (todayPerfect ? 1 : 0),
    // What finishing today's core habits is worth (or is already giving).
    multiplier: multiplierFor(streak + 1),
    todayPerfect,
    todayRest,
    // Nothing to lose yet: the day you start is never a miss.
    firstDay: isFirstDay(state, today),
    strikes,
    healIn: strikes > 0 ? RULES.healAfter - healRun : null,
    lost,
    // What missing today would cost: the penalty, and whether it's the strike that relapses.
    missCost: RULES.missPenalty * (missesInRow + 1),
    missRelapses: strikes + 1 >= RULES.strikesToRelapse,
    events: events.slice(-8).reverse(),
    judgeFrom,
    earned,
    todayVacation,
    missedYesterday,
    lastEvent,
    // After a relapse: is the comeback bonus waiting, and how far along is the redemption?
    comebackWaiting: pendingComeback,
    comebacks,
    redemption: redemption ? { run: redemption.run, need: REDEEM_DAYS, back: Math.round(redemption.lost / 2) } : null,
  };
}
