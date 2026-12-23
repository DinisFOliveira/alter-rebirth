import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HabitIcon from './HabitIcon';
import { STATS } from './alter';
import { Card } from './components';
import { bestCompany } from './habitStats';
import { useStore } from './store';
import { colors, MIN_TAP, numBold } from './theme';

const pct = (x) => Math.round(x * 100);

/** The habit that goes with your fuller days, once the numbers are clear. Tap it to open it: onOpen(habit). */
export default function GoodCompany({ today, onOpen }) {
  const { state } = useStore();
  const found = bestCompany(state, today);
  if (!found) return null;
  const { habit } = found;
  const { color } = STATS[habit.stat] || STATS.discipline;
  const bars = [
    { label: `With ${habit.name}`, value: found.with, color },
    { label: 'Without', value: found.without, color: '#4A4F6E' },
  ];
  return (
    <Card>
      <Pressable
        onPress={() => onOpen(habit)}
        accessibilityRole="button"
        accessibilityLabel={`Your fuller days have ${habit.name} in them. With it you do ${pct(found.with)}% of your other habits, without it ${pct(found.without)}%`}
        accessibilityHint="Opens the habit"
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <View style={styles.head}>
          <HabitIcon habit={habit} size={34} />
          <Text style={styles.title}>Your fuller days have {habit.name} in them</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </View>
        {bars.map((b) => (
          <View key={b.label} style={styles.bar}>
            <View style={styles.row}>
              <Text style={styles.label} numberOfLines={1}>
                {b.label}
              </Text>
              <Text style={styles.value}>{pct(b.value)}%</Text>
            </View>
            <View style={styles.track}>
              <View style={{ width: `${pct(b.value)}%`, height: 12, borderRadius: 6, backgroundColor: b.color }} />
            </View>
          </View>
        ))}
        <Text style={styles.foot}>of your other habits done those days</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP },
  title: { flex: 1, color: colors.text, fontSize: 17, lineHeight: 22, fontWeight: '700' },
  bar: { marginTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 6 },
  label: { color: colors.text, fontSize: 15, flexShrink: 1 },
  value: { color: colors.text, fontSize: 17, ...numBold },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  foot: { color: colors.muted, fontSize: 13, marginTop: 10 },
});
