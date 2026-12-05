import React, { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, KEYBOARD_DONE, KeyboardDoneBar } from './components';
import { MEALS, QUICK_ADD, entryTotals, searchFoods } from './nutrition';
import { fmt, parseNumber } from './planUi';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

const TABS = [
  { key: 'search', label: 'Search' },
  { key: 'quick', label: 'Quick add' },
  { key: 'create', label: 'Create food' },
];
const TAGS = { recent: 'Recent', meal: 'My meal', mine: 'My food' };
const SERVINGS = [0.5, 1, 1.5, 2];
const macroLine = (f) => `P ${Math.round(f.protein)} · C ${Math.round(f.carbs)} · F ${Math.round(f.fat)}`;

function confirmDelete(name, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`Delete "${name}" from your foods?`)) onOk();
    return;
  }
  Alert.alert('Delete this food?', `"${name}" leaves your foods. What you already logged stays.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onOk },
  ]);
}

/** Search the food list (and your own foods and meals), quick-add calories, or create a food. */
export default function AddFoodSheet({ visible, day, meal, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <Body day={day} meal={meal} onClose={onClose} /> : null}
    </Modal>
  );
}

function Body({ day, meal, onClose }) {
  const { state, addDiary, addCustomFood, deleteCustomFood } = useStore();
  const mealInfo = MEALS.find((m) => m.key === meal) || MEALS[0];
  const [tab, setTab] = useState('search');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null); // a food, with servings chosen below
  const [servings, setServings] = useState('1');
  const [added, setAdded] = useState(null); // the last thing added, for a short "✓"
  const [quick, setQuick] = useState({ kcal: '', protein: '', carbs: '', fat: '' });
  const [made, setMade] = useState({ name: '', serving: '', kcal: '', protein: '', carbs: '', fat: '' });

  const results = searchFoods(state, query).slice(0, 80);
  const n = parseNumber(servings, 0.1, 50);
  const logged = (name) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAdded(name);
  };

  const addPicked = () => {
    if (!picked || n == null) return;
    addDiary(day, meal, picked, n);
    logged(picked.name);
    setPicked(null);
    setServings('1');
    setQuery('');
  };

  const num = (t, max) => (t.trim() ? parseNumber(t, 0, max) : 0);
  const q = { kcal: num(quick.kcal, 10000), protein: num(quick.protein, 600), carbs: num(quick.carbs, 1500), fat: num(quick.fat, 600) };
  const quickOk = quick.kcal.trim() !== '' && Object.values(q).every((v) => v != null);
  const addQuick = () => {
    if (!quickOk) return;
    addDiary(day, meal, { name: QUICK_ADD, serving: '', ...q });
    logged(`${QUICK_ADD} · ${fmt(q.kcal)} kcal`);
    setQuick({ kcal: '', protein: '', carbs: '', fat: '' });
  };

  const m = { kcal: num(made.kcal, 5000), protein: num(made.protein, 500), carbs: num(made.carbs, 1000), fat: num(made.fat, 500) };
  const madeOk = made.name.trim() && made.kcal.trim() !== '' && Object.values(m).every((v) => v != null);
  const create = () => {
    if (!madeOk) return;
    const food = addCustomFood({ name: made.name.trim(), serving: made.serving.trim() || '1 serving', ...m });
    setMade({ name: '', serving: '', kcal: '', protein: '', carbs: '', fat: '' });
    setTab('search');
    setPicked(food);
    setServings('1');
  };

  const preview = picked && n != null ? entryTotals({ ...picked, servings: n }) : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.side} />
        <Text style={styles.headerTitle} accessibilityRole="header">
          {mealInfo.emoji} {mealInfo.label}
        </Text>
        <Pressable onPress={onClose} style={[styles.side, { alignItems: 'flex-end' }]} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.done}>Done</Text>
        </Pressable>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" aria-selected={tab === t.key} style={[styles.tab, tab === t.key && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.key && { color: colors.text }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {added ? (
        <Text style={styles.added} accessibilityLiveRegion="polite">
          ✓ Added {added}
        </Text>
      ) : null}

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {tab === 'search' && picked ? (
          <View style={styles.picked}>
            <Text style={styles.pickedName}>{picked.name}</Text>
            <Text style={styles.meta}>
              1 serving = {picked.serving} · {fmt(picked.kcal)} kcal
            </Text>
            <Text style={styles.label}>Servings</Text>
            <View style={styles.row}>
              {SERVINGS.map((v) => (
                <Pressable key={v} onPress={() => setServings(String(v))} accessibilityRole="radio" aria-checked={n === v} style={[styles.chip, n === v && styles.chipOn]}>
                  <Text style={[styles.chipText, n === v && { color: colors.text }]}>{v === 0.5 ? '½' : v === 1.5 ? '1½' : v}</Text>
                </Pressable>
              ))}
              <TextInput
                value={servings}
                onChangeText={setServings}
                keyboardType="decimal-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel="Number of servings"
                style={[styles.servingInput, n == null && { borderColor: colors.danger }]}
                maxLength={5}
              />
            </View>
            {preview ? (
              <Text style={styles.preview}>
                {fmt(preview.kcal)} kcal · {macroLine(preview)}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button label="Cancel" outline color={colors.muted} onPress={() => setPicked(null)} style={{ flex: 1 }} />
              <Button label={`Add to ${mealInfo.label}`} disabled={n == null} onPress={addPicked} style={{ flex: 2 }} />
            </View>
          </View>
        ) : null}

        {tab === 'search' && !picked ? (
          <>
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search foods"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Search foods"
                style={styles.searchInput}
                autoCorrect={false}
                returnKeyType="search"
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear the search" hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.list}>
              {results.map((f, i) => (
                <Pressable
                  key={`${f.tag || 'db'}-${f.id}`}
                  onPress={() => {
                    setPicked(f);
                    setServings('1');
                  }}
                  onLongPress={f.tag === 'mine' ? () => confirmDelete(f.name, () => deleteCustomFood(f.id)) : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.name}, ${f.serving}, ${f.kcal} calories`}
                  accessibilityHint={f.tag === 'mine' ? 'Long press to delete it' : undefined}
                  style={({ pressed }) => [styles.foodRow, i > 0 && styles.line, pressed && { opacity: 0.7 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.foodName}>
                      {f.name}
                      {f.tag ? <Text style={styles.tag}>{`  ${TAGS[f.tag]}`}</Text> : null}
                    </Text>
                    <Text style={styles.meta}>
                      {f.serving} · {macroLine(f)}
                    </Text>
                  </View>
                  <Text style={styles.kcal}>{fmt(f.kcal)}</Text>
                  <Ionicons name="add-circle" size={26} color={colors.accentText} />
                </Pressable>
              ))}
              {!results.length ? (
                <Pressable onPress={() => { setMade((x) => ({ ...x, name: query })); setTab('create'); }} accessibilityRole="button" style={styles.foodRow}>
                  <Text style={styles.link}>No match. Create “{query}” as a food ›</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.small}>Typical values per serving. Check the label when you can, or create the food with its exact numbers.</Text>
          </>
        ) : null}

        {tab === 'quick' ? (
          <>
            <Text style={styles.small}>Just the numbers, when you know them (a label, a restaurant menu).</Text>
            <View style={styles.grid}>
              <Num label="Calories" unit="kcal" value={quick.kcal} onChange={(v) => setQuick((x) => ({ ...x, kcal: v }))} bad={q.kcal == null} />
              <Num label="Protein" unit="g" value={quick.protein} onChange={(v) => setQuick((x) => ({ ...x, protein: v }))} bad={q.protein == null} />
              <Num label="Carbs" unit="g" value={quick.carbs} onChange={(v) => setQuick((x) => ({ ...x, carbs: v }))} bad={q.carbs == null} />
              <Num label="Fat" unit="g" value={quick.fat} onChange={(v) => setQuick((x) => ({ ...x, fat: v }))} bad={q.fat == null} />
            </View>
            <Button label={`Add to ${mealInfo.label}`} disabled={!quickOk} onPress={addQuick} style={{ marginTop: 16 }} />
          </>
        ) : null}

        {tab === 'create' ? (
          <>
            <Text style={styles.small}>Saved to your foods, so next time it is one search away. Numbers are per serving.</Text>
            <Text style={styles.label}>Name</Text>
            <TextInput
              value={made.name}
              onChangeText={(v) => setMade((x) => ({ ...x, name: v }))}
              placeholder="e.g. Mum's lasagne"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Food name"
              style={styles.text}
              maxLength={50}
            />
            <Text style={styles.label}>Serving</Text>
            <TextInput
              value={made.serving}
              onChangeText={(v) => setMade((x) => ({ ...x, serving: v }))}
              placeholder="e.g. 100 g, 1 plate"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Serving size"
              style={styles.text}
              maxLength={30}
            />
            <View style={styles.grid}>
              <Num label="Calories" unit="kcal" value={made.kcal} onChange={(v) => setMade((x) => ({ ...x, kcal: v }))} bad={m.kcal == null} />
              <Num label="Protein" unit="g" value={made.protein} onChange={(v) => setMade((x) => ({ ...x, protein: v }))} bad={m.protein == null} />
              <Num label="Carbs" unit="g" value={made.carbs} onChange={(v) => setMade((x) => ({ ...x, carbs: v }))} bad={m.carbs == null} />
              <Num label="Fat" unit="g" value={made.fat} onChange={(v) => setMade((x) => ({ ...x, fat: v }))} bad={m.fat == null} />
            </View>
            <Button label="Save and choose servings" disabled={!madeOk} onPress={create} style={{ marginTop: 16 }} />
          </>
        ) : null}
      </ScrollView>
      <KeyboardDoneBar />
    </View>
  );
}

function Num({ label, unit, value, onChange, bad }) {
  return (
    <View style={styles.numWrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, bad && { borderColor: colors.danger }]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          inputAccessoryViewID={KEYBOARD_DONE}
          accessibilityLabel={`${label} in ${unit}`}
          placeholder="0"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={6}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  side: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  done: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 12 },
  tab: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  added: { color: colors.accent2, fontSize: 14, fontWeight: '700', paddingHorizontal: 20, paddingTop: 10 },
  body: { padding: 16, paddingBottom: 60 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 46 },
  list: { marginTop: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 58 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  foodName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  tag: { color: colors.accentText, fontSize: 12, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  kcal: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 10 },
  picked: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.accentText, padding: 16 },
  pickedName: { color: colors.text, fontSize: 18, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  servingInput: { minHeight: MIN_TAP, width: 64, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  preview: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numWrap: { width: '47%' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  input: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700', minHeight: 46 },
  unit: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  text: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, fontSize: 16, minHeight: 46 },
});
