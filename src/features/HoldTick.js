import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { colors } from './theme';

const SIZE = 30;
const LINE = 3;
const R = (SIZE - LINE) / 2;
const AROUND = 2 * Math.PI * R;
/** How long to hold, in ms: enough not to happen by accident, short enough for twenty habits. */
const HOLD_MS = 450;

// In the browser, drops a native-only prop that Animated adds and React complains about.
const WebCircle = ({ collapsable, ...props }) => <Circle {...props} />;
const Ring = Animated.createAnimatedComponent(Platform.OS === 'web' ? WebCircle : Circle);

/**
 * The circle at the end of a habit. Holding it fills the ring, and once full the habit is ticked (or
 * unticked); letting go early empties it. With `hold` off, a tap does it. `part` (0 to 1) shows a
 * countdown on the ring. Screen readers use the habit's row instead.
 */
export default function HoldTick({ done, part = 0, hold, onTick, onShort }) {
  const [fill] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));
  const filled = useRef(false);
  // The time held is counted apart from the ring, so a slow moment can't lose the tick.
  const wait = useRef(null);
  useEffect(() => () => clearTimeout(wait.current), []);

  // A small bounce when the tick appears.
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current) {
      pop.setValue(0.7);
      Animated.spring(pop, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: false }).start();
    }
    was.current = done;
  }, [done, pop]);

  const press = () => {
    if (!hold) return;
    filled.current = false;
    Haptics.selectionAsync().catch(() => {});
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
    clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      filled.current = true;
      fill.stopAnimation();
      fill.setValue(0);
      onTick();
    }, HOLD_MS);
  };
  // Also when the finger slides off or the page starts to scroll.
  const release = () => {
    if (!hold || filled.current) return;
    clearTimeout(wait.current);
    Animated.timing(fill, { toValue: 0, duration: 160, useNativeDriver: false }).start();
  };

  return (
    <Pressable
      onPressIn={press}
      onPressOut={release}
      onPress={() => {
        if (!hold) onTick();
        else if (!filled.current) onShort?.();
      }}
      // Keeps a long hold from counting as anything else.
      onLongPress={() => {}}
      accessible={false}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={styles.area}
    >
      <Animated.View style={{ transform: [{ scale: Animated.multiply(pop, fill.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] })) }] }}>
        {done ? <Ionicons name="checkmark-circle" size={SIZE} color={colors.accent2} /> : null}
        <Svg width={SIZE} height={SIZE} style={done && styles.over}>
          {done ? null : <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={colors.muted} strokeOpacity={0.55} strokeWidth={LINE} />}
          {!done && part > 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={colors.accentText}
              strokeWidth={LINE}
              strokeDasharray={`${AROUND} ${AROUND}`}
              strokeDashoffset={AROUND * (1 - Math.min(1, part))}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ) : null}
          <Ring
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={done ? colors.muted : colors.accent2}
            strokeWidth={LINE + 1}
            strokeDasharray={`${AROUND} ${AROUND}`}
            strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [AROUND, 0] })}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Wider than it looks, so a thumb finds it.
  area: { width: 58, alignSelf: 'stretch', minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute' },
});
