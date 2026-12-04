/**
 * One clock for the whole app. It ticks at the start of every minute and when the app comes back to
 * the front (iOS keeps it in memory for hours), so greetings, warnings and "today" never go stale.
 * Read the time with useNow() and pass it on (dayKey(now), now.getHours()): calling new Date() or
 * dayKey() during render gets cached by the React Compiler and stops updating.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';

const MINUTE = 60 * 1000;
const NowContext = createContext(null);

export function NowProvider({ children }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    let interval;
    const first = setTimeout(() => {
      tick();
      interval = setInterval(tick, MINUTE);
    }, MINUTE - (Date.now() % MINUTE));
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') tick();
    });
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      sub.remove();
    };
  }, []);
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>;
}

/**
 * The current time, refreshed every minute.
 * @returns {Date}
 */
export function useNow() {
  const now = useContext(NowContext);
  if (!now) throw new Error('useNow must be used inside NowProvider');
  return now;
}
