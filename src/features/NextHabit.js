import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { missingHabits } from './alterLines';
import { nextUp } from './guide';
import HabitIcon from './HabitIcon';
import { goTo } from './links';
import { coreFor, isPerfectDay } from './program';
import { dayKey } from './store';
import { colors } from './theme';
import { isVacation } from './wellbeing';

/** What today still asks: { habit, left }, or { done }, or { pick } without core habits. null on days that ask nothing. */
export function nextCore(state, now) {
  const day = dayKey(now);
  if (isVacation(state, day) || state.badDays?.[day]) return null;
  const ids = coreFor(state, day);
  if (!ids.length) return { pick: true };
  if (isPerfectDay(state, day)) return { done: true };
  const done = state.completions[day] || [];
  const left = ids.filter((id) => !done.includes(id));
  // The one your coach asks for on Today, or the one the alter talks about. During the day the evening ones aren't missing yet: then it is only said that they are for tonight.
  const up = nextUp(state, now);
  const ready = left.includes(up?.id) ? up : missingHabits(state, now).find((h) => left.includes(h.id));
  return { habit: ready || state.habits.find((h) => left.includes(h.id)), later: !ready, left: left.length };
}

/** One line under the alter: the next thing that makes it stronger. It goes to today's habits. */
export default function NextHabit({ state, now }) {
  const next = nextCore(state, now);
  if (!next) return null;
  // An empty app: Today shows the quicker ways to begin (StartCard).
  const empty = !state.habits.length;
  const label = next.done ? 'Perfect day' : next.pick ? (empty ? 'Start here' : 'Pick your core habits') : next.habit.name;
  const small = next.habit ? (next.later ? 'TONIGHT' : 'NEXT') : null;
  const count = next.left > 1 ? `${next.left} left` : next.left ? 'Last one' : null;
  return (
    <Pressable
      onPress={() => goTo(empty ? 'today' : 'habits')}
      accessibilityRole="button"
      accessibilityLabel={[small && (next.later ? 'Tonight' : 'Next'), label, count].filter(Boolean).join(', ')}
      accessibilityHint={empty ? 'Opens Today' : "Opens today's habits"}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {next.habit ? <HabitIcon habit={next.habit} /> : <Text style={styles.emoji}>{next.done ? '✅' : empty ? '👋' : '🎯'}</Text>}
      <View style={{ flex: 1 }}>
        {small ? <Text style={styles.small}>{small}</Text> : null}
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {count ? <Text style={styles.count}>{count}</Text> : null}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHi,
    backgroundColor: colors.card,
  },
  emoji: { width: 38, fontSize: 22, textAlign: 'center' },
  small: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginBottom: 1 },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  count: { color: colors.muted, fontSize: 13, fontWeight: '600' },
});
