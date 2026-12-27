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
 * - In exams a few core habits decide the day, and the XP still goes by all of them.
 * - The way back after a relapse is soft: any one core habit keeps the first day, two the next, then all again. Kept
 *   isn't perfect: it gives no bonus, so falling on purpose never pays.
 * - Focus blocks and social challenges (even the ones that went badly) give XP too. A week that ends without its
 *   challenge takes SOCIAL_MISS, unless nothing is ever taken away (gentle).
 * Days are judged from program.judgeFrom (the day these rules arrived) and never today,
 * which is still open.
 * All this is the 'first' set of rules; RULE_SETS has the others and what they change.
 */
import { stages } from './alter';
import { addDays, dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { focusTimeOn, socialMissed, withBlock } from './life';
import { perObject } from './memo';
import { STREAK_BLOCK, STREAK_XP, coreIn, isFirstDay, isPerfectDay, wholeCore } from './program';
import { REVIEW_XP, isReviewed } from './review';
import { prsOn, workSets } from './training';
import { badDayAvailable, isRestDay, isVacation, withBadDay } from './wellbeing';

export const RULES = {
  strikesToRelapse: 3,
  healAfter: 5,
  missPenalty: 50,
  streakBonus: 0.05,
  maxMultiplier: 2,
};

/**
 * The sets of rules. program.xpRules = [{ from: day, key, soft }] says which one counts from each day on, so new rules
 * never judge the past again; days before the first entry go by 'first'. `soft`: with the soft way back after a relapse.
 * - firm: a miss costs at most three misses' worth and a relapse at most relapseMax XP, and a miss halves the
 *   streak's bonus instead of ending it. Focus counts by the minute, FOCUS_STEP minutes for 1 XP.
 * - fair: firm, and being one core habit short (of 3 or more) is no miss: the bonus slips SLIP days. The core habits
 *   share CORE_XP a day, the others give a little up to EXTRA_MAX, and a workout counts by its sets.
 * - work: fair, and warm-up sets don't count in a workout.
 * - gentle: work, and nothing is ever taken away: no strikes, no relapses (see gentle.js). Under the others, a rough day (state.badDays,
 *   one a week) goes by these.
 */
const FIRST = { missCap: Infinity, relapseMax: Infinity, keepHalf: false, byMinute: false, shared: false, gentle: false };
const FIRM = { ...FIRST, missCap: 3, relapseMax: 500, keepHalf: true, byMinute: true };
const FAIR = { ...FIRM, shared: true };
const WORK = { ...FAIR, workOnly: true };
const GENTLE = { ...WORK, gentle: true };
const ROUGH = { ...GENTLE, rough: true };
export const RULE_SETS = { first: FIRST, firm: FIRM, fair: FAIR, work: WORK, gentle: GENTLE };
/** The rules everyone moves to, from the day this version arrives. */
export const NEW_RULES = 'work';
export const CORE_XP = 60;
export const EXTRA_XP = 5;
export const EXTRA_MAX = 15;
export const SLIP = 3;
export const FULL_WORKOUT = 8; // sets
const MAX_PRS = 3;

/** The set of rules a day belongs to. */
export function ruleSetOn(state, day) {
  let key = 'first';
  for (const e of state.program?.xpRules || []) if (e.from <= day) key = e.key;
  return RULE_SETS[key] || FIRST;
}

/** The rules that judge a day: its set's, or the gentle ones if you called it a rough day. */
export function rulesOn(state, day) {
  const set = ruleSetOn(state, day);
  return set.shared && !set.gentle && state.badDays?.[day] ? { ...ROUGH, workOnly: set.workOnly } : set;
}

const RESTART_DAYS = 2;
/** Whether a day can be part of a soft way back: only where a relapse can happen, and from the day it arrived. */
const canRestart = (state, day, rules) => rules.shared && !rules.gentle && (state.program?.xpRules || []).some((e) => e.soft && e.from <= day);

export const WORKOUT_XP = 25;
export const PR_XP = 10;
export const COMEBACK_XP = 50;
export const REDEEM_DAYS = 3;
export const FOCUS_XP = 5; // a block, whatever its length, by the first rules
export const FOCUS_STEP = 5;
export const FOCUS_MAX = 50; // a day
export const SOCIAL_XP = 40;
export const SOCIAL_MISS = 20; // what a week without its challenge takes

/** What a day's focus blocks are worth. */
export function focusXp(state, day) {
  if (!rulesOn(state, day).byMinute) return FOCUS_XP * (state.focus?.[day] || 0);
  return Math.min(FOCUS_MAX, Math.round(focusTimeOn(state, day) / FOCUS_STEP));
}

/** What finishing this focus timer adds. */
export function blockXp(state, timer) {
  const day = dayKey(new Date(timer.endsAt));
  return focusXp({ ...state, ...withBlock(state, timer) }, day) - focusXp(state, day);
}

/** XP from what you did on a day, before any multiplier: habits, review, workout, focus, courage. */
function dayParts(state, d, xpById, rules) {
  const done = state.completions[d] || [];
  const core = wholeCore(state, d);
  const count = (ids) => ids.filter((id) => done.includes(id)).length;
  let habits = rules.shared
    ? (core.length ? Math.round(CORE_XP * (count(core) / core.length) ** 2) : 0) + Math.min(EXTRA_MAX, EXTRA_XP * done.filter((id) => !core.includes(id)).length)
    : done.reduce((n, id) => n + (xpById[id] ?? DEFAULT_HABIT_XP), 0);
  if (isReviewed(state.journal[d])) habits += REVIEW_XP;
  const w = state.training?.sessions?.[d];
  const prs = w?.finished ? prsOn(state.training, d).length : 0;
  const workout = w?.finished ? workoutXp(w, prs, rules) : 0;
  const focus = focusXp(state, d);
  const social = SOCIAL_XP * (state.social?.log || []).filter((e) => e.day === d).length;
  const deciding = coreIn(state, d, core);
  const asked = deciding.length;
  const coreDone = count(deciding);
  return { habits, workout, prs, extra: focus + social, deciding, asked, coreDone, near: rules.shared && asked > 2 && coreDone === asked - 1 };
}

/** What a day's workout gives once it is finished, by that day's rules. */
export function sessionXp(state, day) {
  const session = state.training?.sessions?.[day];
  return session ? workoutXp(session, prsOn(state.training, day).length, rulesOn(state, day)) : 0;
}

/** A finished workout's XP: by its sets when the rules say so (a full one has FULL_WORKOUT), plus its records. */
function workoutXp(session, prs, rules) {
  if (!rules.shared) return WORKOUT_XP + PR_XP * prs;
  const sets = session.exercises.reduce((n, e) => n + (rules.workOnly ? workSets(e) : e.sets).length, 0);
  return Math.round(WORKOUT_XP * Math.min(1, sets / FULL_WORKOUT)) + PR_XP * Math.min(MAX_PRS, prs);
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
  return { level, into, need, max, rank: stages()[level - 1].name };
}

const MAX_POWER = Math.round((RULES.maxMultiplier - 1) / RULES.streakBonus);
export const multiplierFor = (streakDays) => Math.min(RULES.maxMultiplier, 1 + RULES.streakBonus * streakDays);

const replays = perObject(() => new Map());

/** Replays the whole history and returns XP, level, streak, strikes and what happened. Once per state: a dozen places ask. */
export function progression(state, today = dayKey()) {
  const known = replays(state);
  const key = `${today} ${dayKey()}`; // today goes by the core habits you have now
  if (!known.has(key)) known.set(key, replay(state, today));
  const prog = known.get(key);
  return { ...prog, ...levelInfo(prog.xp) }; // the rank's name depends on the style of alters
}

function replay(state, today) {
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
  let power = 0; // the days of streak in the multiplier; the first rules lose it all with a miss, the others half
  let strikes = 0;
  let missesInRow = 0;
  let healRun = 0;
  let lost = 0;
  const events = [];
  let pendingComeback = false;
  let redemption = null; // { lost, run } after a relapse
  let restart = 0; // the day of the soft way back you are on, 1 or 2; one that isn't kept comes again
  const earned = {}; // XP each day gave, bonuses included (what a miss took isn't in here)
  const xpOn = {}; // XP you had on each day while it was still open, as progression(state, day) would say

  // Years of days go by here at every tick: each asks for its core habits once, and only a Sunday looks at its week.
  const days = Math.max(0, daysBetween(first, today));
  const weekday = parseDay(first).getDay();
  for (let i = 0, d = first; i <= days; i += 1, d = shiftDay(d, 1)) {
    const rules = rulesOn(state, d);
    if (rules.gentle && !rules.rough) strikes = 0;
    const parts = dayParts(state, d, xpById, rules);
    const vacation = isVacation(state, d);
    // Days without core habits (none picked yet) aren't judged either.
    const ruled = d >= judgeFrom && !vacation && parts.asked > 0;
    const perfect = d >= startDay && !vacation && isPerfectDay(state, d, parts.deciding);
    const mult = ruled && perfect ? multiplierFor(power + 1) : 1;
    const before = xp;
    xp += Math.round(parts.habits * mult) + parts.workout + parts.extra;
    if (parts.workout && d < today) {
      events.push({ day: d, type: 'workout', xp: parts.workout, text: `Workout${parts.prs ? ` · ${parts.prs} ${parts.prs === 1 ? 'record' : 'records'}` : ''}` });
    }

    // Comeback and redemption after a relapse (today counts as soon as it's perfect).
    if (ruled && perfect && pendingComeback) {
      xp += COMEBACK_XP;
      pendingComeback = false;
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
    xpOn[d] = xp;
    if ((weekday + i) % 7 === 0 && d < today && !rules.gentle && socialMissed(state, d, (day) => isVacation(state, day))) {
      const penalty = Math.min(xp, SOCIAL_MISS);
      xp -= penalty;
      lost += penalty;
      events.push({ day: d, type: 'social', xp: -penalty, text: 'The week ended without its challenge' });
    }

    if (ruled && d < today) {
      const enough = restart > 0 && parts.coreDone >= Math.min(restart, parts.asked);
      if (enough) restart = restart < RESTART_DAYS ? restart + 1 : 0;
      if (perfect) {
        streak += 1;
        power = Math.min(MAX_POWER, power + 1);
        missesInRow = 0;
        healRun += 1;
        if (strikes > 0 && healRun >= RULES.healAfter) {
          strikes -= 1;
          healRun = 0;
          events.push({ day: d, type: 'heal', xp: 0, text: `${RULES.healAfter} perfect days healed a strike` });
        }
      } else if (isRestDay(state, d)) {
        events.push({ day: d, type: 'rest', xp: 0, text: 'Rough day · no strike' });
      } else if (enough && canRestart(state, d, rules)) {
        missesInRow = 0;
        events.push({ day: d, type: 'near', xp: 0, text: 'On the way back · no strike' });
      } else if (parts.near) {
        missesInRow = 0;
        power = Math.max(0, power - SLIP);
        // The day you start is never judged, so there is nothing to forgive either.
        if (!isFirstDay(state, d)) events.push({ day: d, type: 'near', xp: 0, text: 'One core habit short · no strike' });
      } else if (!isFirstDay(state, d)) {
        streak = 0;
        power = rules.keepHalf ? Math.floor(power / 2) : 0;
        healRun = 0;
        if (redemption) redemption.run = 0;
        if (rules.rough) {
          // The strikes you already had stay as they were.
          events.push({ day: d, type: 'rest', xp: 0, text: 'Rough day · nothing lost' });
          continue;
        }
        if (rules.gentle) {
          missesInRow = 0;
          events.push({ day: d, type: 'miss', xp: 0, text: 'Missed day' });
          continue;
        }
        missesInRow += 1;
        strikes += 1;
        const penalty = Math.min(xp, RULES.missPenalty * Math.min(rules.missCap, missesInRow));
        xp -= penalty;
        lost += penalty;
        events.push({ day: d, type: 'miss', xp: -penalty, text: `Missed day · strike ${strikes}/${RULES.strikesToRelapse}` });
        if (strikes >= RULES.strikesToRelapse) {
          const from = levelInfo(xp).level;
          // Back to the start of the level before, or by relapseMax if that's less.
          const drop = Math.min(rules.relapseMax, xp - levelStartXp(Math.max(1, from - 1)));
          const to = levelInfo(xp - drop).level;
          xp -= drop;
          lost += drop;
          strikes = 0;
          pendingComeback = true;
          restart = 1;
          redemption = drop > 0 ? { lost: drop, run: 0 } : null; // nothing taken, nothing to win back
          events.push({ day: d, type: 'relapse', xp: -drop, text: to < from ? `Relapse · level ${from} → ${to}` : from === 1 ? 'Relapse · level 1 starts over' : 'Relapse' });
        }
      }
    }
  }

  const todayVacation = isVacation(state, today);
  const todayPerfect = startDay <= today && !todayVacation && isPerfectDay(state, today);
  const todayRest = !todayPerfect && isRestDay(state, today);
  const rules = rulesOn(state, today);
  const now = dayParts(state, today, xpById, rules);
  const soft = restart > 0 && restart < now.asked && !todayPerfect && !todayVacation && today >= judgeFrom && canRestart(state, today, rules);
  // Was yesterday a judged miss? (For "never miss twice".)
  const lastEvent = events[events.length - 1];
  const yesterday = dayKey(addDays(parseDay(today), -1));
  const missedYesterday = events.some((e) => e.day === yesterday && (e.type === 'miss' || e.type === 'relapse'));
  return {
    xp,
    streak: streak + (todayPerfect ? 1 : 0),
    // What finishing today's core habits is worth (or is already giving).
    multiplier: multiplierFor(power + 1),
    rules,
    // Not perfect, but safe: one core habit short, or enough for this day of the way back.
    todayNear: !todayPerfect && (now.near || (soft && now.coreDone >= restart)),
    // After a relapse: how many core habits, any of them, are enough today, and how many are done. Null when all count.
    restart: soft ? { need: restart, done: now.coreDone } : null,
    todayPerfect,
    todayRest,
    // Nothing to lose yet: the day you start is never a miss.
    firstDay: isFirstDay(state, today),
    strikes,
    healIn: strikes > 0 ? RULES.healAfter - healRun : null,
    lost,
    // What missing today would cost: the penalty, and whether it's the strike that relapses.
    missCost: rules.gentle ? 0 : RULES.missPenalty * Math.min(rules.missCap, missesInRow + 1),
    missRelapses: !rules.gentle && strikes + 1 >= RULES.strikesToRelapse,
    events: events.slice(-8).reverse(),
    relapses: events.filter((e) => e.type === 'relapse').map((e) => e.day),
    judgeFrom,
    earned,
    xpOn,
    todayVacation,
    missedYesterday,
    lastEvent,
    // After a relapse: is the comeback bonus waiting, and how far along is the redemption?
    comebackWaiting: pendingComeback,
    redemption: redemption ? { run: redemption.run, need: REDEEM_DAYS, back: Math.round(redemption.lost / 2) } : null,
  };
}

/**
 * "Yesterday was a rough day": { day, back, level }, with the XP that gives back and the level it leaves you on, or null
 * when it can't be one: it wasn't a miss, or there is another in the same week. setBadDay(day, true) says so.
 */
export function roughYesterday(state, today = dayKey()) {
  const prog = progression(state, today);
  const day = dayKey(addDays(parseDay(today), -1));
  if (!prog.missedYesterday || !badDayAvailable(state, day).ok) return null;
  const after = progression({ ...state, badDays: withBadDay(state, day, true) }, today);
  return after.missedYesterday ? null : { day, back: after.xp - prog.xp, level: after.level };
}
