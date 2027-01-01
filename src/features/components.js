import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import GoalRow from './GoalRow';
import HowOften from './HowOften';
import { accentStyles, colors, MIN_TAP, pixelBold, radius, textOn } from './theme';

/**
 * Native action menu: an iOS action sheet, or an alert elsewhere.
 * options: [{ label, destructive?, onPress }]
 */
export function showActions(title, options) {
  if (Platform.OS === 'ios') {
    const labels = [...options.map((o) => o.label), 'Cancel'];
    const destructive = options.findIndex((o) => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
      },
      (i) => options[i]?.onPress?.()
    );
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({ text: o.label, style: o.destructive ? 'destructive' : 'default', onPress: o.onPress })),
    { text: 'Cancel', style: 'cancel' },
  ]);
}

/** A 44-point icon-only button with a VoiceOver label. */
export function IconButton({ icon, label, onPress, color = colors.muted, size = 22 }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Card({ style, children }) {
  // A card with an outline colour of its own keeps it on every side; plain cards get a lit top edge.
  const outlined = !!StyleSheet.flatten(style)?.borderColor;
  return <View style={[styles.card, !outlined && styles.cardLit, style]}>{children}</View>;
}

/**
 * A progress bar. `segments` splits it into blocks, like a game HUD (the last block fills partly).
 */
export function ProgressBar({ value, color = colors.accent, height = 10, segments }) {
  const pct = Math.max(0, Math.min(1, value || 0));
  if (segments) {
    const filled = pct * segments;
    return (
      <View style={styles.segments}>
        {Array.from({ length: segments }, (_, i) => {
          const f = Math.max(0, Math.min(1, filled - i));
          return (
            <View key={i} style={[styles.segment, { height }]}>
              {f > 0 ? <View style={{ width: `${f * 100}%`, height, backgroundColor: color }} /> : null}
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

/**
 * A grouped list of tappable rows (icon, label, optional value, chevron), like an iOS inset list.
 * items: [{ key, icon, label, sub?, value?, color?, labelColor?, hint?, onPress }]; falsy items are skipped.
 */
export function LinkList({ items, style }) {
  const shown = items.filter(Boolean);
  if (!shown.length) return null;
  return (
    <View style={[styles.list, style]}>
      {shown.map((it, i) => {
        const tint = it.color || colors.accentText;
        return (
          <Pressable
            key={it.key}
            onPress={it.onPress}
            accessibilityRole="button"
            accessibilityLabel={[it.label, it.sub, it.value].filter(Boolean).join(', ')}
            accessibilityHint={it.hint}
            style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: colors.cardAlt }]}
          >
            {i > 0 ? <View style={styles.listDivider} /> : null}
            <View style={[styles.listIcon, { backgroundColor: `${tint}1F` }]}>
              <Ionicons name={it.icon} size={17} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.listLabel, it.labelColor && { color: it.labelColor }]}>{it.label}</Text>
              {it.sub ? <Text style={styles.listSub}>{it.sub}</Text> : null}
            </View>
            {it.value ? <Text style={styles.listValue}>{it.value}</Text> : null}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two halves of one page behind a switch, like Train's Workout and Calories. options: [[key, label]] */
export function Segments({ options, value, onChange }) {
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" aria-selected={value === k} style={[styles.switchBtn, value === k && styles.switchOn]}>
          <Text style={[styles.switchText, value === k && { color: colors.text }]} maxFontSizeMultiplier={1.3} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Title({ children, sub, right }) {
  return (
    <View style={styles.titleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} maxFontSizeMultiplier={1.4}>
          {children}
        </Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Give number fields inputAccessoryViewID={KEYBOARD_DONE}: the iPhone number pad has no key to close it. */
export const KEYBOARD_DONE = 'keyboard-done';

/**
 * A "Done" bar above the iPhone keyboard. Render one per screen or sheet (it does nothing elsewhere).
 * With another `id` and children, it's a bar of its own with extra buttons on the left.
 */
export function KeyboardDoneBar({ id = KEYBOARD_DONE, children }) {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={id}>
      <View style={styles.doneBar}>
        {children}
        <Pressable onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel="Close the keyboard" style={styles.doneKey}>
          <Text style={styles.doneKeyText}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

export function Button({ label, onPress, color = colors.accent, outline = false, disabled = false, accessibilityHint, style }) {
  const textColor = outline ? color : disabled ? colors.muted : textOn(color);
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        outline
          ? { borderWidth: 1.5, borderColor: color }
          : { backgroundColor: disabled ? colors.cardAlt : color },
        { opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

// Sheets are native iOS sheets: see sheets.js.
export { PageSheet } from './sheets';

/**
 * Bottom-sheet style prompt with a text field and optional emoji picker.
 * Pass `initial` ({ text, emoji, choice }) to edit an existing item. `about(text)` says what goes with the text typed so far:
 * the { emoji, choice } to start from, until you choose your own, and the `goal` it asks for (see GoalRow).
 */
export function PromptModal({
  visible,
  title,
  placeholder,
  emojis,
  choices,
  choiceLabel,
  submitLabel = 'Add',
  initial,
  often,
  about,
  keyboardType,
  onSubmit,
  onClose,
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Mounted only while open, so each opening starts fresh from `initial`. */}
      {visible ? (
        <PromptSheet
          title={title}
          placeholder={placeholder}
          emojis={emojis}
          choices={choices}
          choiceLabel={choiceLabel}
          submitLabel={submitLabel}
          initial={initial}
          often={often}
          about={about}
          keyboardType={keyboardType}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const EMOJI_ROWS = 4;
const SHEET_PAD = 22;
/** From one column to the next, so the last one in sight is always cut in half: that's what says there are more. */
const emojiStep = (width) => (width - SHEET_PAD) / (Math.floor((width - SHEET_PAD) / (MIN_TAP + 5) - 0.5) + 0.5);

/** Four rows of emojis that slide sideways, like the keyboard's. One that isn't among them has a column of its own, the first. */
function EmojiGrid({ emojis, value, onChange }) {
  const scroller = useRef(null);
  const step = emojiStep(useWindowDimensions().width);
  const columns = emojis.includes(value) ? [] : [[value]];
  for (let i = 0; i < emojis.length; i += EMOJI_ROWS) columns.push(emojis.slice(i, i + EMOJI_ROWS));
  const at = columns.findIndex((c) => c.includes(value));
  // What the name asked for, or the one it had, may be further along. A column before it stays in sight.
  const x = Math.max(0, at - 1) * step;
  const tapped = useRef(false);
  useEffect(() => {
    if (!tapped.current) scroller.current?.scrollTo({ x, animated: true });
    tapped.current = false;
  }, [x]);
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.emojiGrid}
      contentContainerStyle={{ paddingHorizontal: SHEET_PAD }}
    >
      <View style={{ flexDirection: 'row', gap: step - MIN_TAP }} accessibilityRole="radiogroup" accessibilityLabel="Icon">
        {columns.map((column) => (
          <View key={column[0]} style={{ gap: 8 }}>
            {column.map((e) => (
              <Pressable
                key={e}
                onPress={() => {
                  tapped.current = e !== value;
                  onChange(e);
                }}
                accessibilityRole="radio"
                accessibilityLabel={`Icon ${e}`}
                aria-selected={value === e}
                style={[styles.emoji, value === e && styles.emojiOn]}
              >
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function PromptSheet({ title, placeholder, emojis, choices, choiceLabel, submitLabel, initial, often, about, keyboardType, onSubmit, onClose }) {
  const [text, setText] = useState(initial?.text ?? '');
  const [ownEmoji, setEmoji] = useState(initial?.emoji ?? null);
  const [ownChoice, setChoice] = useState(initial?.choice ?? null);
  const [times, setTimes] = useState(often?.times ?? 7);
  const [picked, setPicked] = useState(null); // a goal chosen here, for the kind of habit the name said then
  const known = (text.trim() && about?.(text.trim())) || {};
  const emoji = ownEmoji ?? known.emoji ?? emojis?.[0] ?? null;
  const choice = ownChoice ?? known.choice ?? choices?.[0].key ?? null;
  const asks = known.goal;
  const goal = asks && picked?.kind === asks.kind ? picked : asks;

  const close = () => onClose();
  const submit = () => {
    if (!text.trim()) return;
    onSubmit(text.trim(), emoji, choice, times, goal && goal === picked ? goal.value : undefined);
    close();
  };

  return (
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable
          style={{ flex: 1, minHeight: 64 }}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            {title}
          </Text>
          {/* Scrolls over the keyboard, so the buttons under it are always in sight. */}
          <ScrollView style={{ flexShrink: 1, marginHorizontal: -SHEET_PAD }} contentContainerStyle={{ paddingHorizontal: SHEET_PAD }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} bounces={false}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={placeholder}
              placeholderTextColor={colors.muted}
              style={styles.input}
              accessibilityLabel={title}
              keyboardType={keyboardType}
              autoFocus
              returnKeyType="done"
              // With more to choose, Done only puts the keyboard away.
              onSubmitEditing={emojis || choices ? undefined : submit}
            />
            {emojis ? (
              <EmojiGrid emojis={emojis} value={emoji} onChange={setEmoji} />
            ) : null}
            {choices ? (
              <>
                {choiceLabel ? <Text style={styles.choiceLabel}>{choiceLabel}</Text> : null}
                <View style={styles.emojiRow} accessibilityRole="radiogroup" accessibilityLabel={choiceLabel}>
                  {choices.map((c) => {
                    const on = choice === c.key;
                    const bg = c.color || colors.accent;
                    return (
                      <Pressable
                        key={c.key}
                        onPress={() => setChoice(c.key)}
                        accessibilityRole="radio"
                        accessibilityLabel={c.a11yLabel || c.label}
                        aria-selected={on}
                        style={[styles.chip, on && { backgroundColor: bg }]}
                      >
                        <Text style={[styles.chipText, on && { color: textOn(bg) }]}>{c.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
            {/* A habit's own: how much, going by its name, and how many times a week. */}
            {goal ? <GoalRow key={goal.kind} goal={goal} onChange={(value) => setPicked({ kind: goal.kind, value })} live /> : null}
            {often ? <HowOften times={times} onChange={setTimes} core={often.core} style={{ marginBottom: 8 }} /> : null}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <Button label="Cancel" outline color={colors.muted} onPress={close} style={{ flex: 1 }} />
            <Button label={submitLabel} onPress={submit} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
  );
}

const styles = accentStyles(() => ({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  cardLit: { borderTopColor: colors.borderHi },
  track: { backgroundColor: colors.cardAlt, overflow: 'hidden' },
  segments: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, borderRadius: 2, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  list: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHi,
    marginBottom: 14,
    overflow: 'hidden',
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 10 },
  // Inset divider: starts where the text does, like iOS lists.
  listDivider: { position: 'absolute', top: 0, left: 56, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  listIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  listLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  listSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  listValue: { color: colors.muted, fontSize: 13, fontWeight: '600', flexShrink: 1, maxWidth: '45%', textAlign: 'right' },
  iconButton: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  switch: { flexDirection: 'row', gap: 6, backgroundColor: colors.card, borderRadius: 14, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  switchBtn: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  switchOn: { backgroundColor: colors.accent },
  switchText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  doneBar: { flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: colors.cardAlt, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  doneKey: { minHeight: MIN_TAP, paddingHorizontal: 18, justifyContent: 'center' },
  doneKeyText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 0, ...pixelBold },
  sub: { color: colors.muted, fontSize: 15, marginTop: 4 },
  button: { paddingVertical: 14, paddingHorizontal: 6, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: SHEET_PAD,
    paddingBottom: 40,
    flexShrink: 1,
  },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 14 },
  input: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    marginBottom: 14,
  },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  emojiGrid: { flexGrow: 0, marginHorizontal: -SHEET_PAD, marginBottom: 14 },
  emoji: {
    minWidth: MIN_TAP,
    minHeight: MIN_TAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
  },
  emojiOn: { backgroundColor: colors.accent },
  choiceLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  chip: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.cardAlt,
  },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 14 },
}));
