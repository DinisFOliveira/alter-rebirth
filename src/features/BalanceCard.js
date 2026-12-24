import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { balance, balanceLine } from './balance';
import { Card } from './components';
import { accentStyles, colors, MIN_TAP } from './theme';

const LEVELS = {
  good: { color: colors.accent2, icon: 'checkmark-circle', word: 'on track' },
  fair: { color: colors.fire, icon: 'remove-circle', word: 'slipping' },
  low: { color: colors.danger, icon: 'alert-circle', word: 'off track' },
};

/** The last seven days of every part of your life the app follows, side by side: the week is as good as its weakest one. */
export default function BalanceCard({ state, today, onOpen }) {
  const week = balance(state, today);
  if (!week) return null;
  return (
    <Card>
      <View style={styles.top}>
        <Text style={styles.title}>Balance</Text>
        <Text style={styles.note}>Last 7 days</Text>
      </View>
      <Text style={styles.line}>{balanceLine(week)}</Text>
      {week.areas.map((a) => {
        const { color, icon, word } = LEVELS[a.level];
        return (
          <Pressable
            key={a.key}
            onPress={() => onOpen(a)}
            accessibilityRole="button"
            accessibilityLabel={`${a.label}, ${word}. ${a.note}`}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={a.icon} size={18} color={colors.muted} style={styles.icon} />
            <View style={{ flex: 1 }}>
              <View style={styles.top}>
                <Text style={styles.label}>{a.label}</Text>
                <Text style={styles.note}>{a.note}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.max(4, Math.round(a.part * 100))}%`, backgroundColor: color }]} />
              </View>
            </View>
            <Ionicons name={icon} size={18} color={color} />
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = accentStyles(() => ({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  line: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 6 },
  icon: { width: 20, textAlign: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, marginTop: 6, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
}));
