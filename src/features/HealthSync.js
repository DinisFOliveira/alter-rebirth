import { useEffect, useRef } from 'react';
import { healthAvailable, onAppFront, syncHealth, useHealth } from './health';
import { useStore } from './store';

/** Keeps Apple Health and the app in step: when it opens, and a little after each change. Draws nothing. */
export default function HealthSync() {
  const { state, importHealth } = useStore();
  const { on } = useHealth();
  const latest = useRef(null);
  useEffect(() => {
    latest.current = state && { state, importHealth };
  });

  useEffect(() => {
    if (!healthAvailable()) return undefined;
    return onAppFront(() => latest.current && syncHealth(latest.current.state, latest.current.importHealth));
  }, []);

  useEffect(() => {
    if (!on || !state || !healthAvailable()) return undefined;
    const id = setTimeout(() => syncHealth(latest.current.state, latest.current.importHealth), 2000);
    return () => clearTimeout(id);
  }, [on, state]);
  return null;
}
