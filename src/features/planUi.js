import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { KEYBOARD_DONE } from './components';
import { colors, MIN_TAP } from './theme';

export const fmt = (n) => Math.round(n).toLocaleString('en-GB');
export const fmtKg = (n) => (Math.round(n * 10) / 10).toFixed(1);
/** Why the Monday check-in left the calories where they were (`held` in plan.js). */
export const heldText = ({ eaten, limit }) =>
  eaten
    ? `You ate about ${fmt(eaten)} a day: hit the target before it moves.`
    : limit < 0
      ? "It's as low as the plan goes. If the scale still won't move, log every bite for two weeks: oil, sauces and drinks count."
      : "It's as high as the plan goes. If the scale still won't move, log every meal for two weeks, so the plan can see what you need.";

/** Instead of a cut's calories, once there's nothing left to lose safely (`lightest` in plan.js). */
export const LIGHTEST_TEXT = 'That’s as light as is healthy for your height. Your calories hold you there.';

/** A set as "60 kg × 8 (RIR 2)", "12 reps" or "45 s" (`secs`). */
export const fmtSet = (s, secs) => `${s.kg > 0 ? `${Math.round(s.kg * 100) / 100} kg × ` : ''}${s.reps}${secs ? ' s' : s.kg > 0 ? '' : ' reps'}${s.rir != null ? ` (RIR ${s.rir >= 4 ? '4+' : s.rir})` : ''}`;

/** An exercise's sets in one line, the weight said once while it stays the same: "60 kg × 8, 8, 7 (RIR 2)  ·  55 kg × 10". */
export function fmtSets(sets, secs) {
  const runs = [];
  for (const s of sets) {
    const last = runs[runs.length - 1];
    if (last && (last[0].kg || 0) === (s.kg || 0)) last.push(s);
    else runs.push([s]);
  }
  return runs
    .map((run) => {
      if (run.length === 1) return fmtSet(run[0], secs);
      const rirs = run.map((s) => (s.rir == null ? null : s.rir >= 4 ? '4+' : `${s.rir}`));
      const same = rirs.every((x) => x === rirs[0]);
      const rir = rirs.some((x) => x == null) ? '' : ` (RIR ${same ? rirs[0] : rirs.join(', ')})`;
      return `${run[0].kg > 0 ? `${Math.round(run[0].kg * 100) / 100} kg × ` : ''}${run.map((s) => s.reps).join(', ')}${secs ? ' s' : run[0].kg > 0 ? '' : ' reps'}${rir}`;
    })
    .join('  ·  ');
}

export const fmtRate = (r) => `${r > 0 ? '+' : ''}${r.toFixed(2)} kg/week`;

/** Parses "61,4" or "61.4"; '' means cleared (null); anything invalid is undefined. */
export function parseNumber(text, min, max) {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

/**
 * A small numeric field that saves when you leave it, or as you type with `live`: for a form with its own
 * button, because on the iPhone tapping that button doesn't leave the field.
 */
export function NumberField({ label, unit, value, onCommit, min, max, decimals = 0, live = false }) {
  const saved = value != null ? String(value) : '';
  // While you type, the field shows your draft; otherwise it always shows the saved value.
  const [draft, setDraft] = useState(null);
  const [refused, setRefused] = useState(false); // what you typed was out of range, so the saved value came back
  const save = (n) => {
    const rounded = n == null ? null : Math.round(n * 10 ** decimals) / 10 ** decimals;
    if (rounded !== (value ?? null)) onCommit(rounded);
  };
  const commit = () => {
    if (draft == null) return;
    const n = parseNumber(draft, min, max);
    setRefused(n === undefined);
    setDraft(null);
    if (n !== undefined && !live) save(n);
  };
  // Gone while you were typing (another day, a button that closes the form): it saves what you typed.
  const leave = useRef(commit);
  useEffect(() => {
    leave.current = commit;
  });
  useEffect(() => () => leave.current(), []);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={draft ?? saved}
          onChangeText={(v) => {
            setDraft(v);
            if (live) save(parseNumber(v, min, max));
          }}
          onFocus={() => {
            setDraft(saved);
            setRefused(false);
          }}
          onBlur={commit}
          keyboardType="decimal-pad"
          returnKeyType="done"
          inputAccessoryViewID={KEYBOARD_DONE}
          placeholder="–"
          placeholderTextColor={colors.muted}
          accessibilityLabel={`${label} in ${unit}`}
          style={styles.input}
          maxLength={6}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
      {refused ? (
        <Text style={styles.refused} accessibilityLiveRegion="polite">
          From {min} to {max} {unit}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1 },
  fieldLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    paddingHorizontal: 10,
    minHeight: MIN_TAP,
  },
  input: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700', paddingVertical: 8, minWidth: 0 },
  unit: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  refused: { color: colors.danger, fontSize: 12, marginTop: 4 },
});
