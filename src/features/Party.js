import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors } from './theme';
import { showWin, winMs } from './toast';

/**
 * A few seconds of confetti for something you earned: a perfect day, a goal reached, a round number in your wallet.
 * celebrate({ key, text }) from anywhere; each `key` only once while the app is open, and two at once come one after the
 * other. There is no card: `text` is one line above the tab bar, for what the screen doesn't already say. It never blocks a
 * touch, and with Reduce Motion on only the line shows.
 */
const PIECES = 50;
const FALL_MS = 3000;
const COLORS = [colors.accent2, colors.accentText, colors.gold, colors.fire, colors.danger, '#B57CFF'];

let party = null;
const waiting = [];
const seen = new Set();
const listeners = new Set();
const set = (next) => {
  party = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function celebrate(what) {
  if (seen.has(what.key)) return;
  seen.add(what.key);
  if (party) waiting.push(what);
  else start(what);
}

function start(what) {
  if (what) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (what.text) showWin(what.text);
  }
  set(what);
}

/** Is there a party on? Something that can wait for its end asks here. */
export const usePartyOn = () => useSyncExternalStore(subscribe, () => !!party, () => false);

/** Rendered once, in app/index.tsx. */
export default function PartyHost() {
  const now = useSyncExternalStore(subscribe, () => party, () => null);
  return now ? <Party key={now.key} what={now} onEnd={() => party === now && start(waiting.shift() ?? null)} /> : null;
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);

const STEPS = Array.from({ length: 16 }, (_, i) => i / 15);

/**
 * The way of one piece, from 0 to 1 of the time: thrown up fast from the middle, then down at a pace of its own, swaying.
 * Paper doesn't gather speed for long, so after a moment it falls evenly, and no two reach the ground together.
 */
function flight(width, height) {
  const from = rand(0.4, 0.6) * width;
  const to = rand(-0.15, 1.15) * width;
  const start = height * 0.42;
  const top = rand(0.02, 0.32) * height;
  const peak = rand(0.14, 0.26);
  const pace = rand(0.75, 1.7) * height;
  const [sway, waves, phase] = [rand(6, 16), rand(8, 15), rand(0, 6)];
  const y = (t) => {
    if (t < peak) return start + (top - start) * (1 - (1 - t / peak) ** 2);
    const since = t - peak;
    return top + pace * (since - 0.12 * (1 - Math.exp(-since / 0.12)));
  };
  const x = (t) => from + (to - from) * (1 - Math.exp(-4 * t)) + sway * t * Math.sin(phase + waves * t);
  return { xs: STEPS.map(x), ys: STEPS.map(y) };
}

function Party({ what: { text = '' }, onEnd }) {
  const { width, height } = useWindowDimensions();
  const [still, setStill] = useState(null); // Reduce Motion; null until the phone says
  const [fall] = useState(() => new Animated.Value(0));
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      color: COLORS[i % COLORS.length],
      ...flight(width, height),
      turn: `${rand(-720, 720)}deg`,
      tumble: `${rand(500, 1500)}deg`, // over itself, like paper
      wide: rand(6, 11),
      tall: rand(9, 16),
      round: i % 5 === 0,
    }))
  );

  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((v) => on && setStill(!!v));
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    if (still === null) return undefined;
    if (!still) Animated.timing(fall, { toValue: 1, duration: FALL_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }).start();
    const t = setTimeout(onEnd, text ? winMs(text) : FALL_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  if (still !== false) return null;
  return (
    <View pointerEvents="none" style={styles.fill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              width: p.wide,
              height: p.round ? p.wide : p.tall,
              borderRadius: p.round ? p.wide : 2,
              backgroundColor: p.color,
              opacity: fall.interpolate({ inputRange: [0, 0.02, 0.85, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: fall.interpolate({ inputRange: STEPS, outputRange: p.xs }) },
                { translateY: fall.interpolate({ inputRange: STEPS, outputRange: p.ys }) },
                { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.turn] }) },
                { rotateX: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.tumble] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 60, overflow: 'hidden' },
  piece: { position: 'absolute', left: 0, top: 0 },
});
