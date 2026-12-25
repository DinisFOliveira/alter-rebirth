import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFullScreen } from './sheets';
import { accentStyles, colors, MIN_TAP } from './theme';

/**
 * Ticking a habit that yesterday is missing: was it done yesterday, or is this today's?
 * asking: { name } | null. onPick('yesterday' | 'today'); a tap outside changes nothing.
 */
export default function YesterdaySheet({ asking, onPick, onClose }) {
  useFullScreen(!!asking); // a new alter waits until it is gone
  return (
    <Modal visible={!!asking} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        {asking ? (
          <View style={styles.card} accessibilityViewIsModal onStartShouldSetResponder={() => true}>
            <Text style={styles.title} accessibilityRole="header">
              {asking.name}
            </Text>
            <Text style={styles.text}>{"Yesterday's isn't ticked. If you did it and forgot, you can still count it."}</Text>
            <View style={styles.row}>
              {[
                ['yesterday', 'Yesterday'],
                ['today', 'Today'],
              ].map(([key, label]) => (
                <Pressable
                  key={key}
                  onPress={() => onPick(key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.btn, key === 'today' && styles.main, pressed && { opacity: 0.7 }]}
                >
                  <Text style={styles.label}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );
}

const styles = accentStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: {
    width: '100%',
    maxWidth: 340,
    padding: 22,
    borderRadius: 26,
    backgroundColor: '#22222F',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderHi,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  text: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btn: { flex: 1, minHeight: MIN_TAP + 4, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  main: { backgroundColor: colors.accent },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
}));
