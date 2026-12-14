import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, IconButton, LinkList, ProgressBar, Title } from '../components';
import AttributeRow from '../AttributeRow';
import { FoodWeek, PerfectCalendar, WeightChart } from '../ProgressCharts';
import { progression } from '../progression';
import QuitSection from '../QuitSection';
import { isStale } from '../BackupCard';
import SettingsSheet from '../SettingsSheet';
import { useBarScroll } from '../nav';
import { colors, MIN_TAP, numBold, num, TAB_BAR_SPACE } from '../theme';
import { habitStreak, useStore } from '../store';
import { isReviewed } from '../review';
import { recentSessions } from '../training';
import { challenges, trendAlerts } from '../insights';
import { useNow } from '../now';
import { dayKey } from '../dates';

function Stat({ value, label, color = colors.text }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function StatsScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state } = useStore();
  const [settings, setSettings] = useState(false);
  const today = dayKey(useNow());
  const prog = progression(state, today);
  const alerts = trendAlerts(state, today);
  const goals = challenges(state, today);
  const journalCount = Object.values(state.journal).filter(isReviewed).length;
  const workouts = recentSessions(state.training, 10000).length;
  const streaks = state.habits
    .map((h) => ({ h, s: habitStreak(state, h.id) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8);

  return (
    <ScrollView {...barScroll} contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}>
      <Title
        right={<IconButton icon="settings-outline" label="Settings" size={26} color={colors.accentText} onPress={() => setSettings(true)} />}
      >
        Progress
      </Title>

      {isStale(state.lastBackupAt) ? (
        <Pressable onPress={() => setSettings(true)} accessibilityRole="button" style={styles.backup}>
          <Ionicons name="cloud-upload-outline" size={18} color={colors.fire} />
          <Text style={styles.backupText}>{state.lastBackupAt ? 'No backup in over 2 weeks.' : 'No backup yet.'} Save one in Settings</Text>
        </Pressable>
      ) : null}

      <Card>
        <Text style={styles.cardTitle}>
          Level {prog.level} · {prog.rank}
        </Text>
        <View style={{ marginVertical: 10 }}>
          <ProgressBar value={prog.max ? 1 : prog.into / prog.need} color={colors.accentText} segments={10} />
        </View>
        <Text style={styles.muted}>
          {prog.xp} total XP · {prog.max ? 'max level' : `${prog.need - prog.into} XP to next level`}
          {prog.lost ? ` · ${prog.lost} XP lost to missed days` : ''}
        </Text>
      </Card>

      <AttributeRow />

      <View style={styles.statRow}>
        <Stat value={`🔥 ${prog.streak}`} label="perfect streak" color={colors.fire} />
        <Stat value={workouts} label="workouts" color={colors.accent2} />
        <Stat value={journalCount} label="day reviews" color={colors.accentText} />
      </View>

      {alerts.length ? (
        <View style={styles.alerts} accessibilityRole="summary">
          <Text style={styles.alertTitle}>📉 Worth a look</Text>
          {alerts.map((a) => (
            <Text key={a.key} style={styles.alertText}>
              {a.text}
            </Text>
          ))}
        </View>
      ) : null}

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

      <Card>
        <Text style={[styles.cardTitle, { marginBottom: 4 }]}>Challenges</Text>
        {goals.map((g) => {
          const done = g.best >= g.goal;
          return (
            <View key={g.key} style={styles.goal} accessible accessibilityLabel={`${g.title}: ${g.current} of ${g.goal} ${g.unit}${done ? ', completed' : ''}. Best ${g.best}.`}>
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
                {done ? `Done. Best run: ${g.best} ${g.unit}` : g.best ? `Best run: ${g.best} ${g.unit}` : 'Starts today'}
              </Text>
            </View>
          );
        })}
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

      <LinkList
        style={{ marginTop: 10 }}
        items={[
          {
            key: 'settings',
            icon: 'settings-outline',
            color: colors.muted,
            label: 'Settings',
            sub: 'Vacation, gym, haircut, reminders, backup',
            onPress: () => setSettings(true),
          },
        ]}
      />
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
  alerts: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire, gap: 6 },
  alertTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  alertText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  goal: { marginTop: 14, gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  goalTitle: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  goalValue: { color: colors.text, fontSize: 15, fontWeight: '800', ...num },
  goalBest: { color: colors.muted, fontSize: 12 },
  backup: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, backgroundColor: '#2A2010', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  backupText: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHi,
    alignItems: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '800', ...numBold },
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
