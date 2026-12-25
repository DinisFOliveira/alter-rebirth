import { KEY_FRESH } from './accountKey';
import { checkWallet, CRYPTO_FRESH } from './crypto';
import { refreshKraken } from './kraken';
import { useStore } from './store';
import { refreshT212 } from './t212';
import { useLive } from './useLive';

/** Keeps the accounts that update by themselves fresh: when the app opens, and when you come back to it. By kind, see useLive. */
export function useWalletLive() {
  const { state, syncKeyed, syncCoins } = useStore();
  const { accounts } = state.money;
  const tangem = accounts.find((a) => a.kind === 'tangem');
  // Made-up ones (see demo.js) have no key to ask with.
  const since = (kind) => accounts.find((a) => a.kind === kind && !a.sample)?.at;
  return {
    t212: useLive(since('t212'), KEY_FRESH, async () => syncKeyed('t212', await refreshT212())),
    kraken: useLive(since('kraken'), KEY_FRESH, async () => syncKeyed('kraken', await refreshKraken())),
    tangem: useLive(tangem?.at, CRYPTO_FRESH, async () => {
      const now = await checkWallet(tangem);
      syncCoins(now);
      return now.missed.length ? `No answer about ${now.missed.join(', ')}: that part is from before.` : null;
    }),
  };
}
