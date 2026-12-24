import { useEffect, useRef } from 'react';
import { dayKey } from './dates';
import { healthAvailable, offerHealth, onAppFront, onWorkout, syncHealth, useHealth } from './health';
import { handmade } from './healthData';
import { useStore } from './store';

/** Made-up data (see demo.js) never goes to anybody's Health. */
const mayUse = (state) => !!state && !state.demo && healthAvailable();

/** Keeps Apple Health and the app in step: when it opens, and a little after each change. Draws nothing. */
export default function HealthSync() {
  const { state, importHealth } = useStore();
  const { on } = useHealth();
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { state, importHealth };
  });

  useEffect(() => {
    if (!healthAvailable()) return undefined;
    return onAppFront(() => mayUse(latest.current.state) && syncHealth(latest.current.state, latest.current.importHealth));
  }, []);

  useEffect(() => {
    if (!on || !mayUse(state)) return undefined;
    const id = setTimeout(() => syncHealth(latest.current.state, latest.current.importHealth), 2000);
    return () => clearTimeout(id);
  }, [on, state]);

  // The phone is often open on the workout when you end it on the watch: it doesn't wait for the next time you open the app.
  useEffect(() => {
    if (!on) return undefined;
    return onWorkout(() => mayUse(latest.current.state) && syncHealth(latest.current.state, latest.current.importHealth));
  }, [on]);

  // The moment to offer it: right after you did by hand something it does by itself.
  const before = useRef(null);
  useEffect(() => {
    const was = before.current;
    before.current = state;
    if (on || !was || !mayUse(state)) return;
    const offer = handmade(was, state, dayKey());
    if (offer) setTimeout(() => offerHealth(offer), 3000); // after the XP it earned
  }, [on, state]);
  return null;
}
