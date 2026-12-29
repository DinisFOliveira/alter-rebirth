/**
 * Which account money leaves and gets to, and what that does to the account.
 *
 * On a spend (money.log) and on money received (money.got):
 *   acc: the id of the account
 *   took: when it was taken out of (or put into) what the account has, in ms. Without it, the account wasn't touched.
 * money.cards = { card: account id }: the account behind each card Apple Pay names; '' for payments that name none.
 */
import { dayKey } from './dates';
import { appInfo } from './accountApps';
import { counts, kindInfo, withWorth } from './wallet';

const r2 = (n) => Math.round(n * 100) / 100;
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

const NEVER_PAY = ['kraken', 'tangem', 'crypto', 'broker'];
/** The accounts you can pay with. */
export const payable = (money) => (money?.accounts || []).filter((a) => counts(a) && !NEVER_PAY.includes(a.kind));
export const accountOf = (money, id) => (id && (money?.accounts || []).find((a) => a.id === id)) || null;

/** Spends take money out, what you receive puts it in. */
const LISTS = { log: -1, got: 1 };

/**
 * Whether what the account says is from before this. A number you typed later had it in already, and so had one typed on a
 * later day. An account that updates itself finds out by itself.
 */
function moves(account, e) {
  if (!account || kindInfo(account.kind).auto) return false;
  const typed = account.at || 0;
  return e.at ? e.at > typed : e.day >= dayKey(new Date(typed));
}

const shift = (money, id, by) => ({ ...money, accounts: money.accounts.map((a) => (a.id === id ? { ...a, value: r2((a.value || 0) + by) } : a)) });

/** [money, entry] once it has moved its account. */
function take(money, list, e, now) {
  const { took: _, ...entry } = e;
  const account = accountOf(money, entry.acc);
  if (!moves(account, entry)) return [money, entry];
  return [shift(money, account.id, LISTS[list] * entry.amount), { ...entry, took: now }];
}

/** The money as if this entry had never moved its account. One you typed anew since then stays as you typed it. */
function giveBack(money, list, e) {
  const account = accountOf(money, e.acc);
  return account && e.took >= (account.at || 0) ? shift(money, account.id, -LISTS[list] * e.amount) : money;
}

/** Keeps the chart in step, when an account changed. */
const settled = (before, after, today, now) => (after.accounts === before.accounts ? after : withWorth(after, today, { now }));

/** The money with new entries in one of its lists. One that is already there changes nothing. */
export function withEntries(money, list, entries, { today = dayKey(), now = Date.now() } = {}) {
  let next = money;
  const all = [...(money[list] || [])];
  for (const e of entries) {
    if (all.some((x) => x.id === e.id)) continue;
    const [moved, entry] = take(next, list, e, now);
    next = moved;
    all.push(entry);
  }
  return settled(money, { ...next, [list]: all }, today, now);
}

export function withoutEntry(money, list, id, { today = dayKey(), now = Date.now() } = {}) {
  const e = (money[list] || []).find((x) => x.id === id);
  if (!e) return money;
  return settled(money, { ...giveBack(money, list, e), [list]: money[list].filter((x) => x.id !== id) }, today, now);
}

export function withChanged(money, list, id, patch, { today = dayKey(), now = Date.now() } = {}) {
  const e = (money[list] || []).find((x) => x.id === id);
  if (!e) return money;
  const wanted = { ...e, ...patch };
  const same = ['amount', 'acc', 'day'].every((k) => wanted[k] === e[k]);
  // A new name moves no money.
  const [next, entry] = same ? [money, wanted] : take(giveBack(money, list, e), list, wanted, now);
  return settled(money, { ...next, [list]: money[list].map((x) => (x.id === id ? entry : x)) }, today, now);
}

/** An account that goes: nothing points to it any more, and its spends stay. */
export function forgetAccount(money, id) {
  const cards = Object.fromEntries(Object.entries(money.cards || {}).filter(([, acc]) => acc !== id));
  return { ...money, cards, ways: (money.ways || []).map((w) => (w.acc === id ? { ...w, acc: null } : w)) };
}

/**
 * The account behind a card, by the name Apple Pay gives it: the one you picked for it, or the one whose name is in it
 * ("Revolut Visa"). A payment that names no card goes with the last one you picked for those. null when nobody knows.
 */
export function accountForCard(money, card) {
  const key = plain(card);
  const known = accountOf(money, money.cards?.[key]);
  if (known || !key) return known?.id ?? null;
  const named = payable(money).filter((a) => [a.name, appInfo(a.app)?.name].some((n) => plain(n).length > 2 && key.includes(plain(n))));
  return named.length === 1 ? named[0].id : null;
}
/** The money remembering whose card that is. `acc` null forgets it. */
export function withCard(money, card, acc) {
  const cards = { ...money.cards };
  if (acc) cards[plain(card)] = acc;
  else delete cards[plain(card)];
  return { ...money, cards };
}

/** What a spend you type starts with: the account of the last one with that name, or else of the last one you typed. */
export function usualAccount(money, note = '') {
  const log = money?.log || [];
  const name = plain(note);
  let last;
  for (let i = log.length - 1; i >= 0; i -= 1) {
    const e = log[i];
    if (e.est || e.wish) continue;
    if (name && plain(e.note) === name) return accountOf(money, e.acc)?.id ?? null;
    if (last === undefined && !e.src) last = accountOf(money, e.acc)?.id ?? null;
    if (!name && last !== undefined) break;
  }
  return last ?? null;
}
