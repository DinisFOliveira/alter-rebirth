// What makes an alter look alive, whatever it is drawn with: breathing, blinking, sparks, and a hop when touched.
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SeenContext } from './nav';

const native = Platform.OS !== 'web';

// Reduce Motion, asked once for every alter in the app.
let still = false;
let asked = false;
const listeners = new Set();
const setStill = (v) => {
  still = !!v;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  if (!asked) {
    asked = true;
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
  }
  return () => listeners.delete(l);
};

/** Whether to stand still: the phone asks for less motion, or it is on a page you don't see. */
export function useStill() {
  const seen = useContext(SeenContext);
  return useSyncExternalStore(subscribe, () => still, () => false) || !seen;
}

/**
 * How big what burns around an alter is, next to what `power` asks for: when it grows it goes past it for a moment, so the
 * habit you ticked is seen in it, and it falls quietly.
 */
export function useFlare(power, alive) {
  const [grow] = useState(() => new Animated.Value(alive ? 0 : 1));
  const had = useRef(0);
  useEffect(() => {
    const was = had.current;
    had.current = power;
    if (!alive || !(power > 0)) {
      grow.setValue(1);
      return;
    }
    if (was === power) return;
    grow.setValue(Math.min(1.25, was / power));
    if (power > was) Animated.spring(grow, { toValue: 1, friction: 4, tension: 34, useNativeDriver: native }).start();
    else Animated.timing(grow, { toValue: 1, duration: 500, useNativeDriver: native }).start();
  }, [alive, power, grow]);
  return grow;
}

const BLINK_MS = 11000;
// Two blinks in eleven seconds, the second one double: how shut the eyes are, from 0 to 1.
export const BLINKS = { inputRange: [0, 0.3, 0.306, 0.316, 0.324, 0.78, 0.786, 0.794, 0.8, 0.812, 0.818, 0.826, 0.832, 1], outputRange: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0] };
// Each group of sparks goes up and fades, then starts again from below, unseen. At rest both show.
export const DRIFTS = [
  { at: [0, 0.45, 0.46, 1], y: [0, -9, 9, 0], o: [0.95, 0, 0, 0.95] },
  { at: [0, 0.25, 0.26, 0.75, 1], y: [-4, -9, 9, 1, -4], o: [0.6, 0, 0, 1, 0.6] },
];

/** From one value to another as `value` goes from 0 to 1. */
export const go = (value, outputRange) => value.interpolate({ inputRange: [0, 1], outputRange });

/** What the face shows. Asleep at bedtime and at level 1, half awake at 2; from 3 on it follows the mood, and at 10 it always shines. */
export function lookOf(lv, mood) {
  if (lv === 1 || mood === 'asleep') return 'asleep';
  if (mood === 'tired') return 'tired';
  if (lv === 2) return 'half';
  if (mood === 'fire') return 'fire';
  return mood === 'proud' || lv === 10 ? 'proud' : 'calm';
}

/**
 * The values that move an alter (`a`), looping while `animated` and unless the phone asks for less motion, and what a
 * touch does (`onTouch` too). `asleep`: it breathes slowly.
 */
export function useLife(animated, asleep = false, onTouch) {
  const reduced = useStill();
  const alive = animated && !reduced;
  const [a] = useState(() => ({
    breathe: new Animated.Value(0),
    turn: new Animated.Value(0),
    blink: new Animated.Value(0),
    drift: new Animated.Value(0),
    hop: new Animated.Value(0),
    flash: new Animated.Value(0),
  }));

  useEffect(() => {
    if (!alive) return undefined;
    const sine = (toValue) => Animated.timing(a.breathe, { toValue, duration: asleep ? 3600 : 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: native });
    const round = (value, duration) => Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native });
    const loops = [Animated.sequence([sine(1), sine(0)]), round(a.turn, 140000), round(a.blink, BLINK_MS), round(a.drift, 6400)].map((x) => Animated.loop(x));
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
      // Back to the pose it is drawn in: never stopped half way through a blink.
      Object.values(a).forEach((v) => v.setValue(0));
    };
  }, [alive, asleep, a]);

  const touch = () => {
    onTouch?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const to = (value, toValue, duration, easing) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: native });
    a.flash.setValue(0);
    a.hop.setValue(0);
    Animated.sequence([to(a.flash, 1, 120, Easing.out(Easing.quad)), to(a.flash, 0, 620, Easing.out(Easing.quad))]).start();
    if (!reduced) Animated.sequence([to(a.hop, 1, 170, Easing.out(Easing.quad)), Animated.spring(a.hop, { toValue: 0, friction: 4, tension: 90, useNativeDriver: native })]).start();
  };
  return { a, touch };
}
