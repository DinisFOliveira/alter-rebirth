import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Something the app asks for by itself: now if what it has is older than `fresh`, and again when you come back to the
 * app. Never while iOS runs it out of sight, when the keys may be locked away. `at`: when it was last updated; without
 * it nothing is asked. `load` can return a note. { busy, error, code, note, refresh }.
 */
export function useLive(at, fresh, load) {
  const [last, setLast] = useState(/** @type {{ busy: boolean, error: string | null, code?: string, at?: number, note?: string | null }} */ ({ busy: false, error: null }));
  const refresh = async () => {
    setLast({ busy: true, error: null });
    try {
      setLast({ busy: false, error: null, note: await load() });
    } catch (e) {
      setLast({ busy: false, error: e.message, code: e.code, at });
    }
  };
  // `load` as it is when it asks, not as it was at the last answer: what you did since then goes along.
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    if (!at) return undefined;
    // An answer from the future came while the clock was wrong: it isn't fresh either.
    const check = () => AppState.currentState === 'active' && Math.abs(Date.now() - at) > fresh && latest.current();
    check();
    const sub = AppState.addEventListener('change', check);
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  // What went wrong is old news once there are newer numbers, like after connecting again with a new key.
  return { ...(last.error && last.at !== at ? { busy: last.busy, error: null } : last), refresh };
}
