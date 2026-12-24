import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KEYBOARD_DONE } from './components';
import { shortDate } from './plan';
import { useStore } from './store';
import { exerciseInfo, isWork } from './training';
import { colors, MIN_TAP, num, numBold } from './theme';

const kgText = (kg) => (kg == null ? '' : `${Math.round(kg * 100) / 100}`);

function Field({ value, onSave, whole, label }) {
  const [draft, setDraft] = useState(null);
  const save = () => {
    const n = Number(String(draft).replace(',', '.'));
    // Emptied, or not a number: the old one stays. No reps at all is a set to delete.
    if (draft?.trim() && Number.isFinite(n) && n <= 999 && (whole ? n >= 1 : n >= 0)) onSave(whole ? Math.round(n) : Math.round(n * 100) / 100);
    setDraft(null);
  };
  return (
    <TextInput
      value={draft ?? kgText(value)}
      onChangeText={setDraft}
      onEndEditing={save}
      keyboardType={whole ? 'number-pad' : 'decimal-pad'}
      inputAccessoryViewID={KEYBOARD_DONE}
      selectTextOnFocus
      maxLength={6}
      style={styles.input}
      accessibilityLabel={label}
    />
  );
}

/** The sets of an exercise on a past day, to put a typo right: a wrong 200 kg would be the record to beat for ever. */
export default function FixSets({ name, day }) {
  const { state, updateSet, removeSet } = useStore();
  const session = state.training.sessions[day];
  const { secs } = exerciseInfo(name, state.training);
  const rows = (session?.exercises || []).flatMap((ex, i) => (ex.name === name ? ex.sets.map((set, j) => ({ set, i, j })) : [])).filter(({ set }) => isWork(set));
  const askDelete = ({ set, i, j }, n) =>
    Alert.alert('Delete this set?', `Set ${n} on ${shortDate(day)}: ${set.kg > 0 ? `${kgText(set.kg)} kg × ` : ''}${set.reps}${secs ? ' s' : ''}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => removeSet(day, i, j) },
    ]);
  return rows.map((row, n) => (
    <View key={`${row.i}-${row.j}`} style={styles.row}>
      <Text style={styles.n}>{n + 1}</Text>
      {secs ? null : (
        <>
          <Field value={row.set.kg} onSave={(kg) => updateSet(day, row.i, row.j, { kg })} label={`Set ${n + 1}, kilograms`} />
          <Text style={styles.unit}>kg ×</Text>
        </>
      )}
      <Field value={row.set.reps} whole onSave={(reps) => updateSet(day, row.i, row.j, { reps })} label={`Set ${n + 1}, ${secs ? 'seconds' : 'reps'}`} />
      <Text style={styles.unit}>{secs ? 's' : 'reps'}</Text>
      <Pressable onPress={() => askDelete(row, n + 1)} accessibilityRole="button" accessibilityLabel={`Delete set ${n + 1}`} style={styles.bin}>
        <Ionicons name="trash-outline" size={20} color={colors.danger} />
      </Pressable>
    </View>
  ));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP, marginTop: 4 },
  n: { width: 18, color: colors.muted, fontSize: 14, ...numBold },
  input: { width: 72, height: 40, borderRadius: 10, backgroundColor: colors.cardAlt, color: colors.text, fontSize: 17, textAlign: 'center', paddingVertical: 0, ...numBold },
  unit: { color: colors.muted, fontSize: 14, ...num },
  bin: { width: MIN_TAP, height: MIN_TAP, marginLeft: 'auto', alignItems: 'center', justifyContent: 'center' },
});
