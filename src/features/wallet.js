/**
 * Your wallet (pure logic): what you have, in accounts you keep up to date by hand or that update themselves:
 * Trading 212 (see t212.js), Kraken (see krakenData.js) and Tangem (see cryptoData.js).
 *
 * state.money.accounts = [{ id, name, kind, app, value, at }] value in €; at: when you last typed it, or it last updated itself (ms). Spends that
 *   leave it change the value and not `at` (see payFrom.js); app: which one it is, see accountApps.js
 *   Kraken also has its positions, see krakenData.js
 *   Trading 212 also has { currency, demo, cash, cost, result, positions: [{ name, ticker, qty, value, result }] }
 *   and past = { day: value }, what it had at the end of each day it changed, and told, as below, for itself
 * state.money.worth = { day: total }                          the total at the end of each day it changed
 * state.money.ticks = [[ms, total]]                          each time it changed in the last two days, for the chart of today
 * state.money.told = { day: change }                          how much of that was adding or removing an account
 * state.money.stepSeen                                        the highest milestone already celebrated
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { appInfo } from './accountApps';
import { eur } from './money';

/** `icon` is an Ionicon, for the app; `sf` an SF Symbol, for the widget. A colour each: the widget's bar tells them apart by it. */
export const ACCOUNT_KINDS = [
  { key: 't212', icon: 'trending-up', sf: 'chart.line.uptrend.xyaxis', color: '#5CA8FF', label: 'Trading 212', sub: 'Updates by itself', auto: true },
  { key: 'kraken', icon: 'cube', sf: 'cube.fill', color: '#9B7BFF', label: 'Kraken', sub: 'Your crypto there, updated by itself', auto: true },
  { key: 'tangem', icon: 'logo-bitcoin', sf: 'bitcoinsign', color: '#F7931A', label: 'Tangem', sub: 'Your crypto wallet, updated by itself', auto: true },
  { key: 'bank', icon: 'business', sf: 'building.columns.fill', color: '#2BD9A6', label: 'Bank account' },
  { key: 'card', icon: 'card', sf: 'creditcard.fill', color: '#EA8CFF', label: 'Digital card', sub: 'Any other app, or a meal card' },
  { key: 'broker', icon: 'stats-chart', sf: 'chart.bar.fill', color: '#3FD0E8', label: 'Other investments', sub: 'DEGIRO, XTB, funds…' },
  { key: 'savings', icon: 'lock-closed', sf: 'lock.fill', color: '#FFC845', label: 'Savings' },
  { key: 'crypto', icon: 'logo-bitcoin', sf: 'bitcoinsign', color: '#FF7A59', label: 'Other crypto', sub: 'In another exchange, kept by hand' },
  { key: 'cash', icon: 'cash', sf: 'banknote.fill', color: '#A5E36B', label: 'Cash' },
];
export const kindInfo = (key) => ACCOUNT_KINDS.find((k) => k.key === key) || ACCOUNT_KINDS[1];
/** The same for an account of yours, in the colour of its app: two banks aren't one. */
export const accountInfo = (a) => ({ ...kindInfo(a.kind), ...(appInfo(a.app) ? { color: appInfo(a.app).color } : {}) });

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

const TICKS_KEPT = 2 * 24 * 60 * 60 * 1000;
const SAME_TICK = 4 * 60 * 1000;

function withTick(ticks = [], now, total) {
  const kept = ticks.filter(([at]) => at > now - TICKS_KEPT && at <= now);
  const last = kept[kept.length - 1];
  if (last?.[1] === total) return kept;
  // Several accounts that update one after the other are one change.
  return [...(last && now - last[0] < SAME_TICK ? kept.slice(0, -1) : kept), [now, total]];
}

/** The account with what it has today written down, when that is news. `quiet`, as in withWorth: no money made or lost. */
function withPast(a, today, quiet) {
  const past = a.past || {};
  const last = Object.keys(past).sort().pop();
  if (last && past[last] === a.value) return a;
  const next = { ...a, past: { ...past, [today]: a.value } };
  return quiet && last ? { ...next, told: { ...a.told, [today]: r2((a.told?.[today] || 0) + a.value - past[last]) } } : next;
}

/** One account as the chart's rules take the whole wallet (worthRange). */
export const pastOf = (a) => ({ worth: a.past || {}, told: a.told || {} });

/**
 * The money state after its accounts changed: today's total is kept for the chart, and so is what each account has. A change you made to the
 * accounts themselves (quiet: a new one, one removed; before: the total until then) moves the milestones
 * without celebrating them, and isn't money you made or lost.
 */
export function withWorth(money, today, { quiet = false, before = 0, now = Date.now() } = {}) {
  const total = walletTotal(money);
  const worth = { ...(money.worth || {}) };
  // With the last account gone there is nothing from today on. A wallet that only began today never was.
  if (money.accounts?.length || Object.keys(worth).some((day) => day < today)) worth[today] = total;
  else delete worth[today];
  const accounts = (money.accounts || []).map((a) => withPast(a, today, quiet));
  const next = { ...money, accounts, worth, ticks: withTick(money.ticks, now, total), stepSeen: quiet ? stepFor(total).from : money.stepSeen || 0 };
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

/** How far back the chart can go. `name`: how it is said next to a number. */
export const RANGES = [
  { key: '1D', days: 1, name: 'today' },
  { key: '7D', days: 7, name: 'past 7 days' },
  { key: '30D', days: 30, name: 'past 30 days' },
  { key: '1Y', days: 365, name: 'past year' },
  { key: '5Y', days: 1826, name: 'past 5 years' },
];
const POINTS = 180; // more than these would only be drawn over each other

/**
 * The chart of a range, oldest first: { points: [{ at, day, total, by, part }], name, whole }. `by` is how much it changed since the
 * first one, without the accounts added or removed in between, and `part` how much of the money that is. `whole`: it goes
 * back as far as was asked. Null while there is nothing to compare with.
 */
export function worthRange(money, today, key, now = Date.now()) {
  const range = RANGES.find((r) => r.key === key) || RANGES[2];
  let points;
  if (range.days === 1) {
    const midnight = parseDay(today).getTime();
    const before = Object.keys(money?.worth || {}).filter((d) => d < today).sort().pop();
    if (!before) return null;
    const ticks = (money.ticks || []).filter(([at]) => at >= midnight && at < now);
    const last = money.worth[today] ?? money.worth[before];
    points = [[midnight, money.worth[before]], ...ticks, [Math.max(now, midnight + 1), last]].map(([at, total]) => ({ at, day: today, total }));
  } else {
    const all = worthSeries(money, today, range.days + 1);
    const every = Math.ceil(all.length / POINTS);
    points = all.filter((_, i) => i === 0 || (all.length - 1 - i) % every === 0).map(({ day, total }) => ({ at: parseDay(day).getTime(), day, total }));
  }
  if (points.length < 2) return null;
  const first = points[0];
  const told = Object.entries(money.told || {}).filter(([day]) => (range.days === 1 ? day === today : day > first.day && day <= today));
  return {
    name: range.name,
    whole: range.days === 1 || daysBetween(first.day, today) >= range.days,
    points: points.map((p, i) => {
      // On the day itself nobody wrote down at what time an account came in: only now is sure.
      const added = i && (range.days > 1 || i === points.length - 1) ? told.reduce((n, [day, change]) => (day <= p.day ? n + change : n), 0) : 0;
      const by = r2(p.total - first.total - added);
      const base = first.total + Math.max(0, added);
      return { ...p, by, part: base > 0 ? by / base : 0 };
    }),
  };
}

/** The range picked for the chart, which the accounts below it follow. */
export const rangeOf = (state) => RANGES.find((x) => x.key === state.prefs?.worthRange) || RANGES[2];

/** How much one account changed in a range: { by, part }, or null while it has nothing to compare with. */
export function accountChange(a, today, key, now = Date.now()) {
  if (!Object.keys(a.past || {}).some((d) => d < today)) return null;
  const last = worthRange(pastOf(a), today, key, now)?.points.at(-1);
  return last ? { by: last.by, part: last.part } : null;
}

/** What part of all you have each account is, in your order: [{ id, kind, part }]. What you owe takes no part. Empty with nothing to split. */
export function shares(money) {
  const all = (money.accounts || []).filter((a) => counts(a) && a.value > 0);
  const has = all.reduce((n, a) => n + a.value, 0);
  return all.length > 1 ? all.map((a) => ({ id: a.id, kind: a.kind, color: accountInfo(a).color, part: a.value / has })) : [];
}

/** Days since an account was updated by hand, or null if it updates itself. */
export function staleDays(account, today) {
  if (kindInfo(account.kind).auto || !account.at) return null;
  return daysBetween(dayKey(new Date(account.at)), today);
}
