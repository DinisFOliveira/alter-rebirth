/**
 * Asks the public blockchains what an address holds, and Kraken for the prices in euros. Only questions: no
 * account, no key, nothing that could move a coin. The address goes to the service of its own network
 * (below) and nowhere else.
 */
import { coinInfo, heldIn } from './cryptoData';

const TIMEOUT = 15000;
/** Opening the app again sooner than this keeps the last numbers. */
export const CRYPTO_FRESH = 15 * 60 * 1000;

const node = (name) => `https://${name}-rpc.publicnode.com`;
// One Ethereum address is the same on all of these. Coins: [key, contract, decimals].
const EVM = [
  { key: 'ethereum', url: node('ethereum'), coin: 'eth', tokens: [['usdc', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', 6], ['usdt', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 6]] },
  { key: 'base', url: node('base'), coin: 'eth', tokens: [['usdc', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 6]] },
  { key: 'arbitrum', url: node('arbitrum-one'), coin: 'eth', tokens: [['usdc', '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', 6], ['usdt', '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', 6]] },
  { key: 'optimism', url: node('optimism'), coin: 'eth', tokens: [['usdc', '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', 6], ['usdt', '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', 6]] },
  { key: 'polygon', url: node('polygon-bor'), coin: 'pol', tokens: [['usdc', '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', 6], ['usdt', '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', 6]] },
  { key: 'bnb', url: node('bsc'), coin: 'bnb', tokens: [['usdc', '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', 18], ['usdt', '0x55d398326f99059fF775485246999027B3197955', 18]] },
];
const TRON_USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

async function ask(url, body) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      signal: stop.signal,
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : null),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** A number of the smallest units → coins. Anything that isn't a number is no answer, never a 0. */
function units(value, decimals) {
  const n = value === '' || value === '0x' || value == null ? NaN : Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error('unreadable');
  return n / 10 ** decimals;
}

async function evm(net, address) {
  const data = `0x70a08231${address.slice(2).toLowerCase().padStart(64, '0')}`; // balanceOf(address)
  const calls = [['eth_getBalance', [address, 'latest']], ...net.tokens.map(([, to]) => ['eth_call', [{ to, data }, 'latest']])];
  const out = await ask(net.url, calls.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params })));
  const result = (id) => (Array.isArray(out) ? out : []).find((x) => x.id === id)?.result;
  return Object.fromEntries([[net.coin, units(result(0), 18)], ...net.tokens.map(([coin, , decimals], i) => [coin, units(result(i + 1), decimals)])]);
}

const esplora = (host, coin) => async (address) => {
  const { chain_stats: sure, mempool_stats: soon } = await ask(`https://${host}/api/address/${address}`);
  // What is still on its way counts too, like in the wallet's own app.
  return { [coin]: units(sure.funded_txo_sum - sure.spent_txo_sum + (soon?.funded_txo_sum || 0) - (soon?.spent_txo_sum || 0), 8) };
};

/** Each network's own questions: { [name of the place]: (address) => { coin: amount } }. */
const PLACES = {
  evm: Object.fromEntries(EVM.map((net) => [net.key, (address) => evm(net, address)])),
  btc: { bitcoin: esplora('mempool.space', 'btc') },
  ltc: { litecoin: esplora('litecoinspace.org', 'ltc') },
  sol: {
    solana: async (address) => ({ sol: units((await ask(node('solana'), { jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] })).result?.value, 9) }),
  },
  xrp: {
    xrp: async (address) => {
      const { result } = await ask('https://xrplcluster.com', { method: 'account_info', params: [{ account: address, ledger_index: 'validated' }] });
      // An address nobody sent anything to yet isn't on the ledger.
      return { xrp: result?.error === 'actNotFound' ? 0 : units(result?.account_data?.Balance, 6) };
    },
  },
  trx: {
    tron: async (address) => {
      const { success, data } = await ask(`https://api.trongrid.io/v1/accounts/${address}`);
      if (!success || !Array.isArray(data)) throw new Error('unreadable');
      const usdt = (data[0]?.trc20 || []).find((t) => t[TRON_USDT])?.[TRON_USDT];
      return { trx: units(data[0]?.balance || 0, 6), usdt: units(usdt || 0, 6) };
    },
  },
};

export const placesOf = (net) => Object.keys(PLACES[net] || {});

const offline = () => new Error('No answer. Check your connection and try again.');

/** What an address holds now: { held: { [place]: { coin: amount } }, missed: [place] }. Throws if nobody answers. */
export async function checkAddress(net, address) {
  const places = Object.entries(PLACES[net] || {});
  const held = {};
  const missed = [];
  await Promise.all(
    places.map(async ([place, look]) => {
      try {
        // Free services drop a question now and then: ask twice before giving up.
        held[place] = await look(address).catch(() => new Promise((ok) => setTimeout(ok, 700)).then(() => look(address)));
      } catch {
        missed.push(place);
      }
    })
  );
  if (!Object.keys(held).length) throw offline();
  return { held, missed };
}

/** Prices in euros for these coins: { btc: 43822.4 }. Throws if Kraken doesn't answer. */
export async function checkPrices(coins) {
  const wanted = [...new Set(coins)].map(coinInfo).filter((x) => x.kraken);
  if (!wanted.length) return {};
  let out;
  try {
    out = await ask(`https://api.kraken.com/0/public/Ticker?pair=${wanted.map((x) => `${x.kraken}EUR`).join(',')}`);
  } catch {
    throw offline();
  }
  const prices = {};
  for (const { key, kraken } of wanted) {
    // The oldest coins have names of their own in the answer: XXBTZEUR.
    const price = Number((out.result?.[`${kraken}EUR`] || out.result?.[`X${kraken}ZEUR`])?.c?.[0]);
    if (price > 0) prices[key] = price;
  }
  if (!Object.keys(prices).length) throw offline();
  return prices;
}

/**
 * Everything in the wallet now, ready for withChecked(): { held, prices, missed }. `missed` says in words what
 * kept its last number. Throws if nothing could be checked.
 */
export async function checkWallet(account) {
  const held = {};
  const late = new Set();
  const followed = account.sources.filter((s) => s.net);
  await Promise.all(
    followed.map(async (s) => {
      try {
        const now = await checkAddress(s.net, s.address);
        held[s.id] = now.held;
        now.missed.forEach((place) => late.add(place));
      } catch {
        placesOf(s.net).forEach((place) => late.add(place));
      }
    })
  );
  const has = account.sources.flatMap((s) => Object.entries(heldIn({ ...s, held: { ...s.held, ...held[s.id] } })).filter(([, n]) => n > 0).map(([coin]) => coin));
  const prices = await checkPrices(has).catch(() => null);
  if (!prices && !Object.keys(held).length) throw offline();
  if (!prices) late.add('the prices');
  return { held, prices: prices || {}, missed: [...late] };
}
