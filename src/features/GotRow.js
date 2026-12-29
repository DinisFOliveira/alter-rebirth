import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appInfo } from './accountApps';
import { eur } from './money';
import { moneyStyles } from './moneyUi';
import { colors } from './theme';

/** Money you received, as a row between the spends. `box`: on Today's card, where each one is a box. `when`: its day, where the list doesn't say. */
export default function GotRow({ e, box, when, onPress }) {
  const name = e.note || 'Received';
  const sub = [when ?? appInfo(e.src)?.name, e.back ? 'Paid back' : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${eur(e.amount)} received`}
      accessibilityHint="Change or delete it"
      style={({ pressed }) => [box ? styles.box : moneyStyles.listRow, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ fontSize: 20 }}>🤝</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      <Text style={[moneyStyles.listValue, { color: colors.accent2 }]}>+{eur(e.amount)}</Text>
      {box ? null : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingLeft: 12, paddingRight: 16, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.cardAlt },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 1 },
});
