/**
 * Money (pure logic). No XP here: it's about seeing where the money goes.
 *
 * state.money = {
 *   log: [{ id, day, amount, cat }],             what you spent
 *   budget: number | null, income: number | null  per month, in €
 *   subs: [{ id, name, amount, dayOfMonth, since }]  charged every month from `since`
 *   goals: [{ id, name, target, saved, by }]       `by` is an optional day
 *   wishes: [{ id, name, price, added, done, doneDay }]  done: null | 'bought' | 'skipped'
 * }
 * Subscriptions aren't logged: their charges are worked out and added to every total.
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { moneySaved } from './life';
import { weekStart } from './training';

export const EMPTY_MONEY = { log: [], budget: null, income: null, subs: [], goals: [], wishes: [] };

export const CATEGORIES = [
  { key: 'food', emoji: '🍔', label: 'Food' },
  { key: 'out', emoji: '🍻', label: 'Going out' },
  { key: 'clothes', emoji: '👕', label: 'Clothes' },
  { key: 'gym', emoji: '🏋️', label: 'Gym & supps' },
  { key: 'transport', emoji: '🚌', label: 'Transport' },
  { key: 'fun', emoji: '🎮', label: 'Fun' },
  { key: 'other', emoji: '📦', label: 'Other' },
];
export const SUBS_CAT = { key: 'subs', emoji: '🔁', label: 'Subscriptions' };
export const catInfo = (key) => CATEGORIES.find((c) => c.key === key) || (key === 'subs' ? SUBS_CAT : CATEGORIES[CATEGORIES.length - 1]);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (day) => MONTHS[Number(day.slice(5, 7)) - 1];

/** "€12", "€12.50". */
export const eur = (n) => {
  const v = Math.round((n || 0) * 100) / 100;
  return `€${Math.abs(v % 1) > 0 ? v.toFixed(2) : v.toFixed(0)}`;
};

/** The wish-list rule: wait this many days before buying. */
export const WISH_WAIT = 30;

const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m is 1-12

/** The day a subscription charges in a month ('YYYY-MM'): its day, or the month's last day. */
export function chargeDay(sub, month) {
  const [y, m] = month.split('-').map(Number);
  const d = Math.min(sub.dayOfMonth, daysInMonth(y, m));
  return `${month}-${String(d).padStart(2, '0')}`;
}

/** Subscription charges between two days (inclusive), as spends. */
export function subCharges(state, from, to) {
  const out = [];
  const subs = state.money?.subs || [];
  if (!subs.length || from > to) return out;
  let month = from.slice(0, 7);
  while (month <= to.slice(0, 7)) {
    for (const s of subs) {
      const day = chargeDay(s, month);
      if (day >= from && day <= to && day >= (s.since || '0000')) {
        out.push({ id: `sub-${s.id}-${month}`, day, amount: s.amount, cat: 'subs', name: s.name });
      }
    }
    const [y, m] = month.split('-').map(Number);
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  return out;
}

/** Everything spent between two days (inclusive): logged spends plus subscription charges. */
export function spendsBetween(state, from, to) {
  const logged = (state.money?.log || []).filter((e) => e.day >= from && e.day <= to);
  return [...logged, ...subCharges(state, from, to)];
}

const sum = (list) => list.reduce((n, e) => n + e.amount, 0);

/** Totals per category, biggest first. */
export function byCategory(list) {
  const totals = {};
  for (const e of list) totals[e.cat] = (totals[e.cat] || 0) + e.amount;
  return Object.entries(totals)
    .map(([cat, total]) => ({ cat, total }))
    .sort((a, b) => b.total - a.total);
}

const lastDayOf = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(daysInMonth(y, m)).padStart(2, '0')}`;
};

/** This month so far: spent, the budget left, what's left per day, what's still to be charged. */
export function monthSummary(state, today) {
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const last = lastDayOf(month);
  const spends = spendsBetween(state, first, today);
  const spent = sum(spends);
  const upcoming = subCharges(state, addDayKey(today, 1), last);
  const comingSubs = sum(upcoming);
  const budget = state.money?.budget || null;
  const daysLeft = daysBetween(today, last) + 1; // today counts
  // What's left to spend freely: the budget minus spent and the subscriptions still to come.
  const left = budget != null ? budget - spent - comingSubs : null;
  const income = state.money?.income || null;
  const saved = income != null ? income - spent - comingSubs : null;
  return {
    month,
    name: monthName(today),
    spent,
    subsSoFar: sum(spends.filter((e) => e.cat === 'subs')),
    comingSubs,
    budget,
    left,
    daysLeft,
    perDay: left != null ? left / daysLeft : null,
    // The share of the month already gone vs the share of the budget already spent.
    pace: budget ? spent / budget - (daysBetween(first, today) + 1) / (daysBetween(first, last) + 1) : null,
    income,
    saved,
    rate: income ? saved / income : null,
    cats: byCategory(spends),
    today: sum(spends.filter((e) => e.day === today)),
  };
}

const addDayKey = (day, n) => dayKey(addDays(parseDay(day), n));

/** Last month in one look, shown during the first week of a new month. */
export function lastMonthReview(state, today) {
  if (Number(today.slice(8, 10)) > 7) return null;
  const first = addDayKey(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const spends = spendsBetween(state, `${first}-01`, lastDayOf(first));
  if (!spends.length) return null;
  const spent = sum(spends);
  const prevMonth = addDayKey(`${first}-01`, -1).slice(0, 7);
  const before = sum(spendsBetween(state, `${prevMonth}-01`, lastDayOf(prevMonth)));
  const budget = state.money?.budget || null;
  const income = state.money?.income || null;
  return {
    name: monthName(`${first}-01`),
    spent,
    budget,
    underBudget: budget != null ? budget - spent : null,
    before: before || null,
    top: byCategory(spends)[0] || null,
    rate: income ? (income - spent) / income : null,
  };
}

/** Totals for the last `n` weeks (Monday to Sunday), oldest first. */
export function weeklyTotals(state, today, n = 8) {
  const monday = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const from = addDayKey(monday, -7 * (n - 1 - i));
    const to = i === n - 1 ? today : addDayKey(from, 6);
    return { from, total: sum(spendsBetween(state, from, to)) };
  });
}

/** Monthly and yearly cost of all subscriptions. */
export function subsTotals(state) {
  const monthly = sum(state.money?.subs || []);
  return { monthly, yearly: monthly * 12 };
}

/** Subscriptions charging tomorrow (for the reminder the evening before). */
export function chargesOn(state, day) {
  return subCharges(state, day, day);
}

/** A goal's progress, and what to put aside each week to reach it by its date. */
export function goalStatus(goal, today) {
  const left = Math.max(0, goal.target - goal.saved);
  const done = left === 0;
  if (!goal.by || done) return { left, done, perWeek: null, weeks: null, late: false };
  const days = daysBetween(today, goal.by);
  if (days <= 0) return { left, done, perWeek: null, weeks: 0, late: true };
  const weeks = Math.max(1, Math.ceil(days / 7));
  return { left, done, perWeek: left / weeks, weeks, late: false };
}

/** The 30-day rule: when a wish can be bought, and how long is left. */
export function wishStatus(wish, today) {
  const readyOn = addDayKey(wish.added, WISH_WAIT);
  const wait = Math.max(0, daysBetween(today, readyOn));
  return { readyOn, wait, ready: wait === 0 };
}

/** Money kept without trying: quit trackers with a daily cost, and wishes you let go. */
export function autoSaved(state, nowMs) {
  const quits = (state.quits || [])
    .map((q) => ({ name: q.name, saved: moneySaved(q, nowMs) }))
    .filter((q) => q.saved != null);
  const skipped = (state.money?.wishes || []).filter((w) => w.done === 'skipped');
  const wishes = sum(skipped.map((w) => ({ amount: w.price })));
  return { quits, wishes, skippedCount: skipped.length, total: sum(quits.map((q) => ({ amount: q.saved }))) + wishes };
}

export const MONEY_TIPS = [
  '50/30/20: half of what comes in for needs, 30% for wants, 20% saved. A starting point, not a law.',
  'Pay yourself first: move the savings the day money comes in, then spend what is left.',
  'An emergency fund of 3 months of costs turns a disaster into an inconvenience.',
  'Small daily spends add up: €3 a day is over €1,000 a year.',
  'Cancel one subscription you forgot you had. Check the list once a month.',
  'Want something? Put it on the wish list and wait 30 days. Most wants fade.',
  'Interest works both ways: on savings it grows your money, on debt it eats it.',
  'Compound interest: €50 a month at 7% a year is about €26,000 after 20 years.',
  'Never borrow for things that lose value (clothes, gadgets, nights out).',
  'Cook in bulk: meal prep is cheaper than eating out and easier to log.',
  'A budget is a plan, not a punishment. Give every euro a job before the month starts.',
  'Look at your spending by category: the biggest one is where saving is easiest.',
  'Buy quality for things you use every day (shoes, bed, backpack). Cheap twice costs more.',
  'Automate it: a standing transfer to savings on payday beats willpower.',
  'Before buying, count the price in hours of work. Still worth it?',
  'Index funds: cheap, spread across many companies, and you leave them alone for years.',
];

/** This week's tip: the same all week, a new one every Monday. */
export function moneyTip(today) {
  const weeks = Math.floor(daysBetween('2026-01-05', weekStart(today)) / 7);
  const n = MONEY_TIPS.length;
  return MONEY_TIPS[((weeks % n) + n) % n];
}
