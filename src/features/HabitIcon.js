import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { STATS } from './alter';
import { HABIT_ICONS, iconIn } from './habitIcons';
import { useStore } from './store';

/**
 * A habit's icon in the colour of the attribute it trains, on a faint tile of the same colour. An emoji
 * without an icon of its own shows as it is. `part` is the half of a habit done twice a day. The other habits
 * matter too: two of them never show the same icon.
 */
export default function HabitIcon({ habit, part, size = 38, style }) {
  const { state } = useStore();
  const { color } = STATS[habit.stat] || STATS.discipline;
  const icon = HABIT_ICONS[iconIn(state?.habits, habit, part)];
  // The pictures have room around the shape.
  const inner = Math.round(size * 0.95);
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: `${color}24` }, style]}>
      {icon ? (
        <Image source={icon} style={{ width: inner, height: inner, tintColor: color }} resizeMode="contain" fadeDuration={0} />
      ) : (
        <Text style={{ fontSize: size * 0.53 }} maxFontSizeMultiplier={1.2}>
          {habit.emoji}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
