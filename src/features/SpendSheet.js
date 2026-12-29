import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, PageSheet } from './components';
import { addDays, dayKey, parseDay } from './dates';
import FromChip from './FromChip';
import { CATEGORIES, catInfo, controlRun, eur, usualNames } from './money';
import { askDelete, Chip, dayName, leftToday, moneyStyles } from './moneyUi';
import { useNow } from './now';
import { celebrate } from './Party';
import { usualAccount } from './payFrom';
import { SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, MIN_TAP, numBold } from './theme';
import { showToast } from './toast';

/** Under this height (an iPhone SE) the keys are smaller, so the last row is there without scrolling. */
const LOW = 740;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];
/** Days in a row within budget worth a party. */
const RUNS = [7, 14, 30, 60, 100, 200, 365];

/** Confetti when today just brought the days in control to a round number. */
export function cheerControl(before, after, today) {
  const { run } = controlRun(after, today);
  if (run > controlRun(before, today).run && RUNS.includes(run)) {
    celebrate({ key: `control-${run}-${today}`, text: `${run} days within budget` });
  }
}

/**
 * Log a spend: the amount on the keypad, then its category (or a name you used before), and it's done. `open` is what it opens with:
 * { amount?, note?, day?, acc?, src? } for a new one or { entry } to change one; null keeps it closed.
 */
export default function SpendSheet({ open, onClose }) {
  const low = useWindowDimensions().height < LOW;
  return (
    <PageSheet visible={!!open} onClose={onClose} half={low ? false : 0.9}>
      {open ? <SpendBody {...open} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function SpendBody({ entry, amount, note: givenNote, day: givenDay, acc: givenAcc, src, onClose }) {
  const { state, addSpend, updateSpend, deleteSpend, setCard } = useStore();
  const today = dayKey(useNow());
  const low = useWindowDimensions().height < LOW;
  const [text, setText] = useState(() => (entry?.amount ?? amount ? String(entry?.amount ?? amount) : ''));
  const [cat, setCat] = useState(entry?.cat ?? null);
  const [note, setNote] = useState(entry?.note ?? givenNote ?? '');
  const [day, setDay] = useState(entry?.day ?? givenDay ?? today);
  // The account it leaves. Until you pick one, a new spend goes with the one of the last, or of the last with that name.
  const [picked, setPicked] = useState(entry ? (entry.acc ?? null) : givenAcc);
  const acc = picked !== undefined ? picked : usualAccount(state.money, note);
  const value = Math.round(Number(text) * 100) / 100;
  const ok = value > 0;
  const yesterday = dayKey(addDays(parseDay(today), -1));
  const days = [...new Set([today, yesterday, entry?.day, givenDay])].filter(Boolean);
  // The usual names, for a new one that has none yet.
  const names = entry || note.trim() ? [] : usualNames(state, today);

  const press = (k) => {
    Haptics.selectionAsync().catch(() => {});
    setText((t) => {
      if (k === 'back') return t.slice(0, -1);
      if (k === '.') return t.includes('.') ? t : `${t || '0'}.`;
      const [whole, cents] = `${t}${k}`.split('.');
      if ((cents?.length || 0) > 2 || whole.length > 5) return t;
      return t === '0' ? k : `${t}${k}`;
    });
  };

  const log = (key, name = note.trim()) => {
    if (!ok) return;
    if (entry) {
      setCat(key);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const from = picked !== undefined ? picked : usualAccount(state.money, name);
    const extra = { ...(name ? { note: name } : {}), ...(from ? { acc: from } : {}), ...(src ? { src } : {}) };
    const id = addSpend(day, value, key, extra);
    const after = { ...state, money: { ...state.money, log: [...state.money.log, { id, day, amount: value, cat: key }] } };
    showToast(`${catInfo(key).emoji} ${eur(value)}${day === today ? leftToday(after, today) : ` on ${dayName(day, today).toLowerCase()}`}`, {
      label: 'Undo',
      onPress: () => deleteSpend(id),
    });
    cheerControl(state, after, today);
    onClose();
  };
  // entry?. although it is only for an edit: the React Compiler reads these on every render.
  const save = () => {
    updateSpend(entry?.id, { amount: value, cat, day, note: note.trim() || undefined, acc: acc || undefined });
    // The next payment with that card already knows.
    if (entry?.src === 'pay' && acc !== (entry?.acc ?? null)) setCard(entry?.card || '', acc);
    onClose();
  };
  const remove = () =>
    askDelete('Delete this spend?', `${eur(entry?.amount)} · ${entry?.note || catInfo(entry?.cat).label}`, 'Delete', () => {
      deleteSpend(entry?.id);
      onClose();
    });

  return (
    <SheetScroll
      header={<SheetTitle onClose={onClose}>{entry ? 'Edit spend' : 'New spend'}</SheetTitle>}
      headerStyle={{ backgroundColor: colors.bg }}
      contentStyle={styles.body}
      keyboardDismissMode="on-drag"
    >
      <Text style={[styles.amount, low && styles.amountLow, !ok && { color: colors.muted }]} accessibilityLabel={`Amount: ${eur(value || 0)}`} accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit>
        €{text || '0'}
      </Text>

      <View style={styles.options}>
        {days.map((d) => (
          <Chip key={d} role="radio" on={day === d} label={dayName(d, today)} onPress={() => setDay(d)} />
        ))}
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Name (optional)"
          placeholderTextColor={colors.muted}
          maxLength={40}
          returnKeyType="done"
          accessibilityLabel="Name, optional"
          style={styles.note}
        />
        <FromChip acc={acc} onPick={setPicked} />
      </View>

      <Text style={styles.hint}>{entry ? 'Category' : ok ? 'Tap what it was for' : 'Type the amount first'}</Text>
      {names.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.names} contentContainerStyle={styles.namesIn}>
          {names.map((n) => (
            <Chip
              key={n.note}
              label={`${catInfo(n.cat).emoji} ${n.note}`}
              a11y={`Log ${ok ? eur(value) : ''} as ${n.note}`}
              disabled={!ok}
              onPress={() => log(n.cat, n.note)}
            />
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.grid}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.key}
            onPress={() => log(c.key)}
            disabled={!ok}
            accessibilityRole="button"
            accessibilityLabel={entry ? c.label : `Log ${ok ? eur(value) : ''} as ${c.label}`}
            accessibilityState={{ disabled: !ok, selected: cat === c.key }}
            style={({ pressed }) => [styles.cat, low && styles.catLow, cat === c.key && moneyStyles.chipOn, !ok && { opacity: 0.45 }, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.catEmoji}>{c.emoji}</Text>
            <Text style={styles.catText} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
              {c.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.pad}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            onPress={() => press(k)}
            onLongPress={k === 'back' ? () => setText('') : undefined}
            accessibilityRole="button"
            accessibilityLabel={k === 'back' ? 'Delete the last digit' : k === '.' ? 'Decimal point' : k}
            style={({ pressed }) => [styles.key, low && styles.keyLow, pressed && { backgroundColor: colors.border }]}
          >
            {k === 'back' ? <Ionicons name="backspace-outline" size={24} color={colors.text} /> : <Text style={styles.keyText}>{k}</Text>}
          </Pressable>
        ))}
      </View>

      {entry ? (
        <View style={moneyStyles.formBtns}>
          <Button label="Delete" outline color={colors.danger} onPress={remove} style={{ flex: 1 }} />
          <Button label="Save" onPress={save} disabled={!ok} style={{ flex: 1 }} />
        </View>
      ) : null}
    </SheetScroll>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingTop: 8, paddingBottom: 32 },
  amount: { color: colors.text, fontSize: 56, textAlign: 'center', marginVertical: 4, ...numBold },
  amountLow: { fontSize: 42, marginVertical: 0 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  note: { flexGrow: 1, flexBasis: 130, minWidth: 0, minHeight: MIN_TAP, backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 22, paddingHorizontal: 14, fontSize: 15 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 14, marginBottom: 8, textAlign: 'center' },
  // Out to the edges, so a long name is cut by the screen and not by nothing.
  names: { marginHorizontal: -20, marginBottom: 8, flexGrow: 0 },
  namesIn: { gap: 8, paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: {
    flexGrow: 1,
    flexBasis: '22%',
    minHeight: 62,
    paddingHorizontal: 2, // "Supplements" just fits a 375 point iPhone
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  catLow: { minHeight: 54, gap: 2 },
  catEmoji: { fontSize: 22 },
  catText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  pad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  key: { flexGrow: 1, flexBasis: '30%', height: Platform.OS === 'web' ? 50 : 54, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  keyLow: { height: MIN_TAP },
  keyText: { color: colors.text, fontSize: 24, ...numBold },
});
