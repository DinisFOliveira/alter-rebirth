import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { tomorrowFirst } from './dayOver';
import HabitIcon from './HabitIcon';
import { accentStyles, colors, MIN_TAP, pixelBold } from './theme';
import { useStore } from './store';

/** In place of the habits once the day is over. An app against scrolling is the first one that should send you away. */
export default function DoneForToday({ today, onOpen }) {
  const { state } = useStore();
  const first = tomorrowFirst(state, today);
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">
        Done for today
      </Text>
      <Text style={styles.text}>Close the app. The evening is yours.</Text>
      {first ? (
        <View style={styles.row} accessible accessibilityLabel={`Tomorrow starts with ${first.name}`}>
          <HabitIcon habit={first} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Tomorrow starts with</Text>
            <Text style={styles.name} numberOfLines={1}>
              {first.name}
            </Text>
          </View>
        </View>
      ) : null}
      <Pressable onPress={onOpen} accessibilityRole="button" style={styles.link}>
        <Text style={styles.linkText}>Show my day</Text>
      </Pressable>
    </View>
  );
}

const styles = accentStyles(() => ({
  box: { alignItems: 'center', marginTop: 8 },
  title: { color: colors.text, fontSize: 24, ...pixelBold },
  text: { color: colors.muted, fontSize: 16, marginTop: 8, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 14, marginTop: 22, padding: 14, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  label: { color: colors.muted, fontSize: 13 },
  name: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 2 },
  link: { minHeight: MIN_TAP, justifyContent: 'center', marginTop: 14, paddingHorizontal: 16 },
  linkText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
}));
