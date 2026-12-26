/**
 * Spends that log themselves: an automation in Apple's Shortcuts app opens a link like
 * alterrebirth://spend?amount=€4.50&place=Café after each Apple Pay payment, and app/+native-intent.ts
 * hands it over here. Since the action "Log a spend" (see PaySheet.js) only older set-ups still do it this way.
 */
import { parseEuros } from './money';

const MAX = 10000;
/** Shortcuts can run twice for one payment: the same one again this soon is ignored. */
const SAME_MS = 20000;

/** A positive amount from "€4.50", "4,50 €", "1.234,56" or "1,234.56", or null. */
export function parseAmount(text) {
  const t = String(text ?? '').replace(/[^\d.,-]/g, '');
  if (t.includes('-')) return null;
  return parseEuros(t, 0, MAX) || null;
}

const decode = (s) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
};

/** What a link says: { amount, place, foreign }, or null when it isn't a spend. `foreign`: not in euros. */
export function readSpendLink(url) {
  const link = String(url || '');
  if (!/(?:^|\/)spend\/?(?:\?|$)/.test(link)) return null;
  const raw = decode(/[?&]amount=([^&]*)/.exec(link)?.[1] || '');
  // The place comes last and takes everything after it: "H&M" has an & of its own.
  const place = decode(/[?&]place=(.*)$/.exec(link)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return { amount: parseAmount(raw), place, foreign: /[$£¥₹]|\b(?!EUR)[A-Z]{3}\b/.test(raw) };
}

let listener = null;
let waiting = null;
let last = null;

/** Takes a spend link. False when it is some other link. */
export function openSpendLink(url, now = Date.now()) {
  const spend = readSpendLink(url);
  if (!spend) return false;
  const key = `${spend.amount}|${spend.place}`;
  if (last && last.key === key && now - last.at < SAME_MS) return true;
  last = { key, at: now };
  if (listener) listener(spend);
  else waiting = spend;
  return true;
}

/** Hears the spends that come in; one that opened the app is handed over at once. Returns how to stop. */
export function onSpendLink(fn) {
  listener = fn;
  const spend = waiting;
  waiting = null;
  if (spend) fn(spend);
  return () => {
    if (listener === fn) listener = null;
  };
}
