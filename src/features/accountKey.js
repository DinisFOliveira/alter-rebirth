import { PHONE } from './phone';
/**
 * What the accounts that are read with a key share (t212.js and kraken.js): the key itself, which you make and which
 * stays in the iPhone's Keychain, never in the app's state and so never in a backup, and how to ask with it.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TIMEOUT = 15000;
/** Opening the app again sooner than this keeps the last numbers. */
export const KEY_FRESH = 15 * 60 * 1000;

/** What went wrong, in words. `code`: 'key', 'scope', 'busy', 'none' (no key on this iPhone) or 'net'. */
export class AccountError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Where a key lives: { read, save, forget }. */
export function keyStore(name) {
  // The browser has no Keychain: there the key only lives until the page is closed.
  const web = Platform.OS === 'web';
  let inMemory = null;
  return {
    async read() {
      if (web) return inMemory;
      try {
        const raw = await SecureStore.getItemAsync(name);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async save(key) {
      if (web) {
        inMemory = key;
        return;
      }
      await SecureStore.setItemAsync(name, JSON.stringify(key), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    },
    async forget() {
      inMemory = null;
      if (!web) await SecureStore.deleteItemAsync(name).catch(() => {});
    },
  };
}

/** Pasted text can bring spaces and line breaks along; anything else isn't part of a key. Throws an AccountError. */
export function cleanKey(parts, from) {
  const clean = parts.map((s) => s.replace(/\s/g, ''));
  if (!clean[0] || /[^\x21-\x7e]/.test(clean.join(''))) throw new AccountError('key', `That doesn’t look like a key. Copy it again from ${from}.`);
  return clean;
}

/** Tries a key and keeps it if it works. Returns the account. Throws an AccountError. */
export async function connect(store, key, load) {
  const account = await load(key);
  try {
    await store.save(key);
  } catch {
    throw new AccountError('net', `The key works, but the ${PHONE} couldn’t keep it. Try again.`);
  }
  return account;
}

/** Asks for the account now, with the saved key. Two at once share one request. Throws an AccountError. */
export function refresher(store, load, from) {
  let running = null;
  return () => {
    running ??= (async () => {
      const key = await store.read();
      if (!key) throw new AccountError('none', `The key isn’t on this ${PHONE}. Connect ${from} again.`);
      const account = await load(key);
      // Disconnected while it was on its way, or connected with another key: this account doesn't come back.
      if (JSON.stringify(await store.read()) !== JSON.stringify(key)) throw new AccountError('none', `${from} is disconnected.`);
      return account;
    })().finally(() => {
      running = null;
    });
    return running;
  };
}

/** fetch that gives up after a while. Throws an AccountError when nobody answers. */
export async function askService(url, options, from) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    return await fetch(url, { ...options, signal: stop.signal });
  } catch {
    throw new AccountError('net', `${from} didn’t answer. Check your connection and try again.`);
  } finally {
    clearTimeout(timer);
  }
}

/** The answer as data. Throws an AccountError. */
export async function readJson(res, from) {
  try {
    return await res.json();
  } catch {
    throw new AccountError('net', `${from} sent something the app couldn’t read. Try again later.`);
  }
}
