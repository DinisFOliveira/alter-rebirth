/**
 * Is your weight going where you want it to, and what is the one thing to change (pure logic): the plan card in Calories
 * and the word under the plate. The trend and its range are the ones of the weight chart in Progress, so they never disagree.
 */
import { daysBetween, parseDay, shiftDay } from './dates';
import { foodWeek } from './foodStats';
import { goalNumbers, goalOn, goalStatus } from './nutrition';
import { KCAL_PER_KG, PHASE_INFO, dayTargets, isCustomPlan, nextPhaseChange, paceWord, phasePreview, planPhases, projectWeight, rateTone, shortDate, trendStatus } from './plan';
import { LIGHTEST_TEXT, fmtKg, fmtRate, heldText } from './planUi';

const WEIGH_INS = 6; // in 14 days, what the trend needs
const SETTLE = 14; // the first days of a goal or a phase move water, not fat or muscle
const FULL_DAYS = 3; // of food in the last week, to tell the goal from the eating
// Kcal a day away from the goal that explain a weight off its pace: what the tip under the week of food goes by too.
const CLEAR = 150;
const CLEAR_GAIN = 80; // under it while you gain, where the whole surplus is a few hundred
const FAR = 104; // weeks: later than this isn't a date any more

const TITLE = { '✓': 'On track', 'too slow': 'Too slow', 'too fast': 'Too fast', 'wrong way': 'Going the wrong way', gaining: 'Drifting up', losing: 'Drifting down' };
const NEARLY = { ...TITLE, 'too slow': 'A little slow', 'too fast': 'A little fast' };

/** The last day you changed the calories of your own goal from here, or null. */
const lastChange = (state) => state.nutrition.goal.adjusts?.at(-1)?.day ?? null;

const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

/** How much more (or less) a day would close the gap between the weight's pace and yours, in steps nobody has to weigh. */
function correction(gap) {
  const kcal = Math.round((Math.abs(gap) * KCAL_PER_KG) / 7 / 50) * 50;
  return Math.max(100, Math.min(250, kcal));
}

/** On track: nothing to change, also when the week of food is off its goal. The scale has the last word, not the estimate. */
function keepGoing(state, today) {
  const week = foodWeek(state, today);
  return week.whole >= FULL_DAYS && Math.abs(week.diff) > CLEAR ? 'Your weight is right with what you eat now. Keep eating like this.' : 'Nothing to change.';
}

/** The one thing to change when the weight isn't at its pace: { advice, fix (kcal a day your goal should move by) }. `dir` is 1 to eat more, -1 to eat less. */
function whatToChange(state, today, dir, own, targets, trend) {
  const week = foodWeek(state, today);
  if (week.whole < FULL_DAYS) return { advice: 'Log your food for a few full days. Then this can tell why.' };
  // What you eat explains it: another goal would only run away from it.
  if (dir * -week.diff > (dir > 0 && week.way === 1 ? CLEAR_GAIN : CLEAR)) return { advice: dir > 0 ? 'You are eating under your goal. Get there first.' : 'You are eating over your goal. Get back to it first.' };
  if (targets?.phase.pending) return { advice: 'Nothing to do until your plan starts.' };
  if (targets) return { advice: targets.held ? heldText(targets.held) : 'Nothing to do: your calories move by themselves on Monday.' };
  const goal = goalNumbers(goalOn(state, today));
  const kcal = correction(own.weekly - trend.rate);
  if (dir < 0 && goal.kcal - kcal < goal.min) return { advice: 'Your calories are as low as they should go. Walk more instead.' };
  // Off the goal the other way: the scale says it all the more.
  if (dir * week.diff > CLEAR) return { advice: dir > 0 ? 'You eat over your goal and still weigh less than planned, so the goal is too low.' : 'You eat under your goal and still weigh more than planned, so the goal is too high.', fix: dir * kcal };
  return { advice: `You eat what you planned, so your body needs ${dir > 0 ? 'more' : 'less'} than the estimate.`, fix: dir * kcal };
}

/** "14 May", or "May 2027" when it is far away. */
const dateText = (day, today) => (daysBetween(today, day) < 300 ? shortDate(day) : parseDay(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));

/** When you get to your weight: at your real pace (`trend`, null until it is known) or at the goal's. '' when it can't be said. */
function arrival(own, trend, today) {
  if (own.to == null || !own.weeks) return '';
  const off = !!trend && trend.status !== 'ok';
  const weeks = off ? (own.to - own.now) / trend.rate : own.weeks;
  if (!(weeks > 0)) return '';
  if (weeks > FAR) return 'more than two years away like this';
  return `${off ? 'at this pace ' : ''}around ${dateText(shiftDay(today, Math.ceil(weeks) * 7), today)}`;
}

/**
 * { tone: 'good' | 'close' | 'off' | 'unknown', title, fact (the numbers behind it), advice (one sentence),
 *   dir (1 to eat more, -1 to eat less, only off the pace), weigh (today's weight would help), fix (see whatToChange), own (goalStatus, with your own goal), when (you get there), targets (with the plan) }.
 * null before there is a goal.
 */
export function planCheck(state, today) {
  if (!state.nutrition?.goal) return null;
  const own = goalStatus(state, today);
  const targets = own ? null : dayTargets(state, today);
  const trend = trendStatus(state, today, own && [own.weekly - 0.1, own.weekly + 0.1]);
  const changed = own && lastChange(state);
  const day = changed ? daysBetween(changed, today) + 1 : own ? own.days : daysBetween(targets.phase.since, today) + 1;
  const known = trend.rate != null && !(day > 0 && day <= SETTLE);
  const wanted = own ? signed(own.weekly) : trend.range.map(signed).join(' to ');
  const base = { own, targets, weigh: false, when: own ? arrival(own, known ? trend : null, today) : '', fact: trend.rate == null ? '' : `${fmtRate(trend.rate)} · goal ${wanted}` };

  if (!known) {
    const count = Object.keys(state.body.weights).filter((d) => d > shiftDay(today, -SETTLE) && d <= today).length;
    const more = WEIGH_INS - count;
    const advice =
      trend.rate != null
        ? changed
          ? 'You changed your calories. Give the scale two weeks.'
          : 'The first two weeks are mostly water. Eat to your goal and keep weighing in.'
        : `Weigh in ${more > 0 ? `${more} more ${more === 1 ? 'morning' : 'mornings'}` : 'a few more mornings'} and this can tell.`;
    return { ...base, tone: 'unknown', title: "Can't tell yet", advice, weigh: state.body.weights[today] == null };
  }
  const tone = rateTone(trend);
  const word = paceWord(trend);
  if (tone === 'good') {
    if (own?.lightest || targets?.lightest) return { ...base, tone, title: 'Time to hold', advice: LIGHTEST_TEXT };
    if (own?.reached) return { ...base, tone, title: 'Goal reached', advice: `You got to ${fmtKg(own.to)} kg. Now you eat to stay there.` };
    return { ...base, tone, title: TITLE[word], advice: keepGoing(state, today) };
  }
  const dir = trend.status === 'low' ? 1 : -1;
  return { ...base, tone, dir, title: (tone === 'close' ? NEARLY : TITLE)[word], ...whatToChange(state, today, dir, own, targets, trend) };
}

/**
 * The scale says you eat enough, also under your goal: it is on track, or going up more than you want. Never under the
 * least anybody should eat, however well the scale moves. `check`: planCheck's.
 */
export const eatsEnough = (state, today, check = planCheck(state, today)) =>
  (check?.tone === 'good' || check?.dir === -1) && !((foodWeek(state, today).avg ?? Infinity) < goalNumbers(goalOn(state, today)).min);

/** The plan's phases with their dates, for the bar: [{ key, name, color, since, until, days, part (0 to 1 of it gone) }]. */
export function phaseBar(state, today) {
  const list = isCustomPlan(state.plan)
    ? planPhases(state.plan).map((p) => ({ ...PHASE_INFO[p.key], key: p.key, since: p.since, until: p.until }))
    : ['build', 'cut', 'maintain'].map((key) => {
        const p = phasePreview(state, key, today);
        return { ...p.info, key, since: p.since, until: p.until };
      });
  return list.map((p) => {
    const days = Math.max(1, daysBetween(p.since, p.until) + 1);
    return { key: p.key, name: p.name, color: p.color, since: p.since, until: p.until, days, part: Math.max(0, Math.min(1, (daysBetween(p.since, today) + 1) / days)) };
  });
}

/** What comes after this phase: "Cut around 1 Mar, at about 74.2 kg". '' once the plan is over, and while the cut only waits for you to start it. */
export function comingUp(state, today) {
  const change = nextPhaseChange(state, today);
  if (!change || change.due) return '';
  const kg = projectWeight(state, today, change.day);
  const at = `${change.sure ? '' : 'around '}${shortDate(change.day)}${kg == null ? '' : `, at about ${fmtKg(kg)} kg`}`;
  return change.end ? `The plan ends ${at}` : `${PHASE_INFO[change.key].name} ${at}`;
}
