import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, MIN_TAP, pixelBold, radius, textOn } from './theme';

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
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ProgressBar({ value, color = colors.accent, height = 10 }) {
  const pct = Math.max(0, Math.min(1, value || 0));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Title({ children, sub, right }) {
  return (
    <View style={styles.titleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{children}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Give number fields inputAccessoryViewID={KEYBOARD_DONE}: the iPhone number pad has no key to close it. */
export const KEYBOARD_DONE = 'keyboard-done';

/** A "Done" bar above the iPhone keyboard. Render one per screen or sheet (it does nothing elsewhere). */
export function KeyboardDoneBar() {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE}>
      <View style={styles.doneBar}>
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

/**
 * Bottom-sheet style prompt with a text field and optional emoji picker.
 * Pass `initial` ({ text, emoji, choice }) to edit an existing item.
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
          keyboardType={keyboardType}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function PromptSheet({ title, placeholder, emojis, choices, choiceLabel, submitLabel, initial, keyboardType, onSubmit, onClose }) {
  const [text, setText] = useState(initial?.text ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? (emojis ? emojis[0] : null));
  const [choice, setChoice] = useState(initial?.choice ?? (choices ? choices[0].key : null));

  const close = () => onClose();
  const submit = () => {
    if (!text.trim()) return;
    onSubmit(text.trim(), emoji, choice);
    close();
  };

  return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable
          style={{ flex: 1 }}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            {title}
          </Text>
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
            onSubmitEditing={submit}
          />
          {emojis ? (
            <View style={styles.emojiRow} accessibilityRole="radiogroup" accessibilityLabel="Icon">
              {emojis.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => setEmoji(e)}
                  accessibilityRole="radio"
                  accessibilityLabel={`Icon ${e}`}
                  aria-selected={emoji === e}
                  style={[styles.emoji, emoji === e && styles.emojiOn]}
                >
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </Pressable>
              ))}
            </View>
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
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <Button label="Cancel" outline color={colors.muted} onPress={close} style={{ flex: 1 }} />
            <Button label={submitLabel} onPress={submit} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  track: { backgroundColor: colors.cardAlt, overflow: 'hidden' },
  iconButton: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 18 },
  doneBar: { flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: colors.cardAlt, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  doneKey: { minHeight: MIN_TAP, paddingHorizontal: 18, justifyContent: 'center' },
  doneKeyText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 0, ...pixelBold },
  sub: { color: colors.muted, fontSize: 15, marginTop: 4 },
  button: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 22,
    paddingBottom: 40,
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
});
