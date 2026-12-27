import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** The shut eyes of a pictured alter, on its sheet of 1024: a soft curve where each eye was. */
// The left one of a shadow, from the middle of its eye: a fine line, thicker in the middle, with four lashes.
const SHUT = [
  ['M', -39.6, -5.8], ['C', -30, 3, -17, 10.5, 2, 10.6], ['C', 14, 10.7, 24, 7.5, 34.7, 9.3], ['C', 24, 10.6, 14, 14.7, 0, 14.7], ['C', -18, 14.7, -31, 5.5, -39.6, -5.8], ['Z'],
  ['M', -27.5, 4.5], ['L', -35.6, 8], ['L', -24.5, 8], ['Z'],
  ['M', -21, 9], ['L', -26, 13], ['L', -17.5, 11.5], ['Z'],
  ['M', -13, 12], ['L', -15.5, 16], ['L', -9.5, 13.5], ['Z'],
  ['M', -6, 13.5], ['L', -8, 18], ['L', -2.5, 14], ['Z'],
];
const APART = 155; // how far from each other the eyes were where it was drawn

/** The shut eyes of a shadow, to be filled. */
export const lashesOf = (pupils) => {
  const k = Math.abs(pupils[1][0] - pupils[0][0]) / APART;
  const eye = ([x, y], side) => SHUT.map(([c, ...at]) => c + at.map((n, i) => (i % 2 ? y + n * k : x + n * k * side).toFixed(1)).join(' ')).join('');
  return eye(pupils[0], 1) + eye(pupils[1], -1);
};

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
