/**
 * Money (pure logic). No XP here: it's about seeing where the money goes.
 *
 * state.money = {
 *   log: [{ id, day, amount, cat, note, src, est, at }],  what you spent; note: where; src: 'pay' came from Apple Pay, 'watch' from the
 *                                                Apple Watch, 'mbway' from MB WAY; at: the moment, for those; acc, took: see payFrom.js;
 *                                                est: its share of a total for days you forgot
 *   noSpend: { day: true },                      days you said you spent nothing
 *   budget: number | null, income: number | null  per month, in €
 *   subs: [{ id, name, amount, since, until, …when }]  fixed costs, charged from `since` on; until: cancelled; when: see costDays.js
 *   goals: [{ id, name, target, saved, by }]       `by` is an optional day
 *   wishes: [{ id, name, price, added, done, doneDay }]  done: null | 'bought' | 'skipped'
 *   movedKept: number                             money kept that already went to a goal or paid for something
 *   treats: [{ id, day, name, amount }]           what the money a quit kept paid for (none of it in the log)
 *   accounts, worth, stepSeen                     your wallet: see wallet.js
 *   got, ways                                     what you received, and the apps that move money: see transferNotes.js
 *   cards                                         the account behind each card: see payFrom.js
 *   care: true                                    old haircuts and pharmacies already left Other, see withCare
 * }
 * Subscriptions aren't logged: their charges are worked out and added to every total.
 */
import { daysBetween, shiftDay } from './dates';
import { chargeDays, everyOf, nextCharge, yearlyCost } from './costDays';
import { moneySaved } from './life';
import { perObject } from './memo';

export const EMPTY_MONEY = { log: [], noSpend: {}, budget: null, income: null, subs: [], goals: [], wishes: [], movedKept: 0, accounts: [], worth: {}, stepSeen: 0, got: [], ways: [], cards: {}, care: true };

/** Eight: two full rows of four in SpendSheet. */
export const CATEGORIES = [
  { key: 'food', emoji: '🍔', label: 'Food' },
  { key: 'out', emoji: '🍻', label: 'Going out' },
  { key: 'clothes', emoji: '👕', label: 'Clothes' },
  { key: 'gym', emoji: '🏋️', label: 'Supplements' },
  { key: 'transport', emoji: '🚗', label: 'Transport' },
  { key: 'fun', emoji: '🎮', label: 'Fun' },
  { key: 'care', emoji: '💈', label: 'Self-care' },
  { key: 'other', emoji: '📦', label: 'Other' },
];
export const SUBS_CAT = { key: 'subs', emoji: '🔁', label: 'Subscriptions' };
export const catInfo = (key) => CATEGORIES.find((c) => c.key === key) || (key === 'subs' ? SUBS_CAT : CATEGORIES[CATEGORIES.length - 1]);

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (day) => MONTHS[Number(day.slice(5, 7)) - 1];

/** "€12", "€12.50", "€1,250", "-€3". */
export const eur = (n) => {
  const v = Math.round(Math.abs(n || 0) * 100) / 100;
  const [whole, cents] = v.toFixed(2).split('.');
  return `${n < 0 && v > 0 ? '-' : ''}€${whole.replace(/\B(?=(\d{3})+$)/g, ',')}${cents === '00' ? '' : `.${cents}`}`;
};

/**
 * Reads euros the way people type them: "12,5", "1.250", "1,250.50", "€1 250,50". '' is cleared (null);
 * anything invalid is undefined. The last separator starts the cents only with one or two digits after it.
 */
export function parseEuros(text, min = 0, max = 100000000) {
  const t = String(text ?? '').replace(/[\s€]/g, '');
  if (!t) return null;
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(t)) return undefined;
  const at = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  const cents = at >= 0 && t.length - at - 1 <= 2 ? t.slice(at + 1) : '';
  const whole = (at >= 0 && t.length - at - 1 <= 2 ? t.slice(0, at) : t).replace(/[-.,]/g, '');
  const n = Number(`${t[0] === '-' ? '-' : ''}${whole || 0}.${cents || 0}`);
  return n >= min && n <= max ? n : undefined;
}

/** The wish-list rule: wait this many days before buying. */
export const WISH_WAIT = 30;

const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m is 1-12

/** Subscription charges between two days (inclusive), as spends. */
export function subCharges(state, from, to) {
  return (state.money?.subs || [])
    .flatMap((s) =>
      chargeDays(s, s.since > from ? s.since : from, to)
        .filter((day) => !s.until || day < s.until)
        .map((day) => ({ id: `sub-${s.id}-${day}`, day, amount: s.amount, cat: 'subs', name: s.name, weeks: s.weeks })),
    )
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

/** Everything spent between two days (inclusive): logged spends plus subscription charges. */
export function spendsBetween(state, from, to) {
  const logged = (state.money?.log || []).filter((e) => e.day >= from && e.day <= to);
  return [...logged, ...subCharges(state, from, to)];
}

const sum = (list) => list.reduce((n, e) => n + e.amount, 0);

/** What paid you back for something, by month: a dinner you paid for four was only a quarter yours. */
const backByMonth = perObject((got) => {
  const out = {};
  for (const e of got) if (e.back) (out[e.day.slice(0, 7)] ??= []).push(e);
  return out;
});
/** What you got back in a month, up to a day of it. It counts from the day it came. */
const backBy = (state, day) => (state.money?.got?.length ? sum((backByMonth(state.money.got)[day.slice(0, 7)] || []).filter((e) => e.day <= day)) : 0);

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

/** What a month's subscriptions charge, all of it: those are known even before you started logging. */
const subsByMonth = perObject(() => new Map());
/** What the fixed costs take in a month. Kept with them: the days in a row within budget ask for it at every day. */
function monthSubs(state, month) {
  const { subs } = state.money || {};
  if (!subs) return 0;
  const known = subsByMonth(subs);
  if (!known.has(month)) known.set(month, sum(subCharges(state, `${month}-01`, lastDayOf(month))));
  return known.get(month);
}

/** What the ones you have now charge in a whole month, those added halfway through it too. */
const fullMonthSubs = (state, month) => activeSubs(state).reduce((n, s) => n + s.amount * chargeDays(s, `${month}-01`, lastDayOf(month)).length, 0);

/** The first day with anything logged, or null. */
const firstDay = perObject((money) => {
  const days = [...(money.log || []).map((e) => e.day), ...Object.keys(money.noSpend || {})];
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : null;
});
const firstMoneyDay = (state) => (state.money ? firstDay(state.money) : null);

/** The day a month's log starts: the 1st, or the day you started logging if that was during it (`day` until then). */
export function monthStart(state, month, day = null) {
  const first = firstMoneyDay(state) || day;
  return first && first.slice(0, 7) === month ? first : `${month}-01`;
}

/**
 * The budget of a month. The one you started logging in only gets its share from that day on, because nobody
 * knows what you had spent by then: 9 days of a €300 budget aren't €300. Its subscriptions count in full.
 */
export function monthBudget(state, month, day = null) {
  const budget = state.money?.budget;
  if (!budget) return null;
  const from = monthStart(state, month, day);
  if (from.endsWith('-01')) return budget;
  const last = lastDayOf(month);
  const free = Math.max(0, budget - fullMonthSubs(state, month));
  const share = (daysBetween(from, last) + 1) / Number(last.slice(8));
  return Math.round(free * share + monthSubs(state, month));
}

const PACE_DAYS = 7;

/**
 * What you'll have kept of your income when the month ends: { amount, rate, by }. by 'pace': going on as you
 * have, once there's a week to go by (days that look forgotten don't count as free ones); 'budget': before
 * that, if you stay within it. null when it can't be known.
 */
function monthKeep(state, today, { income, budget, freeSpent, subs }) {
  if (!income) return null;
  const month = today.slice(0, 7);
  const days = Number(lastDayOf(month).slice(8));
  const logged = daysBetween(monthStart(state, month, today), today) + 1 - forgottenIn(state, month, addDayKey(today, -1));
  const keep = (amount, by) => ({ amount, rate: amount / income, by });
  if (logged >= PACE_DAYS) return keep(income - subs - (freeSpent / logged) * days, 'pace');
  return budget ? keep(income - budget, 'budget') : null;
}

/** This month so far: spent, the budget left, what's left per day, what's still to be charged. */
export function monthSummary(state, today) {
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const last = lastDayOf(month);
  const spends = spendsBetween(state, first, today);
  const spent = sum(spends);
  const upcoming = subCharges(state, addDayKey(today, 1), last);
  const comingSubs = sum(upcoming);
  const back = backBy(state, today);
  const budget = monthBudget(state, month, today);
  const subsSoFar = sum(spends.filter((e) => e.cat === 'subs'));
  const daysLeft = daysBetween(today, last) + 1; // today counts
  // What's left to spend freely: the budget minus spent and the subscriptions still to come.
  const left = budget != null ? budget - spent + back - comingSubs : null;
  const income = state.money?.income || null;
  const from = monthStart(state, month, today);
  const freeSpent = Math.max(0, spent - subsSoFar - back);
  const freeBudget = budget - subsSoFar - comingSubs;
  return {
    month,
    name: monthName(today),
    spent,
    back,
    subsSoFar,
    comingSubs,
    budget,
    // Set when the budget only counts from the day you started logging.
    budgetFrom: budget != null && !from.endsWith('-01') ? from : null,
    left,
    daysLeft,
    perDay: left != null ? left / daysLeft : null,
    // The share of the free budget already spent vs the share of the month already gone. Fixed costs stay
    // out of it: rent on the 1st isn't going fast.
    pace: freeBudget > 0 ? freeSpent / freeBudget - (daysBetween(from, today) + 1) / (daysBetween(from, last) + 1) : null,
    income,
    keep: monthKeep(state, today, { income, budget: state.money?.budget, freeSpent, subs: Math.max(subsSoFar + comingSubs, fullMonthSubs(state, month)) }),
    cats: byCategory(spends),
    today: sum(spends.filter((e) => e.day === today)),
  };
}

const addDayKey = shiftDay;

/** The spends of each month, so looking at one day doesn't go through years of them. */
const byMonth = perObject((log) => {
  const out = {};
  for (const e of log) (out[e.day.slice(0, 7)] ??= []).push(e);
  return out;
});
const monthLog = (state, day) => (state.money?.log && byMonth(state.money.log)[day.slice(0, 7)]) || [];

// ---------- Day by day ----------

/**
 * What a day has to spend: the month's budget, minus its subscriptions and what was spent before that
 * day, shared by the days left (that one included). null without a budget.
 */
export function dayAllowance(state, day) {
  const month = day.slice(0, 7);
  const budget = monthBudget(state, month, day);
  // 0 is a budget too: the fixed costs take all of it.
  if (budget == null) return null;
  const from = monthStart(state, month, day);
  const last = lastDayOf(month);
  const before = sum(monthLog(state, day).filter((e) => e.day < day));
  return (budget - monthSubs(state, month) - before + backBy(state, day)) / (daysBetween(day > from ? day : from, last) + 1);
}

const spentOn = (state, day) => sum(monthLog(state, day).filter((e) => e.day === day));

const SILENT_DAYS = 3;

/** How many days of a month, up to `last`, were in a stretch long enough to look forgotten. */
function forgottenIn(state, month, last = lastDayOf(month)) {
  let all = 0;
  let run = 0;
  for (let d = monthStart(state, month); d <= last; d = addDayKey(d, 1)) {
    run = dayKind(state, d) === 'empty' ? run + 1 : 0;
    if (run === SILENT_DAYS) all += SILENT_DAYS;
    else if (run > SILENT_DAYS) all += 1;
  }
  return all;
}

/**
 * The days of this month right before `day` with nothing logged and nothing said, oldest first, when there are
 * enough of them in a row to look forgotten instead of free.
 */
export function silentDays(state, day) {
  if (!state.money?.budget) return [];
  const from = monthStart(state, day.slice(0, 7), day);
  const days = [];
  for (let d = addDayKey(day, -1); d >= from && dayKind(state, d) === 'empty'; d = addDayKey(d, -1)) days.unshift(d);
  return days.length >= SILENT_DAYS ? days : [];
}

/**
 * Today: what you can still spend, what you had this morning, and what tomorrow gets if you stop now. Days you
 * forgot to log (`silent`) count as if each had spent its share: three weeks of silence aren't €300 saved.
 * `gone`: the month had nothing left this morning, so what it is `over` by is the month's, whatever today spends.
 */
export function daySummary(state, day) {
  const silent = silentDays(state, day);
  const spent = spentOn(state, day);
  const after = daysBetween(day, lastDayOf(day.slice(0, 7))); // days left once today is over
  // Quiet days count as spent, but what you were paid back during them is still there.
  const since = silent[0] || day;
  const share = dayAllowance(state, since);
  const allowance = share == null ? null : share + (backBy(state, day) - backBy(state, since)) / (after + 1);
  const cents = (n) => Math.round(n * 100) / 100; // or "€0 over"
  const gone = allowance != null && cents(allowance) <= 0;
  const left = allowance == null ? null : cents(allowance - spent);
  return {
    allowance,
    spent,
    silent,
    gone,
    over: gone ? cents(spent - allowance * (after + 1)) : Math.max(0, -left),
    after,
    left,
    noSpend: !spent && !!state.money?.noSpend?.[day],
    // The first of the month starts a new budget.
    tomorrow: allowance == null || !after ? null : silent.length ? (allowance * (after + 1) - spent) / after : dayAllowance(state, addDayKey(day, 1)),
  };
}

/** What a day still has, in words: "€7.90 left today", "€2 over today", or how far over the month is once it has nothing left. */
export const leftText = ({ left, gone, over }) => (gone && over ? `${eur(over)} over this month` : left >= 0 ? `${eur(left)} left today` : `${eur(over)} over today`);

/**
 * How a day went: 'zero' (you said you spent nothing), 'under' (within what it had, or with the month
 * still on pace after it, so what you saved before pays for the big shop), 'over', 'logged' (no budget
 * to compare with) or 'empty' (nothing logged, so nobody knows).
 */
export function dayKind(state, day) {
  const spent = spentOn(state, day);
  if (!spent) return state.money?.noSpend?.[day] ? 'zero' : 'empty';
  const allowance = dayAllowance(state, day);
  if (allowance == null) return 'logged';
  if (spent <= Math.max(0, allowance) + 0.005) return 'under';
  const month = day.slice(0, 7);
  const from = monthStart(state, month);
  const last = lastDayOf(month);
  const free = monthBudget(state, month) - monthSubs(state, month);
  const soFar = sum(monthLog(state, day).filter((e) => e.day <= day)) - backBy(state, day);
  return soFar <= (free * (daysBetween(from, day) + 1)) / (daysBetween(from, last) + 1) ? 'under' : 'over';
}

/** Days in a row within budget, and the best run. A day with nothing logged pauses it, one over ends it. */
export function controlRun(state, today) {
  const first = firstMoneyDay(state);
  let run = 0;
  let best = 0;
  if (!first || !state.money?.budget) return { run, best };
  for (let d = first; d <= today; d = addDayKey(d, 1)) {
    const k = dayKind(state, d);
    if (k === 'under' || k === 'zero') run += 1;
    else if (k === 'over') run = 0;
    best = Math.max(best, run);
  }
  return { run, best };
}

/** Every day of today's month: { day, kind }, with 'future' for the ones to come. */
export function monthDays(state, today) {
  const month = today.slice(0, 7);
  const n = Number(lastDayOf(month).slice(8));
  return Array.from({ length: n }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { day, kind: day > today ? 'future' : dayKind(state, day) };
  });
}

/** What you logged on a day, the last one first. Subscriptions charge themselves, so they aren't here. */
export const loggedOn = (state, day) => monthLog(state, day).filter((e) => e.day === day).reverse();

/** The names you gave your spends in the last 45 days, the usual ones first: { note, cat }. No price: a coffee isn't always the same. */
export function usualNames(state, today, max = 4) {
  const from = addDayKey(today, -45);
  const seen = new Map();
  for (const e of state.money?.log || []) {
    if (e.day < from || !e.note || e.wish || e.est) continue;
    const key = plain(e.note).trim();
    // The last one says how it is written and what it is.
    seen.set(key, { note: e.note, cat: e.cat, n: (seen.get(key)?.n || 0) + 1, last: e.day });
  }
  return [...seen.values()]
    .sort((a, b) => b.n - a.n || (a.last < b.last ? 1 : -1))
    .slice(0, max)
    .map(({ note, cat }) => ({ note, cat }));
}

/** The gym's own fee, whose old category is Supplements now. Not "Gym gloves". */
const GYM_FEE = /^gym( (fee|month|membership|pass))?$|\b(ginasio|solinca|holmes place|crossfit)\b|fitness/;
/** Looking after yourself: haircut, pharmacy, dentist, creams, the gym itself. */
const CARE = /haircut|barber|barbearia|barbeir|hair (?:salon|studio)|cabeleireir|hairdresser|farmacia|pharmacy|dentist|\b(corte de cabelo|wells|sephora|notino|druni|primor|skincare|gym|ginasio|solinca|holmes place|crossfit)\b|fitness/;

// Places a payment names, and what they sell. Checked in order, on the name without accents.
const PLACES = [
  ['transport', /\b(uber(?! ?eats)|bolt(?! ?food)|cp|comboios|metro|carris|stcp|andante|navegante|galp|bp|repsol|prio|cepsa|via verde|flixbus|rede expressos|ryanair|tap|parking|parque)\b/],
  ['gym', /\b(prozis|myprotein|bulk|creatine|creatina|whey|protein|proteina)\b|suplement|supplement/],
  ['care', CARE],
  ['out', /\b(bar|pub|disco|discoteca|club|clube|lounge|cocktail|cervejaria)\b/],
  ['food', /continente|pingo doce|lidl|aldi|mercadona|auchan|intermarche|minipreco|supermercado|mercado|padaria|pastelaria|cafe|restaurante|pizz|burger|mcdonald|kfc|kebab|sushi|taberna|tasca|starbucks|uber ?eats|bolt ?food|glovo|telepizza|h3|vitaminas/],
  ['clothes', /\b(zara|pull ?& ?bear|pull and bear|bershka|primark|h ?& ?m|stradivarius|nike|adidas|jd|decathlon|foot ?locker|vinted|shein|springfield|sport zone)\b/],
  ['fun', /\b(steam|playstation|psn|xbox|nintendo|netflix|spotify|cinema|cinemas|nos|fnac|worten|ticketline|bowling|twitch)\b/],
];
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The category for a place: the one you gave it last time, or a guess from its name. */
export function guessCat(state, note) {
  const name = plain(note).trim();
  if (!name) return 'other';
  const log = state.money?.log || [];
  for (let i = log.length - 1; i >= 0; i -= 1) if (log[i].note && plain(log[i].note).trim() === name) return log[i].cat;
  return PLACES.find(([, re]) => re.test(name))?.[0] || 'other';
}

/**
 * One time, when Self-care arrived: the haircuts and pharmacies that had only Other to go to, and the gym fees that were
 * under "Gym & supps". Totals don't change, and guessCat, which copies the last one, gets the next one right.
 */
export const withCare = (money) => ({
  ...money,
  care: true,
  log: money.log.map((e) => (!e.est && (e.cat === 'other' ? CARE : e.cat === 'gym' ? GYM_FEE : null)?.test(plain(e.note).trim()) ? { ...e, cat: 'care' } : e)),
});

/** Logged spends newest first, grouped by day: [{ day, total, items }]. */
export function spendDays(state, today, { month = null, cat = null } = {}) {
  const from = month ? `${month}-01` : '0000';
  const to = month ? (lastDayOf(month) < today ? lastDayOf(month) : today) : today;
  const list = (month ? spendsBetween(state, from, to) : state.money?.log || []).filter((e) => !cat || e.cat === cat);
  const by = new Map();
  // Later in the log is later in the day.
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const e = list[i];
    if (!by.has(e.day)) by.set(e.day, []);
    by.get(e.day).push(e);
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([day, items]) => ({ day, total: sum(items), items }));
}

/** The month before or after 'YYYY-MM'. */
export function shiftMonth(month, by) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** The prompt for a check-up with an AI: this month and the last two in totals, nothing about who you are. */
export function checkupPrompt(state, today) {
  const month = today.slice(0, 7);
  const m = monthSummary(state, today);
  const lines = [2, 1].map((n) => {
    const key = shiftMonth(month, -n);
    const list = spendsBetween(state, `${key}-01`, lastDayOf(key));
    return list.length ? `- ${monthName(`${key}-01`)}: ${eur(sum(list))} (${byCategory(list).map((c) => `${catInfo(c.cat).label} ${eur(c.total)}`).join(', ')})` : null;
  });
  const goals = (state.money?.goals || []).filter((g) => g.saved < g.target);
  const subs = activeSubs(state);
  const started = firstMoneyDay(state);
  const recent = started && started > `${shiftMonth(month, -2)}-01`;
  const forgotten = started ? forgottenIn(state, month, addDayKey(today, -1)) : 0;
  return [
    'You are helping me spend better. Speak my language, be direct and kind, and keep it short. These are my numbers, from my own spending log.',
    '',
    m.income ? `Comes in each month: ${eur(m.income)}` : null,
    state.money?.budget ? `Monthly budget: ${eur(state.money.budget)}` : null,
    recent ? `I only started logging on ${started}, so what I spent before that isn't here.` : null,
    `This month so far (day ${Number(today.slice(8))}): ${eur(m.spent)} (${m.cats.map((c) => `${catInfo(c.cat).label} ${eur(c.total)}`).join(', ') || 'nothing logged'})${m.back ? `, and friends paid me back ${eur(m.back)}` : ''}`,
    forgotten ? `I logged nothing on ${forgotten} of those days and may have forgotten some spends.` : null,
    lines.some(Boolean) ? 'Before that:' : null,
    ...lines,
    subs.length ? `Fixed costs: ${subs.map((s) => `${s.name} ${eur(s.amount)} every ${everyOf(s)}`).join(', ')}` : null,
    goals.length ? `Saving for: ${goals.map((g) => `${g.name} (${eur(g.saved)} of ${eur(g.target)}${g.by ? ` by ${g.by}` : ''})`).join(', ')}` : null,
    '',
    'Do this:',
    '1. Tell me the one thing in these numbers I should notice first.',
    '2. Give me 3 small changes, each with the euros a month it would save. No generic advice: use my categories.',
    '3. Tell me if my budget is realistic, and a better number if it is not.',
    '4. If I am saving for something, say how much a week gets me there and when.',
    '5. Ask me at most 2 questions if something is missing.',
    'Do not recommend specific investments, and do not ask me for account numbers, passwords or keys.',
  ]
    .filter((l) => l != null)
    .join('\n');
}

/** Last month in one look, shown during the first week of a new month. */
export function lastMonthReview(state, today) {
  if (Number(today.slice(8, 10)) > 7) return null;
  const first = addDayKey(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const started = firstMoneyDay(state);
  // Subscriptions alone don't tell how a month went.
  if (!started || started > lastDayOf(first)) return null;
  const spends = spendsBetween(state, `${first}-01`, lastDayOf(first));
  if (!spends.length) return null;
  const spent = Math.max(0, sum(spends) - backBy(state, lastDayOf(first)));
  const prevMonth = addDayKey(`${first}-01`, -1).slice(0, 7);
  // A month logged only in part can't be compared with a whole one.
  const whole = (month) => started <= `${month}-01`;
  const before = whole(first) && whole(prevMonth) ? Math.max(0, sum(spendsBetween(state, `${prevMonth}-01`, lastDayOf(prevMonth))) - backBy(state, lastDayOf(prevMonth))) : 0;
  const budget = monthBudget(state, first);
  const forgotten = forgottenIn(state, first);
  const income = state.money?.income || null;
  return {
    name: monthName(`${first}-01`),
    spent,
    budget,
    underBudget: budget != null ? budget - spent : null,
    before: before || null,
    top: byCategory(spends)[0] || null,
    // With days nobody logged, that is the most it can have been.
    forgotten,
    rate: income && whole(first) ? (income - spent) / income : null,
  };
}

/** The subscriptions you still have: a cancelled one stays in the list for its past charges only. */
export const activeSubs = (state) => (state.money?.subs || []).filter((s) => !s.until);

/** Those subscriptions with the day each one charges next, soonest first. */
export function nextCharges(state, today) {
  return activeSubs(state)
    .map((s) => {
      const next = nextCharge(s, s.since > today ? s.since : today);
      return { ...s, next, inDays: daysBetween(today, next) };
    })
    .sort((a, b) => a.inDays - b.inDays);
}

/** Yearly and monthly cost of all subscriptions. The month is an average when one isn't paid by the month. */
export function subsTotals(state) {
  const subs = activeSubs(state);
  const yearly = subs.reduce((n, s) => n + yearlyCost(s), 0);
  return { monthly: yearly / 12, yearly, average: subs.some((s) => everyOf(s) !== 'month') };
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

/** How much of the money kept (`free`) goes to a goal: never more than it is missing, or what is over is lost in it. */
export const keptFor = (goal, free) => Math.min(free, Math.max(0, Math.round((goal.target - goal.saved) * 100) / 100));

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
  const total = sum(quits.map((q) => ({ amount: q.saved }))) + wishes;
  // What hasn't gone to a goal yet.
  return { quits, wishes, skippedCount: skipped.length, total, free: Math.max(0, Math.round((total - (state.money?.movedKept || 0)) * 100) / 100) };
}

