import React, { useContext, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, IconButton, Segments, Title } from '../components';
import AttributeRow from '../AttributeRow';
import HabitGarden from '../HabitGarden';
import HabitPage from '../HabitPage';
import GoodCompany from '../GoodCompany';
import MonthCards from '../MonthCards';
import PerfectDays from '../PerfectDays';
import YearPixels from '../YearPixels';
import MoodChart from '../MoodChart';
import SleepChart from '../SleepChart';
import LastWeek from '../WeekDoor';
import { FoodWeek, WeightChart } from '../ProgressCharts';
import { progression } from '../progression';
import QuitSection from '../QuitSection';
import { isStale } from '../BackupCard';
import SettingsSheet from '../SettingsSheet';
import { TabContext, useBarScroll } from '../nav';
import { accentStyles, colors, MIN_TAP, numBold, TAB_BAR_SPACE } from '../theme';
import { useStore } from '../store';
import { isReviewed } from '../review';
import { recentSessions } from '../training';
import { trendAlerts } from '../insights';
import { useNow } from '../now';
import { dayKey } from '../dates';

/** A number that opens where it comes from. */
function Stat({ value, label, color = colors.text, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${value} ${label}`} style={({ pressed }) => [styles.stat, pressed && { opacity: 0.7 }]}>
      <Text style={[styles.statValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

export default function StatsScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, setPref } = useStore();
  const openTab = useContext(TabContext);
  const openTrain = (view) => {
    setPref('trainView', view);
    openTab?.('train');
  };
  const [settings, setSettings] = useState(false);
  const [year, setYear] = useState(false);
  const [habit, setHabit] = useState(null); // the habit whose page is open
  const view = state.prefs?.progressView === 'health' ? 'health' : 'habits';
  const today = dayKey(useNow());
  const prog = progression(state, today);
  const alerts = trendAlerts(state, today);
  const journalCount = Object.values(state.journal).filter(isReviewed).length;
  const workouts = recentSessions(state.training, 10000).length;

  return (
    <ScrollView {...barScroll} contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}>
      <Title
        right={<IconButton icon="settings-outline" label="Settings" size={26} color={colors.accentText} onPress={() => setSettings(true)} />}
      >
        Progress
      </Title>

      {/* Not in the first days: there is little to lose yet. */}
      {isStale(state.lastBackupAt) && Object.keys(state.completions).length > 3 ? (
        <Pressable onPress={() => setSettings(true)} accessibilityRole="button" style={styles.backup}>
          <Ionicons name="cloud-upload-outline" size={18} color={colors.fire} />
          <Text style={styles.backupText}>{state.lastBackupAt ? 'No backup in over 2 weeks.' : 'No backup yet.'} Save one in Settings</Text>
        </Pressable>
      ) : null}

      <AttributeRow />

      <View style={styles.statRow}>
        <Stat value={`🔥 ${prog.streak}`} label="perfect streak" color={colors.fire} onPress={() => openTab?.('alter')} />
        <Stat
          value={workouts}
          label="workouts"
          color={colors.accent2}
          onPress={() => openTrain('workout')}
        />
        <Stat value={journalCount} label="day reviews" color={colors.accentText} onPress={() => openTab?.('review')} />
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

      <Segments
        options={[
          ['habits', 'Habits'],
          ['health', 'Health'],
        ]}
        value={view}
        onChange={(k) => setPref('progressView', k)}
      />

      {view === 'habits' ? (
        <>
          <HabitGarden today={today} onOpen={setHabit} />
          <GoodCompany today={today} onOpen={setHabit} />
          <LastWeek />

          <Card>
            <PerfectDays />
            <Pressable onPress={() => setYear(true)} accessibilityRole="button" style={({ pressed }) => [styles.yearBtn, pressed && { opacity: 0.6 }]}>
              <Ionicons name="grid" size={16} color={colors.accentText} />
              <Text style={styles.yearText}>Year in pixels</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          </Card>

          <MonthCards today={today} />

          <QuitSection />
        </>
      ) : (
        <>
          <SleepChart />
          <MoodChart />

          <Card>
            <Text style={styles.cardTitle}>Weight</Text>
            <View style={{ marginTop: 10 }}>
              <WeightChart state={state} />
            </View>
          </Card>

          <Card>
            <Pressable onPress={() => openTrain('calories')} accessibilityRole="button" accessibilityHint="Opens your food diary" style={({ pressed }) => pressed && { opacity: 0.7 }}>
              <Text style={styles.cardTitle}>Food, last 7 days</Text>
              <View style={{ marginTop: 10 }}>
                <FoodWeek state={state} />
              </View>
            </Pressable>
          </Card>
        </>
      )}

      <HabitPage habit={habit} onClose={() => setHabit(null)} />
      <YearPixels visible={year} onClose={() => setYear(false)} />
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </ScrollView>
  );
}

const styles = accentStyles(() => ({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  alerts: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire, gap: 6 },
  alertTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  alertText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  backup: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, backgroundColor: '#2A2010', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  backupText: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 },
  yearBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP, marginTop: 10, marginBottom: -8 },
  yearText: { color: colors.accentText, fontSize: 15, fontWeight: '600', flex: 1 },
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
}));
