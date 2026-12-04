import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, IconButton, ProgressBar, Title } from '../components';
import { FoodWeek, PerfectCalendar, WeightChart } from '../ProgressCharts';
import { progression } from '../progression';
import QuitSection from '../QuitSection';
import { isStale } from '../BackupCard';
import SettingsSheet from '../SettingsSheet';
import { colors, MIN_TAP } from '../theme';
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
  const { state } = useStore();
  const [settings, setSettings] = useState(false);
  const prog = progression(state);
  const journalCount = Object.values(state.journal).filter(isReviewed).length;
  const workouts = recentSessions(state.training, 10000).length;
  const streaks = state.habits
    .map((h) => ({ h, s: habitStreak(state, h.id) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Title
        sub="Your growth, in numbers"
        right={<IconButton icon="settings-outline" label="Settings" size={26} color={colors.accentText} onPress={() => setSettings(true)} />}
      >
        Progress
      </Title>

      {isStale(state.lastBackupAt) ? (
        <Pressable onPress={() => setSettings(true)} accessibilityRole="button" style={styles.backup}>
          <Text style={styles.backupText}>💾 {state.lastBackupAt ? 'No backup in over 2 weeks.' : 'No backup yet.'} Save one in Settings</Text>
        </Pressable>
      ) : null}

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

      <QuitSection />

      <Pressable onPress={() => setSettings(true)} accessibilityRole="button" style={styles.settingsLink}>
        <Text style={styles.settingsText}>⚙️ Settings: reminders, plan, meals, backup</Text>
      </Pressable>
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
  backup: { minHeight: MIN_TAP, justifyContent: 'center', backgroundColor: '#2A2010', borderRadius: 14, paddingHorizontal: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  backupText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  settingsLink: { minHeight: MIN_TAP, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  settingsText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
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
