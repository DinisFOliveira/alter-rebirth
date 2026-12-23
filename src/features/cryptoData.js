/**
 * A crypto wallet like Tangem, looked at from outside (pure logic): what you hold is public on each
 * blockchain, so the wallet's public address is enough to see it. An address can't spend anything, and a
 * secret (seed phrase, private key) is refused before it goes anywhere. The questions are asked in crypto.js.
 *
 * The account in state.money.accounts:
 *   { id, name, kind: 'tangem', value, at, prices: { btc: 43000 }, sources }     value and prices in €
 * and each source is one of:
 *   { id, net, address, held: { ethereum: { eth: 0.5, usdc: 20 } } }     followed: held by network
 *   { id, coin, amount }                                                 typed by you
 */
const c = (key, name, symbol, color, kraken = symbol) => ({ key, name, symbol, color, kraken });

/** `kraken`: how the price is asked for, in euros. The first ones can be followed by address. */
export const COINS = [
  c('btc', 'Bitcoin', 'BTC', '#F7931A', 'XBT'),
  c('eth', 'Ethereum', 'ETH', '#8A92F0'),
  c('usdc', 'USD Coin', 'USDC', '#4A90E2'),
  c('usdt', 'Tether', 'USDT', '#2FB38E'),
  c('sol', 'Solana', 'SOL', '#A56BFF'),
  c('xrp', 'XRP', 'XRP', '#9FB0C3'),
  c('bnb', 'BNB', 'BNB', '#F3BA2F'),
  c('trx', 'Tron', 'TRX', '#FF5C5C'),
  c('pol', 'Polygon', 'POL', '#9B6BF2'),
  c('ltc', 'Litecoin', 'LTC', '#8FA9D6'),
  c('ada', 'Cardano', 'ADA', '#5C8DFF'),
  c('doge', 'Dogecoin', 'DOGE', '#D4B24C', 'XDG'),
  c('eurc', 'Euro Coin', 'EURC', '#4A90E2'),
  c('link', 'Chainlink', 'LINK', '#5C8DFF'),
  c('avax', 'Avalanche', 'AVAX', '#FF6B6B'),
  c('ton', 'Toncoin', 'TON', '#4DB8FF'),
  c('xlm', 'Stellar', 'XLM', '#9FB0C3'),
  c('sui', 'Sui', 'SUI', '#6FB9FF'),
  c('dot', 'Polkadot', 'DOT', '#F2559D'),
  c('kas', 'Kaspa', 'KAS', '#5CD6C0'),
  c('hbar', 'Hedera', 'HBAR', '#9FB0C3'),
  c('near', 'NEAR', 'NEAR', '#5CD69B'),
  c('atom', 'Cosmos', 'ATOM', '#9A9FD6'),
  c('bch', 'Bitcoin Cash', 'BCH', '#6CC25A'),
];
const BY_KEY = new Map(COINS.map((x) => [x.key, x]));
export const coinInfo = (key) => BY_KEY.get(key) || { key, name: String(key).toUpperCase(), symbol: String(key).toUpperCase(), color: '#9FB0C3' };

const B58 = '[1-9A-HJ-NP-Za-km-z]';
/** The networks that can be followed. The order matters: a short Solana address could pass for another. */
export const NETS = [
  { key: 'evm', name: 'Ethereum', finds: 'ETH, USDC, USDT, POL and BNB', test: /^0x[0-9a-f]{40}$/i },
  { key: 'btc', name: 'Bitcoin', finds: 'BTC', test: new RegExp(`^(bc1[02-9ac-hj-np-z]{11,71}|BC1[02-9AC-HJ-NP-Z]{11,71}|[13]${B58}{25,34})$`) },
  { key: 'ltc', name: 'Litecoin', finds: 'LTC', test: new RegExp(`^(ltc1[02-9ac-hj-np-z]{11,71}|[LM]${B58}{26,33})$`) },
  { key: 'xrp', name: 'XRP', finds: 'XRP', test: new RegExp(`^r${B58}{24,34}$`) },
  { key: 'trx', name: 'Tron', finds: 'TRX and USDT', test: new RegExp(`^T${B58}{33}$`) },
  { key: 'sol', name: 'Solana', finds: 'SOL. Type the other coins you have there', test: new RegExp(`^${B58}{43,44}$`) },
];
export const netInfo = (key) => NETS.find((n) => n.key === key) || NETS[0];

/**
 * A seed phrase or a private key, even half typed. Words with spaces in between are never an address; 64
 * hex digits, or one of the usual forms of a private key, aren't either.
 */
export function looksSecret(text) {
  const t = text.trim();
  if (/^(?:\d+[.)]?\s*)?[a-z]{3,}(?:[\s,]+(?:\d+[.)]?\s*)?[a-z]{3,}){2,}/i.test(t)) return true;
  const one = t.replace(/\s/g, '');
  return /^(0x)?[0-9a-f]{64}$/i.test(one) || new RegExp(`^[5KL]${B58}{50,51}$`).test(one) || /^[a-z]prv/i.test(one) || new RegExp(`^${B58}{86,90}$`).test(one);
}

/** Pasted text → { net, address }, { error } in words, or null while there is nothing to say yet. */
export function readAddress(text) {
  // A payment link: "bitcoin:bc1…?amount=1", "ethereum:0x…@1".
  const address = text.replace(/\s/g, '').replace(/^[a-z]+:/i, '').replace(/[?@].*$/, '');
  if (!address) return null;
  const net = NETS.find((n) => n.test.test(address));
  if (net) return { net: net.key, address };
  if (/^[a-z]pub/i.test(address)) return { error: 'That is an XPUB, which shows your whole history. Copy the address in Receive instead.' };
  if (/^(addr1|D[5-9A-HJ-NP-U]|bitcoincash)/.test(address) || address.length > 24) return { error: 'The app can’t follow that kind of address. Type how much you have instead.' };
  return { error: 'That doesn’t look like an address. Copy it again from Receive.' };
}

/** "0xd8dA…6045", enough to recognise it. */
export const shortAddress = (a) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/** "0,05", "0.05" or "1.250,5" → a number above 0, or null. One separator alone is the decimal one. */
export function parseAmount(text) {
  const t = text.replace(/\s/g, '');
  if (!/^[\d.,]+$/.test(t)) return null;
  const at = Math.max(t.lastIndexOf(','), t.lastIndexOf('.'));
  const plain = at < 0 ? t : `${t.slice(0, at).replace(/[.,]/g, '')}.${t.slice(at + 1)}`;
  const n = Number(plain);
  return n > 0 && n <= 1e13 ? n : null;
}

/** "0.0512", "1,250.5": enough digits to be useful, without the 18 a blockchain keeps. */
export function amountText(n) {
  if (!n) return '0';
  const places = n >= 1000 ? 2 : n >= 1 ? 4 : Math.min(8, 4 - Math.floor(Math.log10(n)));
  const [whole, part = ''] = n.toFixed(places).split('.');
  const rest = part.replace(/0+$/, '');
  return `${whole.replace(/\B(?=(\d{3})+$)/g, ',')}${rest ? `.${rest}` : ''}`;
}

const r2 = (n) => Math.round(n * 100) / 100;
const good = (n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** How much of each coin a source has: { eth: 0.7 }. */
export function heldIn(source) {
  if (source.coin) return { [source.coin]: good(source.amount) };
  const sum = {};
  for (const coins of Object.values(source.held || {})) for (const [coin, n] of Object.entries(coins || {})) sum[coin] = (sum[coin] || 0) + good(n);
  return sum;
}

/** The coins you have, the biggest first: [{ coin, amount, price, value }]. A price not known yet is null. */
export function holdings(account) {
  const sum = {};
  for (const s of account?.sources || []) for (const [coin, n] of Object.entries(heldIn(s))) sum[coin] = (sum[coin] || 0) + n;
  return Object.entries(sum)
    .filter(([, amount]) => amount > 0)
    .map(([coin, amount]) => {
      const price = good(account.prices?.[coin]) || null;
      return { coin, amount, price, value: price ? r2(amount * price) : 0 };
    })
    .sort((a, b) => b.value - a.value || a.coin.localeCompare(b.coin));
}

const withValue = (account) => ({ ...account, value: r2(holdings(account).reduce((n, h) => n + h.value, 0)) });

/** The account with a source more. The same address, or the same typed coin, takes the place of the old one. */
export function withSource(account, source, prices) {
  const twin = (s) => (source.coin ? s.coin === source.coin : s.net === source.net && s.address?.toLowerCase() === source.address.toLowerCase());
  const old = account.sources.find(twin);
  const next = { ...source, id: old?.id || source.id };
  return withValue({
    ...account,
    prices: { ...account.prices, ...prices },
    sources: old ? account.sources.map((s) => (s === old ? next : s)) : [...account.sources, next],
  });
}

export const withoutSource = (account, id) => withValue({ ...account, sources: account.sources.filter((s) => s.id !== id) });

/** The account with what was just checked: { held: { [source id]: held }, prices }. What wasn't stays as it was. */
export const withChecked = (account, { held, prices }) =>
  withValue({
    ...account,
    prices: { ...account.prices, ...prices },
    sources: account.sources.map((s) => (held[s.id] ? { ...s, held: { ...s.held, ...held[s.id] } } : s)),
  });
