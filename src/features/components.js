import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius } from './theme';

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

export function Title({ children, sub }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Button({ label, onPress, color = colors.accent, outline = false, style }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline ? { borderWidth: 1.5, borderColor: color } : { backgroundColor: color },
        { opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, outline && { color }]}>{label}</Text>
    </Pressable>
  );
}

/** Bottom-sheet style prompt with a text field and optional emoji picker. */
export function PromptModal({ visible, title, placeholder, emojis, choices, choiceLabel, submitLabel = 'Add', onSubmit, onClose }) {
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(emojis ? emojis[0] : null);
  const [choice, setChoice] = useState(choices ? choices[0].key : null);

  const close = () => {
    setText('');
    onClose();
  };
  const submit = () => {
    if (!text.trim()) return;
    onSubmit(text.trim(), emoji, choice);
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={close} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            style={styles.input}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          {emojis ? (
            <View style={styles.emojiRow}>
              {emojis.map((e) => (
                <Pressable key={e} onPress={() => setEmoji(e)} style={[styles.emoji, emoji === e && styles.emojiOn]}>
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {choices ? (
            <>
              {choiceLabel ? <Text style={styles.choiceLabel}>{choiceLabel}</Text> : null}
              <View style={styles.emojiRow}>
                {choices.map((c) => (
                  <Pressable
                    key={c.key}
                    onPress={() => setChoice(c.key)}
                    style={[styles.chip, choice === c.key && { backgroundColor: c.color || colors.accent }]}
                  >
                    <Text style={styles.chipText}>{c.label}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <Button label="Cancel" outline color={colors.muted} onPress={close} style={{ flex: 1 }} />
            <Button label={submitLabel} onPress={submit} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  sub: { color: colors.muted, fontSize: 15, marginTop: 4 },
  button: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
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
  emoji: { padding: 8, borderRadius: 12, backgroundColor: colors.cardAlt },
  emojiOn: { backgroundColor: colors.accent },
  choiceLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.cardAlt },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 14 },
});
