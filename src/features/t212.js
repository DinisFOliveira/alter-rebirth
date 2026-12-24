/**
 * Trading 212, read only: https://docs.trading212.com/api
 *
 * The key is made by you in the Trading 212 app and stays in the iPhone's Keychain (see accountKey.js). This file only
 * ever asks for two things (the account summary and the open positions). It has no way to place an order, and the app
 * tells you not to give the key that right.
 */
import { AccountError, askService, cleanKey, connect, keyStore, readJson, refresher } from './accountKey';

const HOST = { live: 'https://live.trading212.com', demo: 'https://demo.trading212.com' };
const NAME = 'Trading 212';
const store = keyStore('trading212');

/** Removes the key from the iPhone. */
export const forgetT212 = store.forget;

async function ask(key, path) {
  // An older key has no secret and goes by itself.
  const headers = { Authorization: key.secret ? `Basic ${btoa(`${key.id}:${key.secret}`)}` : key.id };
  const res = await askService(`${HOST[key.demo ? 'demo' : 'live']}/api/v0/equity/${path}`, { headers }, NAME);
  if (res.status === 401) throw new AccountError('key', 'Trading 212 didn’t accept that key. Copy both parts again, or make a new one.');
  if (res.status === 403) throw new AccountError('scope', 'The key works but can’t read this. Make one with “Account data” and “Portfolio” on.');
  if (res.status === 429) throw new AccountError('busy', 'Trading 212 asks for a few seconds between updates. Try again in a moment.');
  if (!res.ok) throw new AccountError('net', `Trading 212 had a problem (${res.status}). Try again later.`);
  return readJson(res, NAME);
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const r2 = (n) => Math.round(n * 100) / 100;

/** The account the way the wallet keeps it (see wallet.js). */
export function readAccount(summary, positions) {
  const cash = num(summary?.cash?.availableToTrade) + num(summary?.cash?.inPies) + num(summary?.cash?.reservedForOrders);
  const inv = summary?.investments || {};
  const list = (Array.isArray(positions) ? positions : [])
    .map((p) => ({
      name: String(p?.instrument?.name || p?.instrument?.ticker || 'Unknown').slice(0, 60),
      ticker: String(p?.instrument?.ticker || '').split('_')[0],
      qty: num(p?.quantity),
      value: r2(num(p?.walletImpact?.currentValue)),
      result: r2(num(p?.walletImpact?.unrealizedProfitLoss)),
    }))
    .sort((a, b) => b.value - a.value);
  return {
    currency: typeof summary?.currency === 'string' ? summary.currency : 'EUR',
    value: r2(summary?.cash || summary?.investments ? cash + num(inv.currentValue) : num(summary?.totalValue)),
    cash: r2(cash),
    cost: r2(num(inv.totalCost)),
    result: r2(num(inv.unrealizedProfitLoss)),
    positions: list,
  };
}

async function load(key) {
  const summary = await ask(key, 'account/summary');
  // The total is what matters: without the list of positions the account still works.
  // A key that may not see them has none to show; any other failure passes.
  const positions = await ask(key, 'positions').catch((e) => (e.code === 'scope' ? [] : null));
  const account = { ...readAccount(summary, positions), demo: !!key.demo };
  // No answer isn't an empty list: left out, the last one stays.
  if (!Array.isArray(positions)) delete account.positions;
  return account;
}

/** Tries a key and keeps it if it works. Returns the account. Throws an AccountError. */
export async function connectT212({ id, secret, demo }) {
  const [cleanId, cleanSecret] = cleanKey([id, secret], NAME);
  return connect(store, { id: cleanId, secret: cleanSecret, demo: !!demo }, load);
}

/** The account now, with the saved key. */
export const refreshT212 = refresher(store, load, NAME);
