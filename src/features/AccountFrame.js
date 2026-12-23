import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardDoneBar } from './components';
import { dayKey } from './dates';
import { dayName } from './moneyUi';
import { SheetScroll, SheetTitle } from './sheets';
import { accentStyles, colors, num, numBold } from './theme';

/** The page of one wallet account: a title, what's inside, and the keyboard's own bar. */
export default function Frame({ title, onClose, onBack, children }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SheetScroll header={<SheetTitle onClose={onClose} onBack={onBack}>{title}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={accountStyles.body} keyboardDismissMode="on-drag">
        {children}
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

/** What to do, step by step. */
export const Steps = ({ items }) =>
  items.map((text, i) => (
    <View key={i} style={[accountStyles.step, i > 0 && { marginTop: 12 }]}>
      <Text style={accountStyles.stepNum}>{i + 1}</Text>
      <Text style={accountStyles.stepText}>{text}</Text>
    </View>
  ));

/** The small print with a padlock: what the app can see, and what it can't do. */
export const Safe = ({ children }) => (
  <View style={accountStyles.safe}>
    <Ionicons name="lock-closed" size={16} color={colors.accent2} />
    <Text style={accountStyles.safeText}>{children}</Text>
  </View>
);

/** "Updated at 14:05", "Updated Yesterday, 14:05". */
export function updatedText(at, today) {
  const day = dayKey(new Date(at));
  return `Updated ${day === today ? 'at' : `${dayName(day, today)},`} ${new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export const accountStyles = accentStyles(() => ({
  body: { padding: 20, paddingBottom: 40 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  value: { fontSize: 26, ...numBold },
  step: { flexDirection: 'row', gap: 10 },
  stepNum: { color: colors.accentText, fontSize: 15, width: 16, lineHeight: 22, ...numBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginBottom: 12, textAlign: 'center' },
  safe: { flexDirection: 'row', gap: 10, marginTop: 16 },
  safeText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
  total: { color: colors.text, fontSize: 44, textAlign: 'center', ...numBold },
  sub: { color: colors.muted, fontSize: 12, marginTop: 1, ...num },
}));
