/**
 * What a page of the Tips comes to with your own numbers: forYou(state, page, today) gives [[name, text], …], empty while there
 * is nothing worth saying. Only what the page itself asks you to know, never a verdict on your day (pure logic).
 */
import { fmtDuration, shiftTime } from './clock';
import { parseDay, shiftDay } from './dates';
import { MUSCLES } from './exercises';
import { tipsPage } from './habitTips';
import { focusTimeOn, haircutStatus } from './life';
import { dayDiary, foodTargets } from './nutrition';
import { phaseFor, shortDate, weekAverage, weightRate } from './plan';
import { usualSleep } from './sleep';
import { sleepLook } from './sleepStats';
import { weekStart, weekVolume } from './training';

const FEW = 3; // days with something logged, before an average says anything
const lastDays = (today, n) => Array.from({ length: n }, (_, i) => shiftDay(today, -i));
const one = (n) => String(Math.round(n * 10) / 10);
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** On how many of the last `n` days you ticked a habit of that page. */
function doneOn(state, page, today, n) {
  const ids = state.habits.filter((h) => tipsPage(h.name) === page).map((h) => h.id);
  return lastDays(today, n).filter((day) => state.completions[day]?.some((id) => ids.includes(id))).length;
}

/** What you weigh by the scale, or by the goal you set up. Null when the app was never told. */
const kilos = (state, today) => weekAverage(state.body, today)?.kg ?? state.nutrition?.goal?.weightKg ?? null;

function skin(state, today) {
  const n = doneOn(state, 'Skincare', today, 56);
  if (!n) return [];
  return [['Eight weeks', `Done on ${n} of the last 56 days. ${n >= 40 ? 'Enough to judge a product: keep what works and drop what doesn’t.' : 'Too few to say if a product works for you.'}`]];
}

function creatine(state, today) {
  const n = doneOn(state, 'Creatine', today, 28);
  if (!n) return [];
  return [['Four weeks', `Taken on ${n} of the last 28 days. ${n >= 22 ? 'Your muscles should be full by now.' : 'It needs three to four weeks without many gaps.'}`]];
}

function protein(state, today) {
  const kg = kilos(state, today);
  if (!kg) return [];
  const goal = foodTargets(state, today).protein;
  const eaten = lastDays(today, 8).slice(1).map((day) => dayDiary(state, day)).filter((d) => d.count).map((d) => d.totals.protein);
  const week = eaten.length >= FEW ? ` This last week you averaged ${Math.round(average(eaten))} g.` : '';
  const aim = Number.isFinite(goal) ? `Your goal is ${goal} g, ${one(goal / kg)} for each kilo.` : `1.6 g for each kilo is ${Math.round((1.6 * kg) / 5) * 5} g a day.`;
  return [['Your number', `${aim}${week}`]];
}

/** Which way your weight is meant to go: 'lose', 'gain' or 'maintain'; null without a goal. */
function direction(state, today) {
  const goal = state.nutrition?.goal;
  if (!goal) return null;
  if (goal.mode === 'custom') return goal.reached ? 'maintain' : goal.aim;
  return { cut: 'lose', build: 'gain' }[phaseFor(state.plan, today).key] ?? 'maintain';
}

function weight(state, today) {
  const kg = kilos(state, today);
  const way = direction(state, today);
  if (!kg || !way) return [];
  const pace = { lose: [0.005, 0.0075], gain: [0.0025, 0.004] }[way]?.map((x) => one(x * kg));
  const rate = weightRate(state.body, shiftDay(today, -21), today);
  const moved = rate == null ? '' : Math.abs(rate) < 0.05 ? 'Three weeks steady.' : `In the last three weeks: ${one(Math.abs(rate))} kg a week ${rate < 0 ? 'down' : 'up'}.`;
  const good = pace ? `A good pace for you is ${pace[0]} to ${pace[1]} kg a week ${way === 'lose' ? 'down' : 'up'}.` : 'You are holding: a kilo up or down is nothing.';
  return [['Your pace', [good, moved].filter(Boolean).join(' ')]];
}

function gym(state, today) {
  const { sets, sessions } = weekVolume(state.training, shiftDay(weekStart(today), -7));
  if (!sessions) return [];
  const low = Object.entries(MUSCLES)
    .filter(([key, { target }]) => sets[key] < target)
    .sort(([a], [b]) => sets[a] / MUSCLES[a].target - sets[b] / MUSCLES[b].target)
    .slice(0, 3)
    .map(([key, { label, target }]) => `${label} ${sets[key]} of ${target}`);
  return [['Last week’s sets', low.length ? `Short on: ${low.join(', ')}.` : 'Every muscle got what it needs.']];
}

function cardio(state, today) {
  const minutes = lastDays(today, 7)
    .flatMap((day) => state.nutrition?.exercise?.[day] || [])
    .filter((e) => !e.gone && !e.strength)
    .reduce((n, e) => n + (e.minutes || 0), 0);
  return minutes ? [['Your last 7 days', `${minutes} minutes.${minutes >= 150 ? ' That is the week done.' : ` ${150 - minutes} more and it is what your heart needs in a week.`}`]] : [];
}

function sleep(state, today) {
  const look = sleepLook(state, today);
  if (look.logged < FEW + 1) return [];
  return [['Your last two weeks', `${fmtDuration(look.avg)} a night. Your hours move by about ${look.drift} minutes${look.drift <= 30 ? ', and that is steady.' : ': under 30 is steady.'}`]];
}

function hours(state, today) {
  return usualSleep(state, parseDay(today)) ?? state.reminders?.schedule ?? null;
}

function caffeine(state, today) {
  const bed = hours(state, today)?.bed;
  return bed ? [['With your hours', `You go to bed at about ${bed}: the last normal coffee at ${shiftTime(bed, -4 * 60)}, a strong one before ${shiftTime(bed, -12 * 60)}.`]] : [];
}

function sunlight(state, today) {
  const wake = hours(state, today)?.wake;
  return wake ? [['With your hours', `You get up at about ${wake}, so outside before ${shiftTime(wake, 60)}.`]] : [];
}

function haircut(state, today) {
  const hair = haircutStatus(state, today);
  if (!hair) return [];
  const ago = hair.since === 0 ? 'was today' : hair.since === 1 ? 'was yesterday' : `was ${hair.since} days ago`;
  return [['Your last one', `It ${ago}. ${hair.due ? 'Time to book the next.' : `The next is around ${shortDate(hair.dueOn)}.`}`]];
}

/** From November to February the sun over Europe is too low for the skin to make any. */
function vitamins(state, today) {
  const month = parseDay(today).getMonth();
  return month >= 10 || month <= 1 ? [['Right now', 'These are the months it counts: until March the sun is too low for your skin to make vitamin D.']] : [];
}

function focus(state, today) {
  const minutes = lastDays(today, 7).reduce((n, day) => n + focusTimeOn(state, day), 0);
  return minutes ? [['Your last 7 days', `${fmtDuration(minutes)} of focus blocks.`]] : [];
}

const FIRST = ['Skincare', 'Sleep', 'Gym', 'Sunscreen', 'Floss', 'Protein', 'Posture check', 'Hair care'];
/** The ones that change your looks the most: which you have, and the next. */
function start(state) {
  const have = new Set(state.habits.map((h) => tipsPage(h.name)));
  const next = FIRST.find((page) => !have.has(page));
  const mine = FIRST.filter((page) => have.has(page));
  if (!mine.length) return [];
  return [['Your next one', next ? `You already have ${mine.length} of the ${FIRST.length} habits that show the most. ${next} is the one to add.` : 'You have all the habits that show the most. Now it is time.']];
}

const PAGES = {
  'Where to start': start,
  Skincare: skin,
  Creatine: creatine,
  Protein: protein,
  Macros: protein,
  'Weigh in': weight,
  Gym: gym,
  Cardio: cardio,
  Sleep: sleep,
  'Sleep schedule': sleep,
  'No late caffeine': caffeine,
  'Morning sunlight': sunlight,
  Haircut: haircut,
  'Hair care': haircut,
  Vitamins: vitamins,
  'Deep work': focus,
  Study: focus,
};
export const PAGES_FOR_YOU = Object.keys(PAGES);

export const forYou = (state, page, today) => PAGES[page]?.(state, today) ?? [];
