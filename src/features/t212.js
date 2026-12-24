/**
 * Trading 212, read only: https://docs.trading212.com/api
 *
 * The key is made by you in the Trading 212 app and stays in the iPhone's Keychain: never in the app's
 * state, so never in a backup either. This file only ever asks for two things (the account summary and
 * the open positions). It has no way to place an order, and the app tells you not to give the key that right.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const STORE_KEY = 'trading212';
const HOST = { live: 'https://live.trading212.com', demo: 'https://demo.trading212.com' };
const TIMEOUT = 15000;
/** Opening the app again sooner than this keeps the last numbers. */
export const T212_FRESH = 15 * 60 * 1000;

// The browser has no Keychain: there the key only lives until the page is closed.
let inMemory = null;

async function savedKey() {
  if (Platform.OS === 'web') return inMemory;
  try {
    const raw = await SecureStore.getItemAsync(STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function saveKey(key) {
  if (Platform.OS === 'web') {
    inMemory = key;
    return;
  }
  await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(key), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

/** Removes the key from the iPhone. */
export async function forgetT212() {
  inMemory = null;
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(STORE_KEY).catch(() => {});
}

/** What went wrong, in words. `code`: 'key', 'scope', 'busy', 'none' (no key on this iPhone) or 'net'. */
class T212Error extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function ask(key, path) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  let res;
  try {
    res = await fetch(`${HOST[key.demo ? 'demo' : 'live']}/api/v0/equity/${path}`, {
      // An older key has no secret and goes by itself.
      headers: { Authorization: key.secret ? `Basic ${btoa(`${key.id}:${key.secret}`)}` : key.id },
      signal: stop.signal,
    });
  } catch {
    throw new T212Error('net', 'Trading 212 didn’t answer. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) throw new T212Error('key', 'Trading 212 didn’t accept that key. Copy both parts again, or make a new one.');
  if (res.status === 403) throw new T212Error('scope', 'The key works but can’t read this. Make one with “Account data” and “Portfolio” on.');
  if (res.status === 429) throw new T212Error('busy', 'Trading 212 asks for a few seconds between updates. Try again in a moment.');
  if (!res.ok) throw new T212Error('net', `Trading 212 had a problem (${res.status}). Try again later.`);
  try {
    return await res.json();
  } catch {
    throw new T212Error('net', 'Trading 212 sent something the app couldn’t read. Try again later.');
  }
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

/** Tries a key and keeps it if it works. Returns the account. Throws a T212Error. */
export async function connectT212({ id, secret, demo }) {
  // Pasted text can bring spaces and line breaks along; anything else isn't part of a key.
  const [cleanId, cleanSecret] = [id, secret].map((s) => s.replace(/\s/g, ''));
  if (!cleanId || /[^\x21-\x7e]/.test(cleanId + cleanSecret)) throw new T212Error('key', 'That doesn’t look like a key. Copy it again from Trading 212.');
  const key = { id: cleanId, secret: cleanSecret, demo: !!demo };
  const account = await load(key);
  try {
    await saveKey(key);
  } catch {
    throw new T212Error('net', 'The key works, but the iPhone couldn’t keep it. Try again.');
  }
  return account;
}

let running = null;
/** The account now, with the saved key. Two at once share one request. Throws a T212Error. */
export function refreshT212() {
  running ??= (async () => {
    const key = await savedKey();
    if (!key) throw new T212Error('none', 'The key isn’t on this iPhone. Connect Trading 212 again.');
    const account = await load(key);
    // Disconnected while it was on its way: the account doesn't come back.
    if (!(await savedKey())) throw new T212Error('none', 'Trading 212 is disconnected.');
    return account;
  })().finally(() => {
    running = null;
  });
  return running;
}
