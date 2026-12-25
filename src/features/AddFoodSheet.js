import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import BarcodeScanner from './BarcodeScanner';
import { cleanCode, isPortugueseCode, validCode } from './barcode';
import { Button, KEYBOARD_DONE, KeyboardDoneBar, PageSheet } from './components';
import { WhenRow } from './diarySheets';
import { SheetScroll, SheetTitle } from './sheets';
import { lookupBarcode, searchDeniz, searchOff } from './foodApi';
import { QUICK_ADD, mealForTime, entryTotals, findFoodByCode, macroKcal, oddLabel, scaleFood, searchFoods, servingUnit, weightOf } from './nutrition';
import { fmt, parseNumber } from './planUi';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num as numStyle, pixel } from './theme';

const TABS = [
  { key: 'search', label: 'Search' },
  { key: 'quick', label: 'Quick add' },
  { key: 'create', label: 'Create food' },
];
const TAGS = { recent: 'Recent', meal: 'My meal', mine: 'My food' };
const SOURCES = { off: 'Open Food Facts', dnut: 'Nutrition database', insa: 'INSA food table (Portugal)', pt: 'Typical values' };
const SERVINGS = [0.5, 1, 1.5, 2];
const AMOUNTS = { g: [50, 100, 150, 200], ml: [100, 200, 250, 330] };
const PER = [
  { key: 'g', label: 'Per 100 g' },
  { key: 'ml', label: 'Per 100 ml' },
  { key: 'serving', label: 'Per serving' },
];
const EMPTY_MADE = { name: '', brand: '', code: '', per: 'g', serving: '', kcal: '', protein: '', carbs: '', fat: '' };
const macroLine = (f) => `P ${Math.round(f.protein)} · C ${Math.round(f.carbs)} · F ${Math.round(f.fat)}`;

/** Does the row say how much you'd eat? Values per 100 g only say what's in it. */
const knownPortion = (f) => f.tag === 'recent' || f.tag === 'meal' || !/^100 (g|ml)$/.test(f.serving);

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

/**
 * Add food eaten at `at` ('HH:MM'): search your foods, Portuguese dishes and products sold in Portugal (offline),
 * search the nutrition database and Open Food Facts online, scan a barcode, quick-add calories, or create a food.
 * `start` opens it on 'search' (the default), 'scan' (the camera) or 'quick'.
 */
export default function AddFoodSheet({ visible, day, at, start, today, oldest, logged, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <Body key={start} startDay={day} startAt={at} start={start} today={today} oldest={oldest} logged={logged} onClose={onClose} />
    </PageSheet>
  );
}

function Body({ startDay, startAt, start, today, oldest, logged, onClose }) {
  const { state, addDiary, addCustomFood, deleteCustomFood, deleteDiary } = useStore();
  // When it was eaten: starts at the hour you tapped (or now) and can change before adding.
  const [when, setWhen] = useState({ day: startDay, at: startAt });
  const { day, at } = when;
  const meal = mealForTime(at);
  const [tab, setTab] = useState(start === 'quick' ? 'quick' : 'search');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null); // a food, with the amount chosen below
  const [unit, setUnit] = useState('serving'); // 'serving' or 'grams'
  const [amount, setAmount] = useState('1');
  const [added, setAdded] = useState(null); // the last thing added, { name, id, day }, for a short "✓" and its Undo
  const [quick, setQuick] = useState({ kcal: '', protein: '', carbs: '', fat: '', name: '' });
  const [made, setMade] = useState(EMPTY_MADE);
  const [scanning, setScanning] = useState(start === 'scan');
  const [lookup, setLookup] = useState(null); // { code, status: 'loading' | 'missing' | 'incomplete' | 'error', food? }
  const [online, setOnline] = useState(null); // { query, dnut: { status, items, error }, off: { ... } }
  const lookupId = useRef(0);

  const q = query.trim();
  const results = searchFoods(state, query).slice(0, 80);
  const onlineHere = online && online.query === q ? online : null;

  const done = (name, id) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAdded({ name, id, day });
  };
  // The ＋ of a row logs what the row says: one serving, or as much as last time.
  const addNow = (f) => done(f.name, addDiary(day, meal, f, f.last || 1, at));

  const pick = (f, inGrams = false) => {
    const g = inGrams && f.grams > 0;
    setPicked(f);
    setUnit(g ? 'grams' : 'serving');
    setAmount(g ? String(f.grams) : String(f.last || 1));
  };

  // ----- The picked food and its amount -----
  const gramsKnown = picked?.grams > 0;
  const u = servingUnit(picked);
  const value = parseNumber(amount, unit === 'grams' ? 1 : 0.1, unit === 'grams' ? 5000 : 50);
  const factor = picked && value != null ? (unit === 'grams' ? (gramsKnown ? value / picked.grams : null) : value) : null;
  const preview = factor != null ? entryTotals({ ...picked, servings: factor }) : null;
  const pickedPt = picked?.code && isPortugueseCode(picked.code);

  const addPicked = () => {
    if (!picked || factor == null) return;
    done(picked.name, unit === 'grams' ? addDiary(day, meal, scaleFood(picked, value), 1, at) : addDiary(day, meal, picked, value, at));
    setPicked(null);
    setQuery('');
  };

  // ----- Barcodes -----
  const findCode = async (code) => {
    setScanning(false);
    setPicked(null);
    const id = lookupId.current + 1;
    lookupId.current = id;
    const mine = findFoodByCode(state, code);
    if (mine) {
      setLookup(null);
      pick(mine);
      return;
    }
    setLookup({ code, status: 'loading' });
    try {
      const r = await lookupBarcode(code);
      if (lookupId.current !== id) return;
      if (r.food) {
        setLookup(null);
        pick(r.food, r.food.source !== 'off'); // the nutrition database gives values per 100 g
      } else if (r.incomplete) setLookup({ code, status: 'incomplete', food: r.incomplete });
      else setLookup({ code, status: 'missing' });
    } catch {
      if (lookupId.current === id) setLookup({ code, status: 'error' });
    }
  };
  const scan = () => {
    setLookup(null);
    setScanning(true);
  };
  const createFromLabel = (code, food) => {
    setMade({ ...EMPTY_MADE, code: code || '', name: food?.name || '', brand: food?.brand || '' });
    setLookup(null);
    setTab('create');
  };

  // ----- Searching online -----
  const searchOnline = () => {
    if (q.length < 2) return;
    setOnline({ query: q, dnut: { status: 'loading' }, off: { status: 'loading' } });
    const settle = (src, promise) =>
      promise.then(
        (items) => setOnline((o) => (o && o.query === q ? { ...o, [src]: { status: 'done', items } } : o)),
        (error) => setOnline((o) => (o && o.query === q ? { ...o, [src]: { status: 'error', error } } : o))
      );
    settle('dnut', searchDeniz(q));
    settle('off', searchOff(q));
  };

  // ----- Quick add -----
  const num = (t, max) => (t.trim() ? parseNumber(t, 0, max) : 0);
  const qa = { kcal: num(quick.kcal, 10000), protein: num(quick.protein, 600), carbs: num(quick.carbs, 1500), fat: num(quick.fat, 600) };
  // Without the calories, the macros say them.
  const quickAuto = quick.kcal.trim() ? null : macroKcal(qa);
  const quickOk = (quick.kcal.trim() !== '' || quickAuto > 0) && Object.values(qa).every((v) => v != null);
  const addQuick = () => {
    if (!quickOk) return;
    const name = quick.name.trim() || QUICK_ADD;
    const kcal = quickAuto ?? qa.kcal;
    done(`${name} · ${fmt(kcal)} kcal`, addDiary(day, meal, { name, serving: '', ...qa, kcal }, 1, at));
    setQuick({ kcal: '', protein: '', carbs: '', fat: '', name: '' });
  };

  // ----- Create food -----
  const m = { kcal: num(made.kcal, 5000), protein: num(made.protein, 500), carbs: num(made.carbs, 1000), fat: num(made.fat, 500) };
  const madeCode = cleanCode(made.code);
  const codeOk = !madeCode || validCode(madeCode);
  const madeOk = !!made.name.trim() && made.kcal.trim() !== '' && Object.values(m).every((v) => v != null) && codeOk;
  const create = () => {
    if (!madeOk) return;
    const per100 = made.per !== 'serving';
    const serving = per100 ? `100 ${made.per}` : made.serving.trim() || '1 serving';
    const food = addCustomFood({
      name: made.name.trim(),
      brand: made.brand.trim(),
      code: madeCode || undefined,
      serving,
      grams: per100 ? 100 : weightOf(serving) || undefined,
      ...m,
    });
    setMade(EMPTY_MADE);
    setTab('search');
    setLookup(null);
    pick(food, per100);
  };

  const head = <SheetTitle onClose={onClose}>Add food</SheetTitle>;

  return (
    <View style={styles.screen}>
      {scanning ? (
        <>
          {head}
          <BarcodeScanner onCode={findCode} onCancel={() => setScanning(false)} />
        </>
      ) : (
        // The header, tabs and day ride on top of the list (see SheetScroll).
        <SheetScroll
          headerStyle={styles.top}
          contentStyle={styles.body}
          header={
            <>
              {head}
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((t) => (
              <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" aria-selected={tab === t.key} style={[styles.tab, tab === t.key && styles.tabOn]}>
                <Text style={[styles.tabText, tab === t.key && { color: colors.text }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.when}>
            <WhenRow when={when} today={today} oldest={oldest} logged={logged} onChange={setWhen} />
          </View>

          {added ? (
            <View style={styles.addedRow}>
              <Text style={styles.added} numberOfLines={1} accessibilityLiveRegion="polite">
                ✓ Added {added.name}
              </Text>
              <Pressable
                onPress={() => {
                  deleteDiary(added.day, added.id);
                  setAdded(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Undo, take ${added.name} back out`}
                style={styles.undo}
              >
                <Text style={styles.link}>Undo</Text>
              </Pressable>
            </View>
          ) : null}
            </>
          }
        >
            {tab === 'search' && picked ? (
              <View style={styles.picked}>
                <Text style={styles.pickedName}>{picked.name}</Text>
                {picked.brand || pickedPt ? (
                  <Text style={styles.brand}>
                    {pickedPt ? '🇵🇹 ' : ''}
                    {picked.brand || 'Portuguese barcode'}
                  </Text>
                ) : null}
                <Text style={styles.meta}>
                  1 serving = {picked.serving} · {fmt(picked.kcal)} kcal{SOURCES[picked.source] ? ` · ${SOURCES[picked.source]}` : ''}
                </Text>
                {picked.partial || picked.odd ? (
                  <Text style={styles.warn}>{picked.partial ? 'Some values are missing on this product.' : 'These numbers don’t add up.'} Check the label.</Text>
                ) : null}

                {gramsKnown ? (
                  <View style={styles.unitRow} accessibilityRole="radiogroup">
                    {[
                      ['serving', 'Servings'],
                      ['grams', u === 'ml' ? 'Millilitres' : 'Grams'],
                    ].map(([k, label]) => (
                      <Pressable
                        key={k}
                        onPress={() => {
                          setUnit(k);
                          setAmount(k === 'grams' ? String(picked.grams) : '1');
                        }}
                        accessibilityRole="radio"
                        aria-checked={unit === k}
                        style={[styles.unitBtn, unit === k && styles.unitOn]}
                      >
                        <Text style={[styles.unitText, unit === k && { color: colors.text }]}>{label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.label}>{unit === 'grams' ? (u === 'ml' ? 'How many ml' : 'How many grams') : 'Servings'}</Text>
                <View style={styles.row}>
                  {(unit === 'grams' ? AMOUNTS[u] : SERVINGS).map((v) => (
                    <Pressable key={v} onPress={() => setAmount(String(v))} accessibilityRole="radio" aria-checked={value === v} style={[styles.chip, value === v && styles.chipOn]}>
                      <Text style={[styles.chipText, value === v && { color: colors.text }]}>{v === 0.5 ? '½' : v === 1.5 ? '1½' : v}</Text>
                    </Pressable>
                  ))}
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    inputAccessoryViewID={KEYBOARD_DONE}
                    accessibilityLabel={unit === 'grams' ? `Amount in ${u}` : 'Number of servings'}
                    style={[styles.servingInput, value == null && { borderColor: colors.danger }]}
                    maxLength={6}
                  />
                </View>
                {preview ? (
                  <Text style={styles.preview}>
                    {fmt(preview.kcal)} kcal · {macroLine(preview)}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <Button label="Cancel" outline color={colors.muted} onPress={() => setPicked(null)} style={{ flex: 1 }} />
                  <Button label="Add" disabled={factor == null} onPress={addPicked} style={{ flex: 2 }} />
                </View>
              </View>
            ) : null}

            {tab === 'search' && !picked ? (
              <>
                {lookup ? (
                  <LookupCard
                    lookup={lookup}
                    onCreate={() => createFromLabel(lookup.code, lookup.food)}
                    onScan={scan}
                    onRetry={() => findCode(lookup.code)}
                    onClose={() => setLookup(null)}
                  />
                ) : null}

                <View style={styles.searchRow}>
                  <View style={styles.search}>
                    <Ionicons name="search" size={18} color={colors.muted} />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      onSubmitEditing={searchOnline}
                      placeholder="Search foods or brands"
                      placeholderTextColor={colors.muted}
                      accessibilityLabel="Search foods or brands"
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
                  <Pressable onPress={scan} accessibilityRole="button" accessibilityLabel="Scan a barcode" style={({ pressed }) => [styles.scanButton, pressed && { opacity: 0.7 }]}>
                    <Ionicons name="barcode-outline" size={24} color={colors.text} />
                  </Pressable>
                </View>

                {results.length ? (
                  <View style={styles.list}>
                    {results.map((f, i) => (
                      <FoodRow
                        key={`${f.tag || 'db'}-${f.id}`}
                        food={f}
                        first={i === 0}
                        onPress={() => pick(f)}
                        onAdd={knownPortion(f) ? () => addNow(f) : undefined}
                        onLongPress={f.tag === 'mine' ? () => confirmDelete(f.name, () => deleteCustomFood(f.id)) : undefined}
                      />
                    ))}
                  </View>
                ) : (
                  <Text style={styles.small}>Nothing in your foods or the lists. Search online or scan the barcode.</Text>
                )}

                {q.length >= 2 && !onlineHere ? (
                  <Pressable onPress={searchOnline} accessibilityRole="button" style={({ pressed }) => [styles.onlineButton, pressed && { opacity: 0.7 }]}>
                    <Ionicons name="globe-outline" size={22} color={colors.accentText} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.link}>Search online for “{q}”</Text>
                      <Text style={styles.meta}>Portuguese food table, brands and Open Food Facts</Text>
                    </View>
                  </Pressable>
                ) : null}

                {onlineHere ? <OnlineResults online={onlineHere} onPick={pick} onRetry={searchOnline} /> : null}

                {q.length >= 2 ? (
                  <Pressable onPress={() => createFromLabel('', { name: q })} accessibilityRole="button" style={styles.createRow}>
                    <Text style={styles.link}>Create “{q}” as a food ›</Text>
                  </Pressable>
                ) : null}
                <Text style={styles.small}>
                  Dishes and basics are typical values. Products sold in Portugal come from Open Food Facts (ODbL); online foods from the Deniz Nutrition API, with Portugal’s INSA food table (TCA 2025). Check the label when you can.
                </Text>
              </>
            ) : null}

            {tab === 'quick' ? (
              <>
                <Text style={styles.small}>Just the numbers, when you know them (a label, a restaurant menu).</Text>
                <View style={styles.grid}>
                  <Num label="Calories" unit="kcal" value={quick.kcal} onChange={(v) => setQuick((x) => ({ ...x, kcal: v }))} bad={qa.kcal == null} auto={quickAuto} />
                  <Num label="Protein" unit="g" value={quick.protein} onChange={(v) => setQuick((x) => ({ ...x, protein: v }))} bad={qa.protein == null} />
                  <Num label="Carbs" unit="g" value={quick.carbs} onChange={(v) => setQuick((x) => ({ ...x, carbs: v }))} bad={qa.carbs == null} />
                  <Num label="Fat" unit="g" value={quick.fat} onChange={(v) => setQuick((x) => ({ ...x, fat: v }))} bad={qa.fat == null} />
                </View>
                <Text style={styles.label}>Name</Text>
                <TextInput
                  value={quick.name}
                  onChangeText={(v) => setQuick((x) => ({ ...x, name: v }))}
                  placeholder={QUICK_ADD}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="Name"
                  style={styles.text}
                  maxLength={60}
                />
                <Button label="Add" disabled={!quickOk} onPress={addQuick} style={{ marginTop: 16 }} />
              </>
            ) : null}

            {tab === 'create' ? (
              <>
                <Text style={styles.small}>Saved to your foods, so next time it is one search (or one scan) away. Labels in Portugal always show values per 100 g or 100 ml.</Text>
                <Text style={styles.label}>Name</Text>
                <TextInput
                  value={made.name}
                  onChangeText={(v) => setMade((x) => ({ ...x, name: v }))}
                  placeholder="e.g. Iogurte grego natural"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="Food name"
                  style={styles.text}
                  maxLength={60}
                />
                <Text style={styles.label}>Brand (optional)</Text>
                <TextInput
                  value={made.brand}
                  onChangeText={(v) => setMade((x) => ({ ...x, brand: v }))}
                  placeholder="e.g. Pingo Doce"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="Brand"
                  style={styles.text}
                  maxLength={30}
                />
                <Text style={styles.label}>Barcode (optional)</Text>
                <TextInput
                  value={made.code}
                  onChangeText={(v) => setMade((x) => ({ ...x, code: v }))}
                  placeholder="The digits under the bars"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  inputAccessoryViewID={KEYBOARD_DONE}
                  accessibilityLabel="Barcode"
                  style={[styles.text, !codeOk && { borderColor: colors.danger }]}
                  maxLength={14}
                />
                {!codeOk ? <Text style={styles.warn}>That barcode doesn’t check out. Look at the digits again.</Text> : null}
                <Text style={styles.label}>Values on the label</Text>
                <View style={styles.row} accessibilityRole="radiogroup">
                  {PER.map((p) => (
                    <Pressable
                      key={p.key}
                      onPress={() => setMade((x) => ({ ...x, per: p.key }))}
                      accessibilityRole="radio"
                      aria-checked={made.per === p.key}
                      style={[styles.chip, made.per === p.key && styles.chipOn]}
                    >
                      <Text style={[styles.chipText, made.per === p.key && { color: colors.text }]}>{p.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {made.per === 'serving' ? (
                  <>
                    <Text style={styles.label}>Serving</Text>
                    <TextInput
                      value={made.serving}
                      onChangeText={(v) => setMade((x) => ({ ...x, serving: v }))}
                      placeholder="e.g. 1 plate, 125 g"
                      placeholderTextColor={colors.muted}
                      accessibilityLabel="Serving size"
                      style={styles.text}
                      maxLength={30}
                    />
                  </>
                ) : null}
                <View style={styles.grid}>
                  <Num label="Calories" unit="kcal" value={made.kcal} onChange={(v) => setMade((x) => ({ ...x, kcal: v }))} bad={m.kcal == null} />
                  <Num label="Protein" unit="g" value={made.protein} onChange={(v) => setMade((x) => ({ ...x, protein: v }))} bad={m.protein == null} />
                  <Num label="Carbs" unit="g" value={made.carbs} onChange={(v) => setMade((x) => ({ ...x, carbs: v }))} bad={m.carbs == null} />
                  <Num label="Fat" unit="g" value={made.fat} onChange={(v) => setMade((x) => ({ ...x, fat: v }))} bad={m.fat == null} />
                </View>
                {madeOk && oddLabel(m) ? <Text style={styles.warn}>{`These macros add up to about ${fmt(macroKcal(m))} kcal, not ${fmt(m.kcal)}. ${m.kcal > macroKcal(m) ? 'Unless it has alcohol, check' : 'Check'} the label.`}</Text> : null}
                <Button label={made.per === 'serving' ? 'Save and choose servings' : 'Save and choose the amount'} disabled={!madeOk} onPress={create} style={{ marginTop: 16 }} />
              </>
            ) : null}
        </SheetScroll>
      )}
      <KeyboardDoneBar />
    </View>
  );
}

/** One food in a list: name, tag, brand, serving, macros and calories. `onAdd`: its ＋ logs it as it is, without asking how much. */
function FoodRow({ food, first, onPress, onAdd, onLongPress }) {
  // A recent food shows what you had last time.
  const f = food.last ? { ...food, ...entryTotals({ ...food, servings: food.last }), serving: `${food.last} × ${food.serving}` } : food;
  const pt = f.code && isPortugueseCode(f.code);
  const tag = f.tag ? TAGS[f.tag] : null;
  return (
    <View style={[styles.foodRow, !first && styles.line]}>
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${f.name}${f.brand ? `, ${f.brand}` : ''}, ${f.serving}, ${f.kcal} calories`}
      accessibilityHint={onLongPress ? 'Chooses how much. Long press to delete it' : 'Chooses how much'}
      style={({ pressed }) => [styles.foodMain, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.foodName} numberOfLines={2}>
          {f.name}
          {tag ? <Text style={styles.tag}>{`  ${tag}`}</Text> : null}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[f.brand ? `${pt ? '🇵🇹 ' : ''}${f.brand}` : pt ? '🇵🇹' : null, f.serving === 'my meal' ? null : f.serving, macroLine(f)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={styles.kcal}>{fmt(f.kcal)}</Text>
    </Pressable>
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={`Add ${f.name}, ${f.serving}`} style={({ pressed }) => [styles.foodAdd, pressed && { opacity: 0.5 }]}>
          <Ionicons name="add-circle" size={30} color={colors.accent} />
        </Pressable>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} style={styles.foodMore} />
      )}
    </View>
  );
}

/** What a barcode scan found (or didn't), with the next step. */
function LookupCard({ lookup, onCreate, onScan, onRetry, onClose }) {
  const pt = isPortugueseCode(lookup.code);
  const food = lookup.food;
  let title = '';
  let text = '';
  if (lookup.status === 'missing') {
    title = 'Not in the database yet';
    text = `No product has the barcode ${lookup.code}${pt ? ' (a Portuguese barcode)' : ''} in Open Food Facts. Add it once from the label and the next scan finds it.`;
  } else if (lookup.status === 'incomplete') {
    title = [food?.name, food?.brand].filter(Boolean).join(' · ') || `Barcode ${lookup.code}`;
    text = 'Open Food Facts knows this product but not its nutrition facts yet. Add them once from the label and the next scan finds it.';
  } else if (lookup.status === 'error') {
    title = 'No connection to Open Food Facts';
    text = 'Check the internet and try again, or add the product from its label.';
  }
  return (
    <View style={styles.lookup} accessibilityLiveRegion="polite">
      {lookup.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accentText} />
          <Text style={styles.meta}>Looking up {lookup.code}…</Text>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Text style={[styles.lookupTitle, { flex: 1 }]}>
              {pt ? '🇵🇹 ' : ''}
              {title}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.lookupText}>{text}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            {lookup.status === 'error' ? (
              <Button label="Try again" outline color={colors.accentText} onPress={onRetry} style={{ flex: 1 }} />
            ) : (
              <Button label="Scan again" outline color={colors.accentText} onPress={onScan} style={{ flex: 1 }} />
            )}
            <Button label="Add from the label" onPress={onCreate} style={{ flex: 1.4 }} />
          </View>
        </>
      )}
    </View>
  );
}

const DOWN = 'This database is down right now. It’s nothing on your side: try again later.';

/** Online results, one section per database. One that failed goes last, out of the way of the other's. */
function OnlineResults({ online, onPick, onRetry }) {
  const denizError = online.dnut.error?.limit
    ? 'Too many searches in a minute. Wait a moment and try again.'
    : Platform.OS === 'web'
      ? 'This database only answers the iPhone app, not a browser.'
      : online.dnut.error?.down
        ? DOWN
        : 'The nutrition database didn’t answer. Check the internet and try again.';
  const failed = online.dnut.status === 'error' && online.off.status !== 'error';
  return (
    <View style={{ flexDirection: failed ? 'column-reverse' : 'column' }}>
      <Source
        title="NUTRITION DATABASE · PER 100 G"
        part={online.dnut}
        empty="No food matches. Try fewer or other words."
        error={denizError}
        onPick={(f) => onPick(f, true)}
        onRetry={onRetry}
      />
      <Source
        title="OPEN FOOD FACTS · SOLD IN PORTUGAL"
        part={online.off}
        empty="No product sold in Portugal matches. Try other words, a brand, or scan the barcode."
        error={online.off.error?.down ? DOWN : 'Open Food Facts didn’t answer. Check the internet and try again.'}
        onPick={onPick}
        onRetry={onRetry}
      />
    </View>
  );
}

function Source({ title, part, empty, error, onPick, onRetry }) {
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={styles.section}>{title}</Text>
      {part.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accentText} />
          <Text style={styles.meta}>Searching…</Text>
        </View>
      ) : part.status === 'error' ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{error}</Text>
          <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry}>
            <Text style={styles.link}>Try again</Text>
          </Pressable>
        </View>
      ) : !part.items.length ? (
        <Text style={styles.small}>{empty}</Text>
      ) : (
        <View style={styles.list}>
          {part.items.map((f, i) => (
            <FoodRow key={f.id} food={f} first={i === 0} onPress={() => onPick(f)} />
          ))}
        </View>
      )}
    </View>
  );
}

function Num({ label, unit, value, onChange, bad, auto }) {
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
          placeholder={String(auto || 0)}
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={6}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { zIndex: 1, backgroundColor: colors.bg, flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 12 },
  when: { zIndex: 1, backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tab: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  addedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  added: { flex: 1, color: colors.accent2, fontSize: 14, fontWeight: '700' },
  undo: { minHeight: MIN_TAP, justifyContent: 'center' },
  top: { backgroundColor: colors.bg },
  body: { padding: 16, paddingBottom: 60 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 46 },
  scanButton: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  list: { marginTop: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  foodRow: { flexDirection: 'row', alignItems: 'stretch' },
  foodMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingVertical: 10, minHeight: 58 },
  foodAdd: { width: 52, alignItems: 'center', justifyContent: 'center' },
  foodMore: { width: 52, textAlign: 'center', alignSelf: 'center' },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  foodName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  tag: { color: colors.accentText, fontSize: 12, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  kcal: { color: colors.text, fontSize: 15, fontWeight: '700', ...numStyle },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 10 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 2, ...pixel },
  onlineButton: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.accentText, backgroundColor: colors.card },
  createRow: { minHeight: MIN_TAP, justifyContent: 'center', marginTop: 8 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, marginTop: 6 },
  notice: { marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: colors.cardAlt },
  noticeText: { color: colors.text, fontSize: 13, lineHeight: 18 },
  retry: { minHeight: MIN_TAP, justifyContent: 'center' },
  lookup: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.accentText, padding: 14, marginBottom: 12 },
  lookupTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  lookupText: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  picked: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.accentText, padding: 16 },
  pickedName: { color: colors.text, fontSize: 18, fontWeight: '800' },
  brand: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 2 },
  warn: { color: colors.fire, fontSize: 13, lineHeight: 18, marginTop: 6 },
  unitRow: { flexDirection: 'row', gap: 6, marginTop: 14, padding: 3, borderRadius: 12, backgroundColor: colors.cardAlt },
  unitBtn: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  unitOn: { backgroundColor: colors.accent },
  unitText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  servingInput: { minHeight: MIN_TAP, width: 60, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  preview: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numWrap: { width: '47%' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, color: colors.text, fontSize: 17, fontWeight: '700', minHeight: 46 },
  unit: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  text: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, fontSize: 16, minHeight: 46 },
}));
