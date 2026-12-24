import React from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './components';
import PersonLine from './PersonLine';
import { SUPPORT_LINES } from './wellbeing';
import { colors, MIN_TAP, num } from './theme';

/** People you can call when things are heavy. One tap dials. */
export default function SupportSheet({ visible, onClose }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={{ flex: 1, minHeight: insets.top + 20 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={styles.sheet} accessibilityViewIsModal>
          {/* It scrolls when it has to: with big text no line can be cut off. */}
          <ScrollView alwaysBounceVertical={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
            <Text style={styles.title} accessibilityRole="header">
              {"You don't have to carry it alone"}
            </Text>
            <Text style={styles.text}>
              Talking to someone helps more than any habit.
            </Text>
            <PersonLine />
            <Text style={styles.text}>These lines are free or cheap, and they listen.</Text>
            {SUPPORT_LINES.map((l) => (
              <Pressable
                key={l.tel}
                onPress={() => Linking.openURL(`tel:${l.tel}`).catch(() => {})}
                accessibilityRole="button"
                accessibilityLabel={`Call ${l.name}, ${l.show}. ${l.detail}`}
                style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{l.name}</Text>
                  <Text style={styles.detail}>{l.detail}</Text>
                </View>
                <Text style={styles.number}>{l.show}</Text>
                <Ionicons name="call" size={20} color={colors.accent2} />
              </Pressable>
            ))}
            <Text style={styles.note}>
              This app is not professional help. If the low days keep coming, a GP or psychologist can really help, and
              asking is a strong move, not a weak one.
            </Text>
            <Button label="Close" outline color={colors.muted} onPress={onClose} style={{ marginTop: 12 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    flexShrink: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  text: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 8 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: MIN_TAP + 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  number: { color: colors.text, fontSize: 15, fontWeight: '700', ...num },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 10 },
});
