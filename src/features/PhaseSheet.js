import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, PageSheet } from './components';
import HabitIcon from './HabitIcon';
import { presetFor } from './habitPresets';
import { lifts, newPhase, phaseHabits } from './newPhase';
import { useNow } from './now';
import { PHASE_INFO, shortDate } from './plan';
import { fmt, fmtKg } from './planUi';
import { coreHabitIds } from './program';
import { habitLike } from './sameHabit';
import { SheetScroll, SheetTitle } from './sheets';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, pixel } from './theme';

/** From build to cut (or any other change of phase) on one screen: the new numbers, the habits that help, and how to train. */
export default function PhaseSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <PhaseBody onClose={onClose} />
    </PageSheet>
  );
}

const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const nameOf = (key) => PHASE_INFO[key].name.toLowerCase();

function titleOf({ from, key, after }) {
  if (after) return 'Your plan is complete';
  return from === key ? `Next phase: ${nameOf(key)}` : `From ${nameOf(from)} to ${nameOf(key)}`;
}

function endText({ day, sure, kg }) {
  return `${sure ? '' : 'around '}${shortDate(day)}${kg == null ? '' : `, at about ${fmtKg(kg)} kg`}`;
}

function PhaseBody({ onClose }) {
  const { state } = useStore();
  const today = dayKey(useNow());
  // As it was when it opened: starting the cut, or a habit you add here, changes nothing on it.
  const [change] = useState(() => newPhase(state, today));
  const [habits] = useState(() => (change ? phaseHabits(state, change.key, today) : []));
  return change ? <Change change={change} habits={habits} today={today} onClose={onClose} /> : null;
}

function Change({ change, habits, today, onClose }) {
  const { state, startCut } = useStore();
  const { color } = PHASE_INFO[change.key];
  const start = change.way === 'start';
  const rows = [
    change.protein ? { label: 'Protein', from: `${change.protein[0]}`, to: `${change.protein[1]}`, unit: 'g' } : null,
    change.range ? { label: 'Weight a week', to: change.range.map(signed).join(' to '), unit: 'kg' } : null,
    change.ends ? { label: 'Until', to: endText(change.ends) } : null,
  ].filter(Boolean);

  return (
    <View style={styles.screen}>
      <SheetScroll header={<SheetTitle onClose={onClose}>{titleOf(change)}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
        <Text style={styles.section}>{start || change.since === today ? 'FROM TODAY' : `SINCE ${shortDate(change.since).toUpperCase()}`}</Text>
        <Card>
          {change.kcal ? <Calories was={change.kcal[0]} now={change.kcal[1]} color={color} /> : null}
          {rows.map(({ label, from, to, unit = '' }, i) => (
            <View key={label} style={[styles.row, (i > 0 || change.kcal) && styles.line]} accessible accessibilityLabel={`${label}: ${from && from !== to ? `from ${from} to ` : ''}${to} ${unit}`}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>
                {from && from !== to ? <Text style={styles.was}>{`${from} → `}</Text> : null}
                {`${to}${unit ? ` ${unit}` : ''}`}
              </Text>
            </View>
          ))}
          {change.lightest ? <Text style={[styles.small, { marginTop: 6 }]}>As light as is healthy for your height, so your calories hold you there.</Text> : null}
        </Card>

        {change.key === 'cut' && lifts(state) ? (
          <Card style={styles.train}>
            <Ionicons name="barbell" size={22} color={color} />
            <View style={{ flex: 1 }} accessible>
              <Text style={styles.name}>Keep the weights.</Text>
              <Text style={styles.small}>Sets or reps may drop.</Text>
            </View>
          </Card>
        ) : null}

        {habits.length ? (
          <>
            <Text style={styles.section}>HABITS THAT HELP</Text>
            <Card style={styles.habits}>
              {habits.map((h, i) => (
                <HabitRow key={h.name} name={h.name} core={h.core} first={i === 0} />
              ))}
            </Card>
          </>
        ) : null}

        <Button
          label={start ? 'Start the cut' : 'Got it'}
          color={start ? color : colors.accent}
          onPress={() => {
            if (start) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              startCut(today);
            }
            onClose();
          }}
          style={{ marginTop: 6 }}
        />
        {start ? <Text style={styles.undo}>You can go back for 7 days, in the plan.</Text> : null}
      </SheetScroll>
    </View>
  );
}

function Calories({ was, now, color }) {
  return (
    <View style={styles.kcal} accessible accessibilityLabel={`Calories a day: ${was === now ? '' : `from ${fmt(was)} to `}${fmt(now)}`}>
      <Text style={styles.label}>Calories a day</Text>
      <Text style={[styles.big, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {was === now ? null : <Text style={styles.bigWas}>{`${fmt(was)} → `}</Text>}
        {fmt(now)}
      </Text>
    </View>
  );
}

/** A habit to add, or to make core, with one tap. Done, it stays in its place and says so. */
function HabitRow({ name, core, first }) {
  const { state, addHabits, toggleCore } = useStore();
  const [preset, emoji, stat, o] = presetFor(name) || [name];
  const mine = habitLike(state.habits, name);
  const asks = !mine ? 'Add' : core && !coreHabitIds(state).includes(mine.id) ? 'Make core' : null;
  // What a core habit costs, before you make it one.
  const note = !mine ? o?.note : asks ? 'would decide your day' : null;
  const press = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (mine) toggleCore(mine.id);
    else addHabits([{ name: preset, emoji, stat, per: o?.per }]);
  };
  return (
    <Pressable
      onPress={press}
      disabled={!asks}
      accessibilityRole="button"
      accessibilityLabel={[name, note, asks ?? (core ? 'core' : 'added')].filter(Boolean).join(', ')}
      aria-disabled={!asks}
      style={({ pressed }) => [styles.habit, !first && styles.line, pressed && { opacity: 0.7 }]}
    >
      <HabitIcon habit={mine || { name: preset, emoji, stat }} size={34} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{name}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      <Text style={asks ? styles.ask : styles.done}>{asks ?? (core ? 'Core ✓' : 'Added ✓')}</Text>
      {asks ? <Ionicons name={mine ? 'star-outline' : 'add-circle'} size={mine ? 22 : 26} color={colors.accentText} /> : null}
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingBottom: 40 },
  section: { color: colors.muted, fontSize: 13, letterSpacing: 1.2, marginBottom: 8, ...pixel },
  kcal: { paddingBottom: 12 },
  big: { fontSize: 34, marginTop: 4, ...num, fontWeight: '800' },
  bigWas: { color: colors.muted, fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingVertical: 9 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { color: colors.muted, fontSize: 14 },
  value: { color: colors.text, fontSize: 16, flexShrink: 1, textAlign: 'right', ...num, fontWeight: '700' },
  was: { color: colors.muted },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  train: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  habits: { paddingVertical: 4 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 12, paddingVertical: 8 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 12, marginTop: 2 },
  ask: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  done: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  undo: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 12 },
}));
