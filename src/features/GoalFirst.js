import React, { useContext } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TabContext } from './nav';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** For a habit that can't tick itself before there is a calorie goal: a tap closes the page and goes to set one. */
export default function GoalFirst({ onClose }) {
  const { setPref } = useStore();
  const openTab = useContext(TabContext);
  const go = () => {
    onClose();
    setPref('trainView', 'calories');
    openTab?.('train');
  };
  return (
    <Pressable onPress={go} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.text, { color: colors.accentText }]}>Set your calorie goal first</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.accentText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, paddingLeft: 28 },
  text: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600' },
});
