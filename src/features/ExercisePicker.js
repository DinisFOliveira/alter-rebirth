import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { byCommon } from './common';
import { EQUIPMENT, JOINTS, MUSCLES, exKey, guessMuscle, libraryName, muscleLabel, sameMove } from './exercises';
import { SheetScroll } from './sheets';
import { allExercises } from './training';
import { accentStyles, colors, MIN_TAP, textOn } from './theme';
import { hurtBy } from './workoutToday';

const MUSCLE_KEYS = Object.keys(MUSCLES);

/**
 * Search the exercise library (and the exercises you made), filter by muscle, or create a new one.
 * onPick(name, muscle) — muscle only for exercises that aren't in the library.
 * `swapFor` { name, muscle }: the exercise being replaced. The ones that do the same job come first,
 * then the rest of its muscle, then everything else. In each part the most common ones are on top.
 */
export default function ExercisePicker({ training, title = 'Add exercise', onPick, onCancel, exclude = [], swapFor = null }) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState(null);
  const [creating, setCreating] = useState(null); // { name, muscle }

  const all = allExercises(training);
  const q = exKey(query);
  const words = q ? q.split(' ') : [];
  // Swapping: 0 same movement, 1 same muscle, 2 the rest.
  const rank = (e) => (!swapFor ? 2 : sameMove(e.name, swapFor.name) ? 0 : e.muscle === swapFor.muscle ? 1 : 2);
  const taken = (e) => (swapFor && exclude.includes(e.name) ? 1 : 0);
  const shown = all
    .filter((e) => e.name !== swapFor?.name && (!muscle || e.muscle === muscle) && words.every((w) => exKey(e.name).includes(w)))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        MUSCLE_KEYS.indexOf(a.muscle) - MUSCLE_KEYS.indexOf(b.muscle) ||
        taken(a) - taken(b) ||
        byCommon(a.name, b.name)
    );
  const sectionOf = (e) => {
    const label = MUSCLES[e.muscle]?.label ?? 'Other';
    return [`Instead of ${swapFor?.name}`, `More ${label}`, label][rank(e)];
  };
  const typed = query.trim().replace(/\s+/g, ' ');
  const known = typed ? libraryName(typed) || all.find((e) => exKey(e.name) === q)?.name : null;

  const create = () => {
    const name = typed.charAt(0).toUpperCase() + typed.slice(1);
    const guess = guessMuscle(name);
    setCreating({ name, muscle: guess === 'other' ? null : guess });
  };

  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.header}>
        <Pressable onPress={creating ? () => setCreating(null) : onCancel} style={styles.side} accessibilityRole="button" hitSlop={12}>
          <Text style={styles.link}>{creating ? 'Back' : 'Cancel'}</Text>
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
          {creating ? 'New exercise' : title}
        </Text>
        <View style={styles.side} />
      </View>
      {creating ? null : (
        <>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search or type a new one"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search exercises"
              clearButtonMode="while-editing"
            />
          </View>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Muscle">
            {[null, ...MUSCLE_KEYS].map((m) => {
              const on = muscle === m;
              return (
                <Pressable
                  key={m ?? 'all'}
                  onPress={() => setMuscle(m)}
                  accessibilityRole="radio"
                  aria-selected={on}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: textOn(colors.accent) }]}>{m ? MUSCLES[m].label.replace(' & glutes', '') : 'All'}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </View>
  );

  if (creating) {
    return (
      <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
        <Text style={styles.label}>NAME</Text>
        <TextInput
          value={creating.name}
          onChangeText={(name) => setCreating((c) => ({ ...c, name }))}
          style={styles.nameInput}
          placeholder="Exercise name"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Exercise name"
          maxLength={40}
        />
        <Text style={styles.label}>WHICH MUSCLE DOES IT TRAIN MOST?</Text>
        <Text style={styles.hint}>Its sets count for this muscle in “Sets this week”.</Text>
        <View style={[styles.chips, { paddingHorizontal: 0 }]} accessibilityRole="radiogroup" accessibilityLabel="Muscle">
          {MUSCLE_KEYS.map((m) => {
            const on = creating.muscle === m;
            return (
              <Pressable
                key={m}
                onPress={() => setCreating((c) => ({ ...c, muscle: m }))}
                accessibilityRole="radio"
                aria-selected={on}
                style={[styles.chip, styles.bigChip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: textOn(colors.accent) }]}>{MUSCLES[m].label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => creating.name.trim() && creating.muscle && onPick(creating.name.trim(), creating.muscle)}
          disabled={!creating.name.trim() || !creating.muscle}
          accessibilityRole="button"
          aria-disabled={!creating.name.trim() || !creating.muscle}
          style={({ pressed }) => [styles.addBtn, (!creating.name.trim() || !creating.muscle) && { backgroundColor: colors.cardAlt }, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.addBtnText, (!creating.name.trim() || !creating.muscle) && { color: colors.muted }]}>Add {creating.name.trim() || 'exercise'}</Text>
        </Pressable>
      </SheetScroll>
    );
  }

  return (
    <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.list} keyboardDismissMode="on-drag">
      {typed && !known ? (
        <Pressable onPress={create} accessibilityRole="button" style={({ pressed }) => [styles.createRow, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name="add-circle" size={22} color={colors.accentText} />
          <Text style={styles.createText} numberOfLines={1}>
            Create “{typed}”
          </Text>
        </Pressable>
      ) : null}
      {shown.length === 0 ? <Text style={styles.empty}>No exercise matches. Create it above.</Text> : null}
      {shown.map((e, i) => {
        const head = !q && (i === 0 || sectionOf(shown[i - 1]) !== sectionOf(e)) ? sectionOf(e) : null;
        const used = exclude.includes(e.name);
        const hurts = hurtBy(training, e);
        return (
          <View key={e.name}>
            {head ? <Text style={styles.section}>{head.toUpperCase()}</Text> : null}
            <Pressable
              onPress={() => onPick(e.name, e.custom ? e.muscle : undefined)}
              accessibilityRole="button"
              accessibilityLabel={`${e.name}${used ? ', already in this workout' : ''}${hurts ? `, loads your ${JOINTS[hurts].label.toLowerCase()}` : ''}`}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.cardAlt }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{e.name}</Text>
                <Text style={styles.rowMeta}>
                  {q ? `${muscleLabel(e.name, e.muscle)} · ` : ''}
                  {e.custom ? 'Yours' : EQUIPMENT[e.equip] || ''}
                  {used ? ' · in this workout' : ''}
                  {hurts ? <Text style={{ color: colors.fire }}> · loads your {JOINTS[hurts].label.toLowerCase()}</Text> : null}
                </Text>
              </View>
              <Ionicons name={swapFor ? 'swap-horizontal' : 'add'} size={22} color={colors.accentText} />
            </Pressable>
          </View>
        );
      })}
    </SheetScroll>
  );
}

const styles = accentStyles(() => ({
  headerWrap: { backgroundColor: colors.bg, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  side: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  link: { color: colors.accentText, fontSize: 17 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.cardAlt, minHeight: MIN_TAP },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, marginTop: 10 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.cardAlt },
  bigChip: { minHeight: MIN_TAP, borderRadius: 14, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  list: { paddingBottom: 60 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  createRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  createText: { flex: 1, color: colors.accentText, fontSize: 16, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, padding: 20 },
  body: { padding: 20, paddingBottom: 60 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginTop: 14, marginBottom: 8 },
  hint: { color: colors.muted, fontSize: 13, marginTop: -4 },
  nameInput: { color: colors.text, fontSize: 18, fontWeight: '700', backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: 50 },
  addBtn: { marginTop: 24, backgroundColor: colors.accent, borderRadius: 14, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  addBtnText: { color: textOn(colors.accent), fontSize: 16, fontWeight: '800' },
}));
