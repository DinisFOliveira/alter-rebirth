import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { STATS } from './alter';
import { HABIT_GROUPS, nameKey } from './habitPresets';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

const toHabit = ([name, emoji, stat, per]) => ({ name, emoji, stat, per });

/** A page sheet listing ready-made habits; tap one, or add a whole group. */
export default function HabitLibrary({ visible, onClose, onCustom }) {
  const { state, addHabits } = useStore();
  const have = new Set(state.habits.map((h) => nameKey(h.name)));

  const add = (habits) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    addHabits(habits.map(toHabit));
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.headerSide} />
          <Text style={styles.headerTitle} accessibilityRole="header">
            Add habits
          </Text>
          <Pressable onPress={onClose} style={[styles.headerSide, styles.done]} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Pressable
            onPress={onCustom}
            accessibilityRole="button"
            accessibilityHint="Opens a form to name your own habit"
            style={({ pressed }) => [styles.custom, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="create-outline" size={22} color={colors.accentText} />
            <Text style={styles.customText}>Create your own</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>

          {HABIT_GROUPS.map((g) => {
            const missing = g.habits.filter(([n]) => !have.has(nameKey(n)));
            return (
              <View key={g.key} style={styles.group}>
                <View style={styles.groupHead}>
                  <Text style={styles.groupTitle} accessibilityRole="header">
                    {g.emoji}  {g.title}
                  </Text>
                  {missing.length ? (
                    <Pressable
                      onPress={() => add(missing)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add all ${missing.length} ${g.title} habits`}
                      style={styles.addAll}
                    >
                      <Text style={styles.addAllText}>Add all ({missing.length})</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.allAdded}>All added ✓</Text>
                  )}
                </View>
                <View style={styles.list}>
                  {g.habits.map((h, i) => {
                    const [name, emoji, stat, per] = h;
                    const added = have.has(nameKey(name));
                    return (
                      <Pressable
                        key={name}
                        onPress={() => add([h])}
                        disabled={added}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, trains ${STATS[stat].label}`}
                        accessibilityHint={added ? undefined : 'Double-tap to add this habit'}
                        aria-disabled={added}
                        style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.7 }]}
                      >
                        <Text style={styles.emoji}>{emoji}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.name, added && { color: colors.muted }]}>{name}</Text>
                          <Text style={[styles.stat, { color: STATS[stat].color }]}>
                            {STATS[stat].icon} {STATS[stat].label}
                            {per === 'week' ? <Text style={{ color: colors.muted }}>  ·  once a week</Text> : null}
                          </Text>
                        </View>
                        {added ? (
                          <Text style={styles.added}>Added</Text>
                        ) : (
                          <Ionicons name="add-circle" size={28} color={colors.accentText} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerSide: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  done: { alignItems: 'flex-end' },
  doneText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 48 },
  custom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.border,
  },
  customText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  group: { marginTop: 24 },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  groupTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  addAll: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 4 },
  addAllText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  allAdded: { color: colors.accent2, fontSize: 14, fontWeight: '700' },
  list: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 60, paddingVertical: 10 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  emoji: { fontSize: 24, width: 32, textAlign: 'center' },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  stat: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  added: { color: colors.muted, fontSize: 14, fontWeight: '600' },
});
