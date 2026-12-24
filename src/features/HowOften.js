import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { everyText } from './habitWeek';
import { colors, MIN_TAP, num } from './theme';

/** How often a habit asks for: every day, or 1 to 6 times a week. `core`: a core habit decides every day, so it stays there. */
export default function HowOften({ times, onChange, core = false, style }) {
  const step = (by, icon, label) => {
    const off = times + by < 1 || times + by > 7;
    return (
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onChange(times + by);
        }}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.step, off && { opacity: 0.3 }]}
      >
        <Ionicons name={icon} size={20} color={colors.accentText} />
      </Pressable>
    );
  };
  return (
    <View style={[styles.row, style]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.text}>How often</Text>
        {core ? <Text style={styles.small}>Core habits are for every day</Text> : null}
      </View>
      {core ? null : step(-1, 'remove', 'Fewer times a week')}
      <Text style={[styles.text, styles.value]} accessibilityLiveRegion="polite">
        {everyText(times)}
      </Text>
      {core ? null : step(1, 'add', 'More times a week')}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP },
  step: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.text, fontSize: 17, fontWeight: '600' },
  value: { minWidth: 96, textAlign: 'center', ...num },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
