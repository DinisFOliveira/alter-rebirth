/**
 * A card for every month that is over, worked out from your history: nothing about them is saved but which one you
 * last opened (prefs.cardSeen). How rare it is comes from how many of the month's days were perfect.
 */
import { stageIndexFor } from './alter';
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { focusTimeOn } from './life';
import { perObject } from './memo';
import { hasCore, isPerfectDay } from './program';
import { levelInfo, progression } from './progression';
import { isReviewed } from './review';
import { prsOn } from './training';
import { isVacation } from './wellbeing';

export const TIERS = [
  { key: 'legendary', from: 0.9, name: 'Legendary', color: '#FFC845' },
  { key: 'epic', from: 0.7, name: 'Epic', color: '#B57CFF' },
  { key: 'rare', from: 0.4, name: 'Rare', color: '#5CA8FF' },
  { key: 'common', from: 0, name: 'Common', color: '#A3A9BC' },
];

/** The banner on Today stays this many days into the new month. */
const NEW_FOR = 10;

const monthKey = (day) => day.slice(0, 7);
const lastDay = (month) => dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0));
export const monthName = (month, year = false) => parseDay(`${month}-01`).toLocaleDateString('en-GB', year ? { month: 'long', year: 'numeric' } : { month: 'long' });

function makeCard(state, month, start, today) {
  const end = lastDay(month);
  const from = start > `${month}-01` ? start : `${month}-01`;
  const n = { perfect: 0, counted: 0, workouts: 0, records: 0, focus: 0, reviews: 0, food: 0, ticks: 0 };
  for (let i = 0; i <= daysBetween(from, end); i += 1) {
    const d = dayKey(addDays(parseDay(from), i));
    if (!isVacation(state, d) && hasCore(state, d)) {
      n.counted += 1;
      if (isPerfectDay(state, d)) n.perfect += 1;
    }
    n.ticks += (state.completions[d] || []).length;
    if (state.training?.sessions?.[d]?.finished) {
      n.workouts += 1;
      n.records += prsOn(state.training, d).length;
    }
    n.focus += focusTimeOn(state, d);
    if (isReviewed(state.journal[d])) n.reviews += 1;
    if (state.nutrition?.diary?.[d]?.length) n.food += 1;
  }
  if (!n.ticks && !n.workouts && !n.reviews && !n.food && !n.focus) return null;
  const then = levelInfo(progression(state, today).xpOn[end]);
  const share = n.counted ? n.perfect / n.counted : 0;
  return { month, ...n, level: then.level, rank: then.rank, stage: stageIndexFor(then.level), tier: TIERS.find((t) => share >= t.from) };
}

const known = perObject(() => new Map());

/** Every card you have, oldest first. */
export function monthCards(state, today) {
  const memo = known(state);
  const now = monthKey(today);
  if (memo.has(now)) return memo.get(now);
  const start = state.program?.startDay || today;
  const cards = [];
  for (let d = parseDay(`${monthKey(start)}-01`); monthKey(dayKey(d)) < now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const card = makeCard(state, monthKey(dayKey(d)), start, today);
    if (card) cards.push({ ...card, no: cards.length + 1 });
  }
  memo.set(now, cards);
  return cards;
}

/** Last month's card, while it is new and you haven't opened it. */
export function newCard(state, today) {
  if (Number(today.slice(8)) > NEW_FOR) return null;
  const card = monthCards(state, today).at(-1);
  const before = monthKey(dayKey(addDays(parseDay(`${monthKey(today)}-01`), -1)));
  return card && card.month === before && state.prefs?.cardSeen !== card.month ? card : null;
}

/** What the card says you did, best first, at most four lines. */
export function cardLines(card) {
  const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const hours = Math.round(card.focus / 60);
  return [
    card.counted ? `${card.perfect} of ${card.counted} days perfect` : null,
    card.workouts ? s(card.workouts, 'workout') + (card.records ? ` · ${s(card.records, 'record')}` : '') : null,
    card.focus >= 30 ? (hours ? `${s(hours, 'hour')} of focus` : `${card.focus} min of focus`) : null,
    card.reviews ? `${s(card.reviews, 'day')} reviewed` : null,
    card.food ? `${s(card.food, 'day')} of food logged` : null,
    s(card.ticks, 'habit') + ' ticked',
  ]
    .filter(Boolean)
    .slice(0, 4);
}
