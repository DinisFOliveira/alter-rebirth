import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ProgressBar, Title } from '../components';
import { colors } from '../theme';
import { activeStreak, addDays, computeXp, dayKey, habitStreak, levelInfo, useStore } from '../store';
import { MOODS } from './JournalScreen';

function Stat({ value, label, color = colors.text }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function StatsScreen() {
  const { state, resetAll } = useStore();
  const xp = computeXp(state);
  const lv = levelInfo(xp);
  const totalDone = Object.values(state.completions).reduce((n, ids) => n + ids.length, 0);
  const journalCount = Object.values(state.journal).filter((e) => e.text?.trim()).length;

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    const k = dayKey(d);
    return {
      key: k,
      label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      count: (state.completions[k] || []).length,
      mood: state.journal[k]?.mood || 0,
    };
  });
  const maxCount = Math.max(1, state.habits.length, ...week.map((w) => w.count));

  const confirmReset = () =>
    Alert.alert('Erase everything?', 'All habits, timers, journal entries and XP will be deleted. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: resetAll },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Title sub="Your growth, in numbers">Progress</Title>

      <Card>
        <Text style={styles.cardTitle}>
          Level {lv.level} · {lv.rank}
        </Text>
        <View style={{ marginVertical: 10 }}>
          <ProgressBar value={lv.into / lv.need} />
        </View>
        <Text style={styles.muted}>
          {xp} total XP · {lv.need - lv.into} XP to next level
        </Text>
      </Card>

      <View style={styles.statRow}>
        <Stat value={`🔥 ${activeStreak(state)}`} label="day streak" color={colors.fire} />
        <Stat value={totalDone} label="habits done" color={colors.accent2} />
        <Stat value={journalCount} label="journal entries" color={colors.accentText} />
      </View>

      <Card>
        <Text style={styles.cardTitle}>Last 7 days</Text>
        <View style={styles.chart}>
          {week.map((w) => (
            <View key={w.key} style={styles.barCol}>
              <Text style={styles.barValue}>{w.count || ''}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height: `${(w.count / maxCount) * 100}%` }]} />
              </View>
              <Text style={styles.barMood}>{w.mood ? MOODS[w.mood - 1] : '·'}</Text>
              <Text style={styles.barLabel}>{w.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.muted, { marginTop: 8, fontSize: 12 }]}>Bars show habits completed; emoji shows your mood.</Text>
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { marginBottom: 8 }]}>Habit streaks</Text>
        {state.habits.map((h) => {
          const s = habitStreak(state, h.id);
          return (
            <View key={h.id} style={styles.streakRow}>
              <Text style={styles.streakName}>
                {h.emoji}  {h.name}
              </Text>
              <Text style={[styles.streakValue, s > 0 && { color: colors.fire }]}>{s > 0 ? `🔥 ${s}` : '—'}</Text>
            </View>
          );
        })}
        {state.habits.length === 0 ? <Text style={styles.muted}>No habits yet.</Text> : null}
      </Card>

      <Button label="Erase all data" outline color={colors.danger} onPress={confirmReset} style={{ marginTop: 10 }} />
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
  chart: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  barCol: { alignItems: 'center', flex: 1 },
  barValue: { color: colors.muted, fontSize: 11, height: 16 },
  barTrack: {
    width: 22,
    height: 110,
    borderRadius: 8,
    backgroundColor: colors.cardAlt,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: { width: '100%', backgroundColor: colors.accent2, borderRadius: 8 },
  barMood: { fontSize: 16, marginTop: 6, color: colors.muted },
  barLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  streakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  streakName: { color: colors.text, fontSize: 15, flex: 1 },
  streakValue: { color: colors.muted, fontWeight: '700' },
});
