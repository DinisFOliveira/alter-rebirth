/**
 * Kraken, read only: https://docs.kraken.com/api
 *
 * You make the key in Kraken and it stays in the iPhone's Keychain (see accountKey.js). This file only ever asks for
 * three things: what the key may do, your balance, and public prices. It has no way to buy, sell or withdraw, and a key
 * that says it could isn't kept.
 */
import { AccountError, askService, cleanKey, connect, keyStore, readJson, refresher } from './accountKey';
import { canMove, heldAt, pairsFor, readKraken } from './krakenData';
import { hmacSha512, join, sha256 } from './sha2';

const HOST = 'https://api.kraken.com';
const NAME = 'Kraken';
const store = keyStore('kraken');

/** Removes the key from the iPhone. */
export const forgetKraken = store.forget;

const BAD_KEY = 'Kraken didn’t accept that key. Copy both parts again, or make a new one.';

/** Kraken says what went wrong inside the answer, like "EAPI:Invalid key". */
function problem(text) {
  if (/Invalid (key|signature)/i.test(text)) return new AccountError('key', BAD_KEY);
  if (/Permission denied/i.test(text)) return new AccountError('scope', 'The key works but can’t see your balance. Make one with “Query” on, under Funds.');
  if (/Invalid nonce/i.test(text)) return new AccountError('busy', 'Kraken lost count of this key’s questions. If another app uses it too, make one just for this app.');
  if (/Rate limit|lockout|Too many/i.test(text)) return new AccountError('busy', 'Kraken asks for a break between updates. Try again in a few minutes.');
  if (/Unknown asset pair/i.test(text)) return new AccountError('pair', 'Kraken has no price for one of these.');
  return new AccountError('net', 'Kraken had a problem. Try again later.');
}

async function ask(path, options) {
  const res = await askService(HOST + path, options, NAME);
  if (res.status === 429) throw problem('Rate limit');
  if (!res.ok) throw problem(`HTTP ${res.status}`);
  const { error, result } = (await readJson(res, NAME)) || {};
  if (error?.length || !result) throw problem((error || []).join(' '));
  return result;
}

const bytes = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0));

/** Kraken's signature: the path and the question, signed with the private key, which itself is never sent. */
export const signed = (path, nonce, body, secret) => btoa(String.fromCharCode(...hmacSha512(bytes(atob(secret)), join(bytes(path), sha256(bytes(nonce + body))))));

let last = 0;
/** A question about your account. Kraken wants a higher number with every one, so they go one at a time. */
async function askOwn(key, what) {
  last = Math.max(last + 1, Date.now());
  const path = `/0/private/${what}`;
  const body = `nonce=${last}`;
  let sign;
  try {
    sign = signed(path, String(last), body, key.secret);
  } catch {
    throw new AccountError('key', BAD_KEY); // the private key isn't even base64
  }
  return ask(path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'API-Key': key.id, 'API-Sign': sign }, body });
}

async function pricesFor(held) {
  // One it has no price for in euros spoils the whole question: then all prices are asked for.
  const coins = ask(`/0/public/Ticker?pair=${pairsFor(held).join(',')}`).catch((e) => {
    if (e.code !== 'pair') throw e;
    return ask('/0/public/Ticker');
  });
  // No answer is no reason to call them worth nothing: then the numbers from before stay.
  const stocks = held.some((h) => h.stock)
    ? ask('/0/public/Ticker?asset_class=tokenized_asset').catch((e) => {
        if (e.code !== 'pair') throw e;
        return {};
      })
    : {};
  return Object.assign({}, ...(await Promise.all([stocks, coins])));
}

async function load(key) {
  const held = heldAt(await askOwn(key, 'Balance'));
  return readKraken(held, await pricesFor(held));
}

/** Tries a key and keeps it if it works and can only look. Returns the account. Throws an AccountError. */
export async function connectKraken({ id, secret }) {
  const [cleanId, cleanSecret] = cleanKey([id, secret], NAME);
  return connect(store, { id: cleanId, secret: cleanSecret }, async (key) => {
    const about = await askOwn(key, 'GetApiKeyInfo').catch((e) => {
      if (e.code !== 'scope') throw e;
      return null;
    });
    if (canMove(about?.permissions)) throw new AccountError('rights', 'That key can do more than look, so the app didn’t keep it. Make one with only “Query” on, under Funds.');
    return load(key);
  });
}

/** The account now, with the saved key. */
export const refreshKraken = refresher(store, load, NAME);
