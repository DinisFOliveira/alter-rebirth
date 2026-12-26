import { useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { SeenContext } from './nav';

/** Reduce Motion: null until the phone says, then true or false. */
export function useStill() {
  const [still, setStill] = useState(/** @type {boolean | null} */ (null));
  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((v) => on && setStill(!!v));
    return () => {
      on = false;
    };
  }, []);
  return still;
}

/**
 * A clock from 0 to 1 every `ms`, over and over, that the phone runs by itself: drawings hang their glow on it with
 * interpolate(). It stops with its screen and on a page you don't see, and stands at 0 with Reduce Motion on.
 */
export function useSlowClock(ms, on = true) {
  const still = useStill();
  const seen = useContext(SeenContext);
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on || !seen || still !== false) return undefined;
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => {
      loop.stop();
      clock.setValue(0);
    };
  }, [clock, ms, on, seen, still]);
  return clock;
}

const STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** A smooth wave on a slow clock: `turns` times per round, starting at `phase` (0 to 1), between `lo` and `hi`. */
export const wave = (clock, lo, hi, turns = 1, phase = 0) =>
  clock.interpolate({
    inputRange: STEPS.map((s) => s / 8),
    outputRange: STEPS.map((s) => (lo + hi) / 2 + ((hi - lo) / 2) * Math.sin(Math.PI * 2 * ((s / 8) * turns + phase))),
  });
