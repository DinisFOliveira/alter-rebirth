import React from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { addDays, dayKey, parseDay } from './dates';
import { daySummary, eur } from './money';
import { shortDate } from './plan';
import { accentStyles, colors, MIN_TAP, num, numBold, pixel } from './theme';

/** Asks before something is deleted (in the browser, webAlert.js draws the question). */
export const askDelete = (title, text, okLabel, onOk) =>
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);

export const pct = (r) => `${Math.round(r * 100)}%`;

/** "Today", "Yesterday" or "12 Dec". */
export function dayName(day, today) {
  if (day === today) return 'Today';
  return day === dayKey(addDays(parseDay(today), -1)) ? 'Yesterday' : shortDate(day);
}

/** What today still has after a spend, for the message that confirms it: " · €7.90 left today". */
export function leftToday(state, today) {
  const { left } = daySummary(state, today);
  if (left == null) return '';
  return left >= 0 ? ` · ${eur(left)} left today` : ` · ${eur(-left)} over today`;
}

/** A rounded chip button. */
export function Chip({ label, onPress, on = false, color, disabled, a11y, role = 'button' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={a11y || label}
      aria-selected={role === 'radio' ? on : undefined}
      style={({ pressed }) => [moneyStyles.chip, on && moneyStyles.chipOn, (pressed || disabled) && { opacity: disabled ? 0.45 : 0.6 }]}
    >
      <Text style={[moneyStyles.chipText, color && { color }]}>{label}</Text>
    </Pressable>
  );
}

/** A blue text button, like "＋ Goal". */
export function TextLink({ label, onPress, a11y, color }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y || label} style={({ pressed }) => [moneyStyles.editBtn, pressed && { opacity: 0.6 }]}>
      <Text style={[moneyStyles.link, color && { color }]}>{label}</Text>
    </Pressable>
  );
}

export const moneyStyles = accentStyles(() => ({
  kicker: { color: colors.accentText, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  big: { color: colors.text, fontSize: 32, fontWeight: '800', marginTop: 4, ...numBold },
  line: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  editBtn: { minHeight: MIN_TAP, justifyContent: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  input: { minWidth: 0, backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 12, padding: 12, fontSize: 16, marginTop: 10, minHeight: MIN_TAP },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  listText: { color: colors.text, fontSize: 15, flex: 1 },
  listValue: { color: colors.text, fontSize: 15, fontWeight: '700', ...num },
  formBtns: { flexDirection: 'row', gap: 10, marginTop: 12 },
}));
