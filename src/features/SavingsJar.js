import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from './theme';

const W = 74;
const H = 92;
const COLS = 5;
const ROWS = 7;
const COIN = { w: 9.2, h: 7.2, gap: 1.5 };
const LEFT = (W - (COLS * COIN.w + (COLS - 1) * COIN.gap)) / 2;

/** Coins in the jar: at least one once there is something in it, and the last one only when it is full. */
export function coinsFor(saved, target) {
  const all = COLS * ROWS;
  if (!(saved > 0) || !(target > 0)) return 0;
  if (saved >= target) return all;
  return Math.max(1, Math.min(all - 1, Math.floor((saved / target) * all)));
}

/** A coin, which falls into place when it is new. */
function Coin({ i, drop }) {
  const [fall] = useState(() => new Animated.Value(drop == null ? 1 : 0));
  useEffect(() => {
    if (drop == null) return;
    Animated.timing(fall, { toValue: 1, duration: 420, delay: drop * 55, easing: Easing.bounce, useNativeDriver: true }).start();
  }, [fall, drop]);
  const row = Math.floor(i / COLS);
  const bottom = 8 + row * (COIN.h + COIN.gap);
  return (
    <Animated.View
      style={[
        styles.coin,
        {
          left: LEFT + (i % COLS) * (COIN.w + COIN.gap),
          bottom,
          backgroundColor: (i * 7) % 3 ? colors.gold : '#E0A21F',
          opacity: fall.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-(H - bottom - 14), 0] }) }],
        },
      ]}
    />
  );
}

/** A jar that fills up with coins as a savings goal gets closer. Full, it gets a golden lid. */
export default function SavingsJar({ saved, target }) {
  const coins = coinsFor(saved, target);
  const full = coins === COLS * ROWS;
  // The coins that were there when the jar appeared are just there; later ones fall in, one after the other.
  const [first] = useState(coins);
  const [had, setHad] = useState({ now: coins, before: coins });
  if (had.now !== coins) setHad({ now: coins, before: had.now });
  const glass = full ? colors.gold : '#6F7FA8';
  return (
    <View style={styles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Path d={`M12 14 H${W - 12} V20 L${W - 5} 30 V${H - 14} Q${W - 5} ${H - 3} ${W - 16} ${H - 3} H16 Q5 ${H - 3} 5 ${H - 14} V30 L12 20 Z`} fill="#1B1B2B" stroke={glass} strokeWidth={2} strokeLinejoin="round" />
        <Rect x={9} y={5} width={W - 18} height={9} rx={3} fill={full ? colors.gold : '#3A3A55'} />
      </Svg>
      {Array.from({ length: coins }, (_, i) => (
        <Coin key={i} i={i} drop={i >= first && i >= had.before ? i - had.before : null} />
      ))}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M12 34 V${H - 20}`} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: W, height: H },
  coin: { position: 'absolute', width: COIN.w, height: COIN.h, borderRadius: 2 },
});
