import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { fmtKg, parseNumber } from './planUi';
import { useFullScreen } from './sheets';
import { accentStyles, colors, MIN_TAP, num } from './theme';

/** Further than this from your last weigh-in is asked twice: 87 typed for 78 would bend the trend for weeks. */
const ODD_KG = 4;

/**
 * Ticking "Weigh in" on Today: the number, right there. `last`: your last weight, or null.
 * onSave(kg); onSave(null) ticks it without a number. A tap outside changes nothing.
 */
export default function WeighSheet({ open, last, onSave, onClose }) {
  useFullScreen(open); // a new alter waits until it is gone
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      {/* Mounted only while open, so it always starts empty. */}
      {open ? <Card last={last} onSave={onSave} onClose={onClose} /> : null}
    </Modal>
  );
}

function Card({ last, onSave, onClose }) {
  const [text, setText] = useState('');
  const [said, setSaid] = useState(null); // what is odd about the number, once Save was tapped
  const kg = parseNumber(text, 30, 300);
  const off = kg && last != null ? kg - last : 0;
  const save = () => {
    if (kg === null) return;
    if (kg === undefined) setSaid('Type it in kilos, like 72.4.');
    else if (Math.abs(off) >= ODD_KG && !said) setSaid(`That is ${fmtKg(Math.abs(off))} kg ${off > 0 ? 'more' : 'less'} than last time. Is it right?`);
    else onSave(Math.round(kg * 10) / 10);
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        <View style={styles.card} accessibilityViewIsModal onStartShouldSetResponder={() => true}>
          <Text style={styles.title} accessibilityRole="header">
            Weigh in
          </Text>
          <View style={styles.field}>
            <TextInput
              value={text}
              onChangeText={(t) => {
                setText(t);
                setSaid(null);
              }}
              onSubmitEditing={save}
              autoFocus
              keyboardType="decimal-pad"
              placeholder={last != null ? fmtKg(last) : '72.4'}
              placeholderTextColor={colors.muted}
              maxLength={5}
              accessibilityLabel={`Weight in kilos${last != null ? `, last time ${fmtKg(last)}` : ''}`}
              style={styles.input}
            />
            <Text style={styles.unit}>kg</Text>
          </View>
          {said ? (
            <Text style={styles.said} accessibilityLiveRegion="polite">
              {said}
            </Text>
          ) : null}
          <View style={styles.row}>
            <Pressable onPress={() => onSave(null)} accessibilityRole="button" style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}>
              <Text style={styles.label}>Just tick it</Text>
            </Pressable>
            <Pressable onPress={save} accessibilityRole="button" style={({ pressed }) => [styles.btn, styles.main, (pressed || kg === null) && { opacity: 0.6 }]}>
              <Text style={styles.label}>{said && kg ? 'Yes, save' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = accentStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { width: '100%', maxWidth: 340, padding: 22, borderRadius: 26, backgroundColor: '#22222F', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  field: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, marginTop: 14 },
  input: { minWidth: 110, minHeight: 56, color: colors.text, fontSize: 40, textAlign: 'right', ...num },
  unit: { color: colors.muted, fontSize: 18 },
  said: { color: colors.gold, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  row: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: { flex: 1, minHeight: MIN_TAP + 4, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  main: { backgroundColor: colors.accent },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
}));
