import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { howItTicks } from './selfTicks';
import { colors } from './theme';

/** On a habit's page: what ticks it for you, when something does. */
export default function HabitAuto({ habit }) {
  const how = howItTicks(habit.name);
  if (!how) return null;
  return (
    <View style={styles.row} accessible>
      <Ionicons name="flash" size={18} color={colors.gold} />
      <Text style={styles.text}>Ticks itself {how}.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  text: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
});
