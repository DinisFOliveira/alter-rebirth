import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HabitIcon from './HabitIcon';
import HoldTick from './HoldTick';
import { goTo } from './links';
import { nextCore } from './nextRules';
import { colors } from './theme';
import { showToast } from './toast';
import { useHabitTick } from './useHabitTick';

/**
 * Under the alter: the one thing to do now, and why this one. Tick it right here, or, when it ticks itself, tap to go
 * where it gets done. "Weigh in" asks for its number on the spot.
 */
export default function NextHabit({ state, now }) {
  const { onToggle, sheet } = useHabitTick();
  const next = nextCore(state, now);
  if (!next) return null;
  const { habit, emoji, small, title, why, door } = next;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => (door === 'weigh' ? onToggle(habit) : goTo(door ?? 'habits'))}
        accessibilityRole="button"
        accessibilityLabel={[small && small[0] + small.slice(1).toLowerCase(), title, why].filter(Boolean).join('. ')}
        accessibilityHint={door ? undefined : 'Opens your habits'}
        accessibilityActions={habit && !door ? [{ name: 'tick', label: 'Tick it' }] : undefined}
        onAccessibilityAction={() => onToggle(habit)}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}
      >
        {habit ? <HabitIcon habit={habit} /> : <Text style={styles.emoji}>{emoji}</Text>}
        <View style={{ flex: 1 }}>
          {small ? (
            <Text style={styles.small} numberOfLines={1}>
              {small}
            </Text>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.why} numberOfLines={1}>
            {why}
          </Text>
        </View>
        {door ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
      </Pressable>
      {door ? null : <HoldTick key={habit.id} done={false} hold={state.prefs?.holdTick !== false} onTick={() => onToggle(habit)} onShort={() => showToast('Hold the circle until it fills')} />}
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, paddingHorizontal: 14 },
  emoji: { width: 38, fontSize: 22, textAlign: 'center' },
  small: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 1 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  why: { color: colors.muted, fontSize: 13, marginTop: 1 },
});
