import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** The shut eyes of a pictured alter, on its sheet of 1024: a soft curve where each eye was. */
export const lidsOf = (pupils) => pupils.map(([x, y]) => `M${x - 30} ${y - 5} Q${x} ${y + 19} ${x + 30} ${y - 5}`).join(' ');

// Three of them going up from the head, on a sheet of 200: [x, y, size].
const ZS = [[134, 58, 9], [147, 42, 12], [163, 22, 16]];

/** What an alter breathes out while it sleeps. `drift` is the loop of its sparks (see useLife); at rest, all three show. */
export function Zzz({ drift, size, color }) {
  const u = size / 200;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {ZS.map(([x, y, z], i) => {
        const peak = 0.25 + i * 0.25;
        const wave = (low, high) => drift.interpolate({ inputRange: [0, peak - 0.2, peak, peak + 0.2, 1], outputRange: [low, low, high, low, low] });
        return (
          <Animated.View key={i} style={{ position: 'absolute', left: x * u, top: y * u, opacity: wave(0.45, 1), transform: [{ translateY: wave(0, -4 * u) }] }}>
            <Svg width={z * u} height={z * u} viewBox="0 0 10 10">
              <Path d="M1.5 1.8 H8.5 L1.5 8.2 H8.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}
