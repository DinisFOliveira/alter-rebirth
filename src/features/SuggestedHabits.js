import React, { useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './components';
import HabitIcon from './HabitIcon';
import { HABIT_GROUPS, PLAN_HABITS, SLEEP_HABIT, nameKey } from './habitPresets';
import { everyText, timesForNew } from './habitWeek';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { sessionsPerWeek } from './training';

const toHabit = ([name, emoji, stat, o]) => ({ name, emoji, stat, per: o?.per });
// Habits the app ticks for you (the plan card, a finished workout, a logged night).
const AUTO = new Set([...Object.values(PLAN_HABITS), SLEEP_HABIT].map(nameKey));
const AREA_OF = Object.fromEntries(HABIT_GROUPS.map((g) => [g.key, g]));

/**
 * Suggested habits on Today, by area: pick an area, tap a habit to add it. Closed until you tap
 * it, unless there are no habits yet; a habit you deleted comes back with its history.
 */
export default function SuggestedHabits({ onCustom, startOpen = false }) {
  const { state, addHabits } = useStore();
  const have = new Set(state.habits.map((h) => nameKey(h.name)));
  const missingIn = (g) => g.habits.filter(([n]) => !have.has(nameKey(n)));
  const left = HABIT_GROUPS.reduce((n, g) => n + missingIn(g).length, 0);

  const [open, setOpen] = useState(startOpen);
  const [picked, setPicked] = useState(null);
  const group =
    HABIT_GROUPS.find((g) => g.key === picked) || HABIT_GROUPS.find((g) => missingIn(g).length) || HABIT_GROUPS[0];
  const missing = missingIn(group);

  const add = (list) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    addHabits(list.map(toHabit));
  };

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Add a habit, ${left} ideas to pick from`}
        style={styles.head}
      >
        <View style={styles.badge}>
          <Ionicons name="sparkles" size={20} color={colors.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Add a habit</Text>
          <Text style={styles.sub}>
            {left ? `${left} ideas in ${HABIT_GROUPS.length} areas` : 'You have added every suggestion'}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accentText} />
      </Pressable>

      {open ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsWrap}>
            {HABIT_GROUPS.map((g) => {
              const on = g.key === group.key;
              const n = missingIn(g).length;
              return (
                <Pressable
                  key={g.key}
                  onPress={() => setPicked(g.key)}
                  accessibilityRole="tab"
                  aria-selected={on}
                  accessibilityLabel={`${g.title}, ${n ? `${n} to add` : 'all added'}`}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: colors.text }]}>
                    {g.emoji} {g.title}
                    {n ? '' : ' ✓'}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.list}>
            {group.habits.map((h, i) => {
              const [name, emoji, stat, o] = h;
              const added = have.has(nameKey(name));
              const often = timesForNew({ name, per: o?.per }, sessionsPerWeek(state.training));
              const notes = [o?.note, often < 7 ? everyText(often).toLowerCase() : null, AUTO.has(nameKey(name)) ? 'ticks itself' : null].filter(Boolean);
              // Only the plan mixes areas, so only there a row says which one it is, in the chips' words.
              const area = AREA_OF[group.areas?.[name]];
              return (
                <Pressable
                  key={name}
                  onPress={() => add([h])}
                  disabled={added}
                  accessibilityRole="button"
                  accessibilityLabel={[name, area?.title, ...notes].filter(Boolean).join(', ')}
                  accessibilityHint={added ? undefined : 'Double-tap to add this habit'}
                  aria-disabled={added}
                  style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.7 }]}
                >
                  <HabitIcon habit={{ name, emoji, stat }} size={34} style={added && { opacity: 0.45 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, added && { color: colors.muted }]}>{name}</Text>
                    {area || notes.length ? (
                      <Text style={styles.stat}>
                        {area ? <Text style={{ color: colors.accentText }}>{`${area.emoji} ${area.title}`}</Text> : null}
                        {area && notes.length ? '  ·  ' : ''}
                        {notes.join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  {added ? (
                    <Text style={styles.added}>Added ✓</Text>
                  ) : (
                    <Ionicons name="add-circle" size={28} color={colors.accentText} />
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            {missing.length > 1 ? (
              <Pressable
                onPress={() => add(missing)}
                accessibilityRole="button"
                accessibilityLabel={`Add all ${missing.length} ${group.title} habits`}
                style={styles.footBtn}
              >
                <Text style={styles.link}>
                  Add all {missing.length} in {group.title}
                </Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable onPress={onCustom} accessibilityRole="button" accessibilityHint="Opens a form to name your own habit" style={styles.footBtn}>
              <Text style={styles.link}>✏️ Create your own</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  // Dashed accent outline and a tint: a place to add habits, not another habit row.
  card: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accentText, backgroundColor: colors.accentSoft },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP },
  badge: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  chipsWrap: { marginTop: 12, marginHorizontal: -18 },
  chips: { gap: 8, paddingHorizontal: 18 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  list: { marginTop: 12, backgroundColor: colors.cardAlt, borderRadius: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, minHeight: 58, paddingVertical: 8 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  stat: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  added: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 10 },
  footBtn: { minHeight: MIN_TAP, justifyContent: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
}));
