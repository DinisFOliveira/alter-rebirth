import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { goalOf, goalText, kindOf } from './habitGoals';
import { howItTicks, needsGoal } from './selfTicks';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** On a habit's page: what ticks it for you, when something does. */
export default function HabitAuto({ habit }) {
  const { state } = useStore();
  const how = kindOf(habit) === 'sleep' ? `after a night of ${goalText(goalOf(state, habit))} or more` : howItTicks(habit.name);
  if (!how) return null;
  const noGoal = needsGoal(habit.name) && !state.nutrition?.goal;
  return (
    <View style={styles.row} accessible>
      <Ionicons name="flash" size={18} color={colors.gold} />
      <Text style={styles.text}>Ticks itself {how}.{noGoal ? ' First it needs your calorie goal: set it in Train, under Food.' : ''}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: MIN_TAP },
  text: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
});
