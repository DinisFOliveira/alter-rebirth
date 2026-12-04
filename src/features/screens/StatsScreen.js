import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ProgressBar, Title } from '../components';
import { FoodWeek, PerfectCalendar, WeightChart } from '../ProgressCharts';
import { progression } from '../progression';
import QuitSection from '../QuitSection';
import RemindersCard from '../RemindersCard';
import BackupCard from '../BackupCard';
import { colors } from '../theme';
import { habitStreak, useStore } from '../store';
import { isReviewed } from '../review';
import { recentSessions } from '../training';

function Stat({ value, label, color = colors.text }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function StatsScreen() {
  const { state, resetAll } = useStore();
  const prog = progression(state);
  const journalCount = Object.values(state.journal).filter(isReviewed).length;
  const workouts = recentSessions(state.training, 10000).length;
  const streaks = state.habits
    .map((h) => ({ h, s: habitStreak(state, h.id) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8);

  const confirmReset = () =>
    Alert.alert('Erase everything?', 'All habits, logs, workouts, timers, reviews and XP will be deleted. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: resetAll },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Title sub="Your growth, in numbers">Progress</Title>

      <Card>
        <Text style={styles.cardTitle}>
          Level {prog.level} · {prog.rank}
        </Text>
        <View style={{ marginVertical: 10 }}>
          <ProgressBar value={prog.into / prog.need} />
        </View>
        <Text style={styles.muted}>
          {prog.xp} total XP · {prog.need - prog.into} XP to next level
          {prog.lost ? ` · ${prog.lost} XP lost to missed days` : ''}
        </Text>
      </Card>

      <View style={styles.statRow}>
        <Stat value={`🔥 ${prog.streak}`} label="perfect streak" color={colors.fire} />
        <Stat value={workouts} label="workouts" color={colors.accent2} />
        <Stat value={journalCount} label="day reviews" color={colors.accentText} />
      </View>

      <Card>
        <Text style={styles.cardTitle}>Weight</Text>
        <View style={{ marginTop: 10 }}>
          <WeightChart state={state} />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Food, last 7 days</Text>
        <View style={{ marginTop: 10 }}>
          <FoodWeek state={state} />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Perfect days</Text>
        <PerfectCalendar state={state} />
      </Card>

      {streaks.length ? (
        <Card>
          <Text style={[styles.cardTitle, { marginBottom: 8 }]}>Top habit streaks</Text>
          {streaks.map(({ h, s }) => (
            <View key={h.id} style={styles.streakRow}>
              <Text style={styles.streakName}>
                {h.emoji}  {h.name}
              </Text>
              <Text style={[styles.streakValue, { color: colors.fire }]}>🔥 {s}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <RemindersCard />

      <BackupCard />

      <QuitSection />

      <Button label="Erase all data" outline color={colors.danger} onPress={confirmReset} style={{ marginTop: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: 'center' },
  streakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  streakName: { color: colors.text, fontSize: 15, flex: 1 },
  streakValue: { fontWeight: '700' },
});
