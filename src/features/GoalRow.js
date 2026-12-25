import React, { useState } from 'react';
import { Keyboard, LayoutAnimation, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { choicesFor, goalText } from './habitGoals';
import { accentStyles, colors, MIN_TAP, num } from './theme';
import Wheel from './Wheel';

export const wordFor = (goal) => (goal.kind === 'time' ? 'Time' : 'Goal');

/** How much a habit asks for ({ kind, value }, see habitGoals.js), beside "How often". A tap opens the wheel under it. `live`: see Wheel. */
export default function GoalRow({ goal, onChange, live, style }) {
  const [open, setOpen] = useState(false);
  const text = goalText(goal);
  return (
    <View style={style}>
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpen(!open);
        }}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`${wordFor(goal)}, ${text}`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <Text style={[styles.text, { flex: 1 }]}>{wordFor(goal)}</Text>
        <Text style={[styles.text, styles.value]}>{text}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? <Wheel key={goal.kind} values={choicesFor(goal)} value={goal.value} textOf={(value) => goalText({ ...goal, value })} onChange={onChange} live={live} label={wordFor(goal)} /> : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  text: { color: colors.text, fontSize: 17, fontWeight: '600' },
  value: { color: colors.accentText, ...num },
}));
