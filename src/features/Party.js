import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, numBold, pixelBold } from './theme';

/**
 * A few seconds of confetti for something you earned: a perfect day, a goal reached, a round number in
 * your wallet. celebrate({ key, emoji, title, sub }) from anywhere; each `key` only once while the app
 * is open, and two at once come one after the other. It never blocks a touch, and with Reduce Motion on
 * only the message shows.
 */
const PIECES = 44;
const FALL_MS = 2600;
const SHOW_MS = 3200;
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
  if (what) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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

function Party({ what: { emoji, title, sub }, onEnd }) {
  const { width, height } = useWindowDimensions();
  const [still, setStill] = useState(null); // Reduce Motion; null until the phone says
  const [fall] = useState(() => new Animated.Value(0));
  const [card] = useState(() => new Animated.Value(0));
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      color: COLORS[i % COLORS.length],
      from: rand(0.3, 0.7) * width,
      to: rand(-0.1, 1.1) * width,
      top: rand(0.05, 0.3) * height, // how high it is thrown
      turn: `${rand(-900, 900)}deg`,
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
    const native = Platform.OS !== 'web';
    Animated.timing(card, { toValue: 1, duration: still ? 1 : 420, easing: Easing.bezier(0.34, 1.56, 0.64, 1), useNativeDriver: native }).start();
    if (!still) Animated.timing(fall, { toValue: 1, duration: FALL_MS, easing: Easing.linear, useNativeDriver: native }).start();
    const t = setTimeout(() => {
      Animated.timing(card, { toValue: 0, duration: 260, useNativeDriver: native }).start(onEnd);
    }, SHOW_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  if (still === null) return null;
  const start = height * 0.42;
  return (
    <View pointerEvents="none" style={styles.fill}>
      {still
        ? null
        : pieces.map((p, i) => (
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
                    { translateX: fall.interpolate({ inputRange: [0, 0.35, 1], outputRange: [p.from, p.from + (p.to - p.from) * 0.7, p.to] }) },
                    // Thrown up fast, slowing at the top, then falling out of the screen.
                    { translateY: fall.interpolate({ inputRange: [0, 0.12, 0.25, 0.4, 0.7, 1], outputRange: [start, p.top + 60, p.top, p.top + 60, height * 0.55, height + 30] }) },
                    { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.turn] }) },
                  ],
                },
              ]}
            />
          ))}
      <Animated.View
        style={[styles.card, { top: height * 0.3, opacity: card, transform: [{ scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}
        accessibilityLiveRegion="assertive"
      >
        <Text style={styles.emoji}>{emoji}</Text>
        {/* Digits are hard to tell apart in the pixel font. */}
        <Text style={[styles.title, /\d/.test(title) && numBold]}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 60, overflow: 'hidden' },
  piece: { position: 'absolute', left: 0, top: 0 },
  card: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '84%',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 20,
    borderRadius: 24,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.gold,
  },
  emoji: { fontSize: 44 },
  title: { color: colors.text, fontSize: 24, marginTop: 6, textAlign: 'center', ...pixelBold },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 4, textAlign: 'center' },
});
