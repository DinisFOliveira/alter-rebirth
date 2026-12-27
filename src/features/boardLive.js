import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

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

export const LOOK_AGAIN = 30 * 1000;

/**
 * With the leaderboard open it asks at once, and again every half a minute: a friend who just joined or trained shows up
 * while you look. After an error it waits until you open it again. `off`: the sample group, which has no server.
 */
export function useBoardOpen(live, off) {
  const latest = useRef(live);
  useEffect(() => {
    latest.current = live;
  });
  useEffect(() => {
    if (off) return undefined;
    const ask = () => AppState.currentState === 'active' && !latest.current.busy && latest.current.refresh();
    ask();
    const timer = setInterval(() => !latest.current.error && ask(), LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [off]);
}
