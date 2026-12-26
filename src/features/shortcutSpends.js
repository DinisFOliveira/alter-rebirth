/** Payments that the "Log a spend" action kept while the app was closed (modules/alter-shortcuts), read and logged. */
import { dayKey } from './dates';
import { guessCat } from './money';
import { parseAmount, readSpendLink } from './spendLink';

/** Shortcuts can run twice for one payment. */
const SAME_MS = 20000;

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

/** The same payment as a link, for the ones only you can finish: no amount in it, or not in euros. */
const linkOf = ({ amount, place }) => `alterrebirth://spend?amount=${encodeURIComponent(amount ?? '')}&place=${encodeURIComponent(place ?? '')}`;

/**
 * What came in, split in what can be logged and what needs you: { ready: [{ id, day, amount, place }], odd: [{ id, link }] },
 * and the `ids` that are dealt with once the ready ones are logged. `tried`: the shortcut was run by hand, with no
 * payment in it. `taken`: ids to leave out.
 */
export function readSpends(list, taken = new Set()) {
  const all = list.map(parse).filter((x) => x.id && !taken.has(x.id));
  const twice = (x, i) => all.slice(0, i).some((y) => y.amount === x.amount && y.place === x.place && Math.abs(x.at - y.at) < SAME_MS);
  const blank = (x) => !String(x.amount ?? '').trim() && !String(x.place ?? '').trim();
  const ready = [];
  const odd = [];
  for (const x of all.filter((s, i) => !blank(s) && !twice(s, i))) {
    const link = linkOf(x);
    const { place, foreign } = readSpendLink(link);
    const amount = parseAmount(x.amount);
    if (!amount || foreign) odd.push({ id: x.id, link });
    else ready.push({ id: x.id, day: dayKey(new Date(x.at)), amount, place });
  }
  const waiting = odd.map((x) => x.id);
  return { ready, odd, tried: all.some(blank), ids: all.map((x) => x.id).filter((id) => !waiting.includes(id)) };
}

/** The money page with them in it. One that is already there changes nothing. */
export function withSpends(state, ready) {
  const fresh = ready.filter((x) => !state.money.log.some((e) => e.id === x.id));
  if (!fresh.length) return {};
  const noSpend = { ...state.money.noSpend };
  const log = [...state.money.log];
  for (const { id, day, amount, place } of fresh) {
    log.push({ id, day, amount, cat: guessCat(state, place), ...(place ? { note: place } : {}), src: 'pay' });
    delete noSpend[day];
  }
  return { money: { ...state.money, log, noSpend } };
}
