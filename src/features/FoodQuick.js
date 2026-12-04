import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, KEYBOARD_DONE, KeyboardDoneBar } from './components';
import { addDays, parseDay } from './dates';
import { proteinSuggestions } from './food';
import { fmt, parseNumber } from './planUi';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP } from './theme';

const kcalText = (f) => `${fmt(f.kcal || 0)} kcal · ${Math.round(f.protein || 0)} g`;

/** Confirm on the phone, confirm() in the browser (where Alert does nothing). */
function confirmDelete(name, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`Delete "${name}" from your meals?`)) onOk();
    return;
  }
  Alert.alert('Delete this meal?', `"${name}" is removed from your favourites. Food you already logged stays.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onOk },
  ]);
}

/**
 * One-tap food logging under the plan card: copy yesterday, favourite meals and protein top-ups.
 * Everything adds to the day, and the last add can be undone.
 */
export default function FoodQuick({ day, isToday, targets }) {
  const { state, addFood, logFood, restoreFood, saveMeal, deleteMeal } = useStore();
  const [undo, setUndo] = useState(null); // { day, before, label }
  const [adding, setAdding] = useState(false);
  const food = state.body.food[day];
  const prevDay = dayKey(addDays(parseDay(day), -1));
  const prevFood = state.body.food[prevDay];
  const meals = state.meals || [];
  const proteinLeft = food?.protein != null ? targets.protein - food.protein : null;
  const ideas = isToday && proteinLeft > 0 ? proteinSuggestions(proteinLeft) : [];
  const shownUndo = undo && undo.day === day ? undo : null;
  // The undo link fades away by itself after a few seconds.
  useEffect(() => {
    if (!undo) return undefined;
    const t = setTimeout(() => setUndo(null), 10000);
    return () => clearTimeout(t);
  }, [undo]);

  const doneBefore = state.completions[day] || [];
  const add = (label, f) => {
    setUndo({ day, before: food ? { ...food } : { kcal: null, protein: null }, doneBefore, label });
    addFood(day, { kcal: f.kcal, protein: f.protein });
  };
  const copy = () => {
    setUndo({ day, before: { kcal: null, protein: null }, doneBefore, label: isToday ? 'Copied yesterday' : 'Copied the day before' });
    if (prevFood) logFood(day, { kcal: prevFood.kcal ?? null, protein: prevFood.protein ?? null });
  };

  return (
    <View style={{ marginTop: 10 }}>
      {!food && prevFood && (prevFood.kcal != null || prevFood.protein != null) ? (
        <Pressable onPress={copy} accessibilityRole="button" style={({ pressed }) => [styles.copy, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.copyText}>↻ {isToday ? 'Same as yesterday' : 'Same as the day before'} ({kcalText(prevFood)})</Text>
        </Pressable>
      ) : null}

      <View style={styles.chips}>
        {meals.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => add(m.name, m)}
            onLongPress={() => confirmDelete(m.name, () => deleteMeal(m.id))}
            accessibilityRole="button"
            accessibilityLabel={`Add ${m.name}: ${m.kcal} calories, ${m.protein} grams of protein`}
            accessibilityHint="Long press to delete it"
            style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={styles.chipName} numberOfLines={1}>
              + {m.name}
            </Text>
            <Text style={styles.chipMeta}>{kcalText(m)}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setAdding(true)}
          accessibilityRole="button"
          accessibilityLabel="Save a favourite meal"
          style={({ pressed }) => [styles.chip, styles.chipNew, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={styles.chipNewText}>{meals.length ? '＋ Meal' : '＋ Save a meal you eat often'}</Text>
        </Pressable>
      </View>

      {shownUndo ? (
        <View style={styles.undoRow} accessibilityLiveRegion="polite">
          <Text style={styles.undoText} numberOfLines={1}>
            ✓ {shownUndo.label}
          </Text>
          <Pressable
            onPress={() => {
              restoreFood(day, shownUndo.before, shownUndo.doneBefore);
              setUndo(null);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Undo: ${shownUndo.label}`}
            style={styles.undoBtn}
          >
            <Text style={styles.link}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {ideas.length ? (
        <View style={styles.ideas}>
          <Text style={styles.ideasTitle}>🥩 {Math.round(proteinLeft)} g protein to go. Tap one to log it:</Text>
          <View style={styles.chips}>
            {ideas.map((i) => (
              <Pressable
                key={i.key}
                onPress={() => add(i.text, i)}
                accessibilityRole="button"
                accessibilityLabel={`Log ${i.text}: ${i.protein} grams of protein, ${i.kcal} calories`}
                style={({ pressed }) => [styles.idea, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={styles.ideaText}>{i.text}</Text>
                <Text style={styles.chipMeta}>
                  +{i.protein} g · {i.kcal} kcal
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <MealModal visible={adding} onClose={() => setAdding(false)} onSave={saveMeal} />
    </View>
  );
}

/** Name, calories and protein of a meal you eat often. */
function MealModal({ visible, onClose, onSave }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? <MealForm onClose={onClose} onSave={onSave} /> : null}
    </Modal>
  );
}

function MealForm({ onClose, onSave }) {
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const k = parseNumber(kcal, 0, 5000);
  const p = parseNumber(protein, 0, 300);
  const ok = name.trim() && k != null && p != null;

  const save = () => {
    if (!ok) return;
    onSave({ name: name.trim().slice(0, 30), kcal: Math.round(k), protein: Math.round(p) });
    onClose();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={styles.sheet} accessibilityViewIsModal>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          Favourite meal
        </Text>
        <Text style={styles.sheetHint}>Saved once, then one tap adds it to your day.</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Usual breakfast"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Meal name"
          autoFocus
          maxLength={30}
          returnKeyType="next"
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[
            ['Calories', 'kcal', kcal, setKcal],
            ['Protein', 'g', protein, setProtein],
          ].map(([label, unit, value, set]) => (
            <View key={label} style={[styles.input, styles.numWrap]}>
              <TextInput
                value={value}
                onChangeText={set}
                placeholder={label}
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel={`${label} in ${unit}`}
                style={styles.numInput}
                maxLength={5}
              />
              <Text style={styles.unit}>{unit}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
          <Button label="Cancel" outline color={colors.muted} onPress={onClose} style={{ flex: 1 }} />
          <Button label="Save" disabled={!ok} onPress={save} style={{ flex: 1 }} />
        </View>
      </View>
      <KeyboardDoneBar />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  copy: { minHeight: MIN_TAP, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  copyText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.cardAlt, maxWidth: '100%' },
  chipName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  chipMeta: { color: colors.muted, fontSize: 11, marginTop: 1 },
  chipNew: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  chipNewText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  undoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  undoText: { color: colors.accent2, fontSize: 13, fontWeight: '600', flex: 1 },
  undoBtn: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  ideas: { marginTop: 12 },
  ideasTitle: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  idea: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: '#1F4A3E', backgroundColor: '#12241F' },
  ideaText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 40 },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  sheetHint: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 14 },
  input: { backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 14, padding: 14, fontSize: 16, marginBottom: 12 },
  numWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 0, minHeight: 50 },
  numInput: { flex: 1, color: colors.text, fontSize: 16, minWidth: 0 },
  unit: { color: colors.muted, fontSize: 12, fontWeight: '600' },
});
