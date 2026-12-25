import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useStill } from './slowClock';
import { accentStyles, colors } from './theme';

const SCAN_MS = 1100;

/** A dark body that gets its colours from the feet up, once. */
export default function BodyScan({ dark, children }) {
  const [height, setHeight] = useState(0);
  const [clock] = useState(() => new Animated.Value(0));
  const still = useStill();
  useEffect(() => {
    if (still == null || !height) return undefined;
    if (still) {
      clock.setValue(1);
      return undefined;
    }
    const run = Animated.timing(clock, { toValue: 1, duration: SCAN_MS, delay: 150, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [clock, still, height]);
  const go = (from, to) => clock.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View pointerEvents="none">{dark}</View>
      {height ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', transform: [{ translateY: go(height, 0) }] }]}>
            <Animated.View style={{ transform: [{ translateY: go(-height, 0) }] }}>{children}</Animated.View>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.beam, { opacity: clock.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 0.9, 0.9, 0] }), transform: [{ translateY: go(height, 0) }] }]} />
        </>
      ) : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  beam: { position: 'absolute', left: 6, right: 6, top: -1, height: 2, borderRadius: 1, backgroundColor: colors.accentText },
}));
