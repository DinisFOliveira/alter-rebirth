import React, { useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { goalOf, goalText, kindOf } from './habitGoals';
import { TabContext } from './nav';
import { howItTicks, needsGoal } from './selfTicks';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** On a habit's page: what ticks it for you, when something does. While that still needs your calorie goal, a tap goes there. */
export default function HabitAuto({ habit, onClose }) {
  const { state, setPref } = useStore();
  const openTab = useContext(TabContext);
  const how = kindOf(habit) === 'sleep' ? `after a night of ${goalText(goalOf(state, habit))} or more` : howItTicks(habit.name);
  if (!how) return null;
  const noGoal = needsGoal(habit.name) && !state.nutrition?.goal;
  const toGoal = () => {
    onClose();
    setPref('trainView', 'calories');
    openTab?.('train');
  };
  return (
    <>
      <View style={styles.row} accessible>
        <Ionicons name="flash" size={18} color={colors.gold} />
        <Text style={styles.text}>Ticks itself {how}.</Text>
      </View>
      {noGoal ? (
        <Pressable onPress={toGoal} accessibilityRole="button" style={({ pressed }) => [styles.first, pressed && { opacity: 0.6 }]}>
          <Text style={[styles.text, { color: colors.accentText, fontWeight: '600' }]}>Set your calorie goal first</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.accentText} />
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: MIN_TAP },
  first: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, paddingLeft: 28 },
  text: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
});
