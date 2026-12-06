import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import ReviewScreen from './screens/ReviewScreen';
import { colors, MIN_TAP, pixelBold } from './theme';

/** From this hour (2 hours before the day ends) opening the app reminds you to review. */
export const REVIEW_FROM_HOUR = 22;

/**
 * The day's review, as a sheet: opened from the reminder after the alter, or the link on Today.
 * `day` reviews another day (yesterday, when it was left unreviewed); without it, today.
 */
export default function ReviewSheet({ visible, day, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? (
        <View style={styles.screen}>
          <View style={styles.header}>
            <View style={styles.side} />
            <Text style={styles.title} accessibilityRole="header">
              Review
            </Text>
            <Pressable onPress={onClose} style={[styles.side, styles.done]} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
          <ReviewScreen key={day || 'today'} day={day} />
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  side: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 20, ...pixelBold },
  done: { alignItems: 'flex-end' },
  doneText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
});
