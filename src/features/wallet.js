/**
 * Your wallet (pure logic): what you have, in accounts you keep up to date by hand or that update themselves:
 * Trading 212 (see t212.js), Kraken (see krakenData.js) and Tangem (see cryptoData.js).
 *
 * state.money.accounts = [{ id, name, kind, value, at }]     value in €; at: when it was last updated (ms)
 *   Kraken also has its positions, see krakenData.js
 *   Trading 212 also has { currency, demo, cash, cost, result, positions: [{ name, ticker, qty, value, result }] }
 * state.money.worth = { day: total }                          the total at the end of each day it changed
 * state.money.told = { day: change }                          how much of that was adding or removing an account
 * state.money.stepSeen                                        the highest milestone already celebrated
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { eur } from './money';

/** `icon` is an Ionicon, for the app; `sf` an SF Symbol, for the widget. A colour each: the widget's bar tells them apart by it. */
export const ACCOUNT_KINDS = [
  { key: 't212', icon: 'trending-up', sf: 'chart.line.uptrend.xyaxis', color: '#5CA8FF', label: 'Trading 212', sub: 'Updates by itself', auto: true },
  { key: 'kraken', icon: 'cube', sf: 'cube.fill', color: '#9B7BFF', label: 'Kraken', sub: 'Your crypto there, updated by itself', auto: true },
  { key: 'tangem', icon: 'logo-bitcoin', sf: 'bitcoinsign', color: '#F7931A', label: 'Tangem', sub: 'Your crypto wallet, updated by itself', auto: true },
  { key: 'bank', icon: 'business', sf: 'building.columns.fill', color: '#2BD9A6', label: 'Bank account' },
  { key: 'card', icon: 'card', sf: 'creditcard.fill', color: '#EA8CFF', label: 'Digital card', sub: 'Revolut, Moey, Wise…' },
  { key: 'broker', icon: 'stats-chart', sf: 'chart.bar.fill', color: '#3FD0E8', label: 'Other investments', sub: 'DEGIRO, XTB, funds…' },
  { key: 'savings', icon: 'lock-closed', sf: 'lock.fill', color: '#FFC845', label: 'Savings' },
  { key: 'crypto', icon: 'logo-bitcoin', sf: 'bitcoinsign', color: '#FF7A59', label: 'Other crypto', sub: 'In another exchange, kept by hand' },
  { key: 'cash', icon: 'cash', sf: 'banknote.fill', color: '#A5E36B', label: 'Cash' },
];
export const kindInfo = (key) => ACCOUNT_KINDS.find((k) => k.key === key) || ACCOUNT_KINDS[1];

const r2 = (n) => Math.round(n * 100) / 100;

/** An account in another currency can't be added up with the rest. */
export const inEuros = (a) => !a.currency || a.currency === 'EUR';

/** A practice account shows its numbers, but the money isn't real. */
export const counts = (a) => inEuros(a) && !a.demo;

export const walletTotal = (money) => r2((money?.accounts || []).filter(counts).reduce((n, a) => n + (a.value || 0), 0));

/** "€1,250" for euros, "1,250.40 GBP" for the rest. */
export const amountIn = (account, n) => (inEuros(account) ? eur(n) : `${eur(n).replace('€', '')} ${account.currency}`);

/** Round totals worth a small party, on the way up. */
export const STEPS = [100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 75000, 100000, 150000, 200000, 300000, 500000, 1000000];

/** The last milestone passed (0 for none) and the next one. */
export function stepFor(total) {
  const passed = STEPS.filter((s) => total >= s);
  const from = passed[passed.length - 1] || 0;
  const next = STEPS.find((s) => s > total) || null;
  return { from, next, progress: next ? Math.max(0, (total - from) / (next - from)) : 1 };
}

/**
 * The money state after its accounts changed: today's total is kept for the chart. A change you made to the
 * accounts themselves (quiet: a new one, one removed; before: the total until then) moves the milestones
 * without celebrating them, and isn't money you made or lost.
 */
export function withWorth(money, today, { quiet = false, before = 0 } = {}) {
  const total = walletTotal(money);
  const worth = { ...(money.worth || {}) };
  if (money.accounts?.length) worth[today] = total;
  else delete worth[today];
  const next = { ...money, worth, stepSeen: quiet ? stepFor(total).from : money.stepSeen || 0 };
  if (!quiet) return next;
  const told = money.told || {};
  return { ...next, told: { ...told, [today]: r2((told[today] || 0) + total - before) } };
}

/** The milestone just reached and not celebrated yet, or null. */
export function stepReached(money) {
  const { from } = stepFor(walletTotal(money));
  return from > (money?.stepSeen || 0) ? from : null;
}

/** The total on each of the last `days` days (it stays the same until it changes), from the first one known. */
export function worthSeries(money, today, days = 90) {
  const known = Object.keys(money?.worth || {}).filter((d) => d <= today).sort();
  if (!known.length) return [];
  const start = dayKey(addDays(parseDay(today), -(days - 1)));
  let last = null;
  for (const d of known) if (d <= start) last = money.worth[d];
  const from = last == null ? known[0] : start;
  return Array.from({ length: daysBetween(from, today) + 1 }, (_, i) => {
    const day = dayKey(addDays(parseDay(from), i));
    if (money.worth[day] != null) last = money.worth[day];
    return { day, total: last };
  });
}

/**
 * How the total changed over about a month: { by, since }, or null with less than a day to compare. Accounts
 * added or removed in between don't count: that money was there all along.
 */
export function worthChange(money, today, days = 30) {
  const s = worthSeries(money, today, days + 1);
  if (s.length < 2) return null;
  const since = s[0].day;
  const told = Object.entries(money.told || {}).reduce((n, [day, change]) => (day > since && day <= today ? n + change : n), 0);
  return { by: r2(s[s.length - 1].total - s[0].total - told), since };
}

/** Days since an account was updated by hand, or null if it updates itself. */
export function staleDays(account, today) {
  if (kindInfo(account.kind).auto || !account.at) return null;
  return daysBetween(dayKey(new Date(account.at)), today);
}
