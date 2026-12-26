import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import { eur } from './money';
import { randomOf } from './gardenArt';
import { useStill } from './slowClock';
import { colors } from './theme';

const native = Platform.OS !== 'web';
const MOST = 7;
const APART = 190; // ms between one number and the next
const LASTS = 1500;
const RISE = 118;

const WIDE = 150;
const FONT = Platform.OS === 'ios' ? 'System' : 'sans-serif';

/** An amount in parts, one for each number that comes up: about `step` each, never more than a few, and together exactly the amount. */
export function partsOf(amount, step) {
  const cents = Math.round(amount * 100);
  if (cents <= 0) return [];
  const n = Math.max(1, Math.min(MOST, cents, Math.round(cents / Math.max(1, Math.round(step * 100)))));
  // Whole euros where there are any: they are read in the blink they last.
  const each = Math.floor(cents / n / 100) * 100 || Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (i < n - 1 ? each : cents - each * (n - 1)) / 100);
}

function Hit({ text, x, size, delay }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: LASTS, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v, delay]);
  const at = (inputRange, outputRange) => v.interpolate({ inputRange, outputRange });
  return (
    <Animated.View
      style={[
        styles.hit,
        { opacity: at([0, 0.04, 0.62, 1], [0, 1, 1, 0]), transform: [{ translateX: x }, { translateY: at([0, 1], [0, -RISE]) }, { scale: at([0, 0.12, 0.24, 1], [0.4, 1.35, 1, 0.92]) }] },
      ]}
    >
      {/* A dark edge all round, so it reads over anything it goes past. */}
      <Svg width={WIDE} height={size * 1.4}>
        {[{ stroke: '#14100A', strokeWidth: size / 5, strokeLinejoin: 'round' }, {}].map((edge, i) => (
          <SvgText key={i} x={WIDE / 2} y={size * 1.05} textAnchor="middle" fontSize={size} fontWeight="900" fontFamily={FONT} fill={colors.gold} {...edge}>
            {text}
          </SvgText>
        ))}
      </Svg>
    </Animated.View>
  );
}

/**
 * Money kept, coming up like the damage in a game: "+€2", "+€2", "+€2", one after the other out of the number under it.
 * It lies over the place it is put in and takes no touches. `onDone` once the last one is gone. With Reduce Motion it
 * only says it is done.
 */
export default function MoneyPop({ amount, step, big = false, seed = 'pop', onDone }) {
  const still = useStill();
  const [hits] = useState(() => {
    const random = randomOf(seed);
    return partsOf(amount, step).map((part, i, all) => ({ text: `+${eur(part)}`, x: Math.round((random() - 0.5) * (all.length > 1 ? 76 : 0)), size: (big ? 30 : 19) + Math.round(random() * 7), delay: i * APART }));
  });
  const wait = still ? 0 : (hits.length - 1) * APART + LASTS;
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), wait);
    return () => clearTimeout(t);
    // Once for each time it is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (still) return null;
  return (
    <View style={styles.box} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {hits.map((h, i) => (
        <Hit key={i} {...h} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0, bottom: '60%', alignItems: 'center' },
  hit: { position: 'absolute', bottom: 0, width: WIDE },
});
