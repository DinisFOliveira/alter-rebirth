import { useSyncExternalStore } from 'react';

/** How asking the leaderboard's server is going, from BoardSync to whoever shows it: { busy, error, code, refresh }. */
const IDLE = { busy: false, error: null, refresh: async () => {} };
let live = IDLE;
const listeners = new Set();

export function setBoardLive(next) {
  live = next || IDLE;
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useBoardLive = () => useSyncExternalStore(subscribe, () => live, () => IDLE);
