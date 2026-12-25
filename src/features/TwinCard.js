import React from 'react';
import { LayoutAnimation, Text, View } from 'react-native';
import { Button, Card } from './components';
import { pairOf, twins } from './sameHabit';
import { useStore } from './store';
import { accentStyles, colors } from './theme';
import { showToast } from './toast';

/** The same habit twice, under two names: offers to make it one, above the habits. Nothing without one. */
export default function TwinCard() {
  const { state, mergeHabits, setPref } = useStore();
  const pair = twins(state);
  if (!pair) return null;
  const { keep, drop, like } = pair;
  const one = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const undo = mergeHabits(keep.id, drop.id, like);
    showToast(`${like.name}: one habit now`, { label: 'Undo', onPress: undo });
  };
  return (
    <Card style={{ borderColor: colors.accentText }}>
      <Text style={styles.text}>
        “{keep.name}” and “{drop.name}” are the same habit.
      </Text>
      <Text style={styles.small}>As one it keeps every day you did either.</Text>
      <View style={styles.buttons}>
        <Button label="Keep both" outline color={colors.muted} onPress={() => setPref('bothKept', [...(state.prefs?.bothKept || []), pairOf(keep, drop)])} style={{ flex: 1 }} />
        <Button label="Make it one" onPress={one} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

const styles = accentStyles(() => ({
  text: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
}));
