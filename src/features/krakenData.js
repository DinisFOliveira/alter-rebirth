/**
 * What Kraken says you have, ready for the wallet (pure logic). The questions are asked in kraken.js.
 *
 * The account in state.money.accounts:
 *   { id, name, kind: 'kraken', value, at, positions: [{ coin, symbol, name, amount, value }] }     value in €, null without a price
 */
import { COINS } from './cryptoData';

const MONEY = { EUR: 'Euros', USD: 'US dollars', GBP: 'Pounds', CHF: 'Swiss francs', CAD: 'Canadian dollars', AUD: 'Australian dollars', JPY: 'Yen' };
// The first ones Kraken had carry a letter in front: XXBT, ZEUR.
const OLD = /^(?:X(ETC|ETH|LTC|MLN|REP|XBT|XDG|XLM|XMR|XRP|ZEC)|Z(ARS|AUD|CAD|CLP|COP|DKK|EUR|GBP|GEL|GHS|JPY|LKR|MXN|PLN|SEK|UGX|USD|VND|XOF))$/;
const SAME = { ETH2: 'ETH', FLOWH: 'FLOW' };
/** Discounts on fees, not money. */
const NOT_MONEY = ['KFEE', 'FEE'];

/**
 * What a balance is of: "XXBT" and "XBT.F" → XBT, "SOL03.S" → SOL. After the point comes how it is kept (staked,
 * earning rewards…), and a staked one can say for how many days. `stock`: a share as a token, like "TSLAx.T".
 */
export function assetOf(balance) {
  // Only capitals come after the point: the one in "BRK.Bx" is part of the name.
  const [, whole, kept] = /^(.+?)((?:\.[A-Z0-9]+)*)$/.exec(balance) || [balance, balance, ''];
  const how = kept.split('.');
  const plain = how.includes('S') ? whole.replace(/^([A-Z]+)\d\d$/, '$1') : whole;
  const old = OLD.exec(plain);
  const base = old ? old[1] || old[2] : SAME[plain] || plain;
  return { base, stock: how.includes('T') || /[A-Z]x$/.test(base) };
}

/** Everything you have, each thing once: [{ base, stock, amount }]. */
export function heldAt(balances) {
  const sum = new Map();
  for (const [name, text] of Object.entries(balances || {})) {
    const n = Number(text);
    if (!(n > 0) || NOT_MONEY.includes(name)) continue;
    const { base, stock } = assetOf(name);
    sum.set(base, { base, stock, amount: (sum.get(base)?.amount || 0) + n });
  }
  return [...sum.values()];
}

/** The prices to ask for. Dollars are always there: what isn't sold for euros is priced in them. */
export const pairsFor = (held) => [...new Set(['EURUSD', ...held.filter((h) => !h.stock && h.base !== 'EUR').map(({ base }) => (MONEY[base] ? `EUR${base}` : `${base}EUR`))])];

/** What one of it is worth in euros, or null. */
export function priceOf({ base, stock }, prices) {
  const last = (...names) => Number(names.map((n) => prices[n]).find(Boolean)?.c?.[0]) || 0;
  const dollars = last('ZEURZUSD', 'EURUSD'); // for one euro
  if (base === 'EUR') return 1;
  if (MONEY[base]) {
    const many = base === 'USD' ? dollars : last(`EUR${base}`);
    return many ? 1 / many : null;
  }
  // The oldest coins have names of their own here too: XXBTZEUR.
  const euros = stock ? 0 : last(`${base}EUR`, `X${base}ZEUR`);
  if (euros) return euros;
  const inDollars = last(`${base}USD`, `X${base}ZUSD`);
  return inDollars && dollars ? inDollars / dollars : null;
}

const r2 = (n) => Math.round(n * 100) / 100;

/** The account the way the wallet keeps it: the biggest first, without the crumbs. */
export function readKraken(held, prices) {
  const all = held.map((h) => {
    const price = priceOf(h, prices);
    const known = COINS.find((x) => x.kraken === h.base);
    return { coin: known?.key || h.base, symbol: known?.symbol || h.base, name: known?.name || MONEY[h.base] || h.base, amount: h.amount, value: price == null ? null : h.amount * price };
  });
  return {
    value: r2(all.reduce((n, p) => n + (p.value || 0), 0)),
    positions: all
      .filter((p) => p.value == null || p.value >= 0.01)
      .sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name))
      .map((p) => ({ ...p, value: p.value == null ? null : r2(p.value) })),
  };
}

/** Does a key do more than look? It must not be able to trade, withdraw or move anything. */
export const canMove = (permissions) => (Array.isArray(permissions) ? permissions : []).some((p) => !/^(query|export|view|read)|\bws\b|websocket/i.test(p));
