import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, num } from './theme';

const ROW = 40;
const SEEN = 5; // rows in sight, the chosen one in the middle
const REST = 140; // ms without moving before it counts as stopped
const FADE = [1, 0.5, 0.22];

/**
 * A wheel to pick one of `values`, like the iPhone's own: spin it, or tap one in sight. `onChange` once it stops, or with
 * every row that goes by when `live`.
 */
export default function Wheel({ values, value, textOf, onChange, live, label }) {
  const [first] = useState(() => Math.max(0, values.indexOf(value)));
  const [at, setAt] = useState(first);
  const list = useRef(null);
  const now = useRef(first);
  const wait = useRef(null);
  const report = useRef(null);
  useEffect(() => {
    report.current = () => values[now.current] !== value && onChange(values[now.current]);
  });
  // Closed while it was still turning: what it was on counts.
  useEffect(
    () => () => {
      clearTimeout(wait.current);
      report.current();
    },
    []
  );

  const go = (i) => list.current?.scrollTo({ y: i * ROW, animated: true });
  const onScroll = (e) => {
    const { y } = e.nativeEvent.contentOffset;
    const i = Math.min(values.length - 1, Math.max(0, Math.round(y / ROW)));
    if (i !== now.current) {
      now.current = i;
      setAt(i);
      Haptics.selectionAsync().catch(() => {});
      if (live) onChange(values[i]);
    }
    clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      // The browser can stop between two rows; the iPhone doesn't, and there it could be a finger holding still.
      if (Platform.OS === 'web' && Math.abs(y - i * ROW) > 1) go(i);
      report.current();
    }, REST);
  };
  const step = (by) => {
    const i = Math.min(values.length - 1, Math.max(0, now.current + by));
    go(i);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: textOf(values[at]) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={styles.wheel}
    >
      <View pointerEvents="none" style={styles.band} />
      <ScrollView
        ref={list}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: first * ROW }}
        // contentOffset does nothing in the browser.
        onLayout={() => list.current?.scrollTo({ y: now.current * ROW, animated: false })}
        contentContainerStyle={{ paddingVertical: ROW * ((SEEN - 1) / 2) }}
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        {values.map((v, i) => (
          <Pressable key={v} onPress={() => go(i)} style={styles.row}>
            <Text style={[styles.text, { opacity: FADE[Math.abs(i - at)] ?? 0.12 }]} maxFontSizeMultiplier={1.3}>
              {textOf(v)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { height: ROW * SEEN },
  band: { position: 'absolute', left: 0, right: 0, top: ROW * ((SEEN - 1) / 2), height: ROW, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.text, fontSize: 20, fontWeight: '600', ...num },
});
