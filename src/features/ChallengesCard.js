import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, ProgressBar } from './components';
import { challenges } from './insights';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, num } from './theme';

/** The challenges and how far you are in each, in Settings. */
export default function ChallengesCard() {
  const { state } = useStore();
  const goals = challenges(state, dayKey(useNow()));
  return (
    <Card>
      {goals.map((g, i) => {
        const done = g.best >= g.goal;
        return (
          <View key={g.key} style={[styles.goal, i > 0 && { marginTop: 14 }]} accessible accessibilityLabel={`${g.title}: ${g.current} of ${g.goal} ${g.unit}${done ? ', completed' : ''}. Best ${g.best}.`}>
            <View style={styles.goalHead}>
              <Text style={styles.goalTitle}>
                {g.emoji} {g.title}
              </Text>
              <Text style={[styles.goalValue, done && { color: colors.accent2 }]}>
                {done ? '✓ ' : ''}
                {Math.min(g.current, g.goal)}/{g.goal}
              </Text>
            </View>
            <ProgressBar value={Math.min(1, g.current / g.goal)} />
            <Text style={styles.goalBest}>
              {done ? `Done. Best run: ${g.best} ${g.unit}` : g.best ? `Best run: ${g.best} ${g.best === 1 ? g.unit.slice(0, -1) : g.unit}` : 'Starts today'}
            </Text>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  goal: { gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  goalTitle: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  goalValue: { color: colors.text, fontSize: 15, fontWeight: '800', ...num },
  goalBest: { color: colors.muted, fontSize: 12 },
});
