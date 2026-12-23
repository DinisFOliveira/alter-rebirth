import { useSyncExternalStore } from 'react';

/** The rest between sets, shared by Train with the Lock Screen countdown (LiveTimer.ios.js). Never saved. */
let rest = null; // { from, endsAt, next: { name, set, of } }
const listeners = new Set();

export function setLiveRest(value) {
  rest = value;
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useLiveRest = () => useSyncExternalStore(subscribe, () => rest, () => null);
