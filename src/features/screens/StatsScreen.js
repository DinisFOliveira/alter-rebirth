import React, { useContext, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, IconButton, Segments, Title } from '../components';
import AttributeRow from '../AttributeRow';
import { balance } from '../balance';
import BalanceCard from '../BalanceCard';
import FoodWeekCard from '../FoodWeekCard';
import HabitGarden from '../HabitGarden';
import HabitPage from '../HabitPage';
import GoodCompany from '../GoodCompany';
import MonthCards from '../MonthCards';
import PerfectDays from '../PerfectDays';
import YearPixels from '../YearPixels';
import MoodChart from '../MoodChart';
import SleepChart from '../SleepChart';
import LastWeek from '../WeekDoor';
import { WeightChart } from '../ProgressCharts';
import QuitSection from '../QuitSection';
import { isStale } from '../BackupCard';
import SettingsSheet from '../SettingsSheet';
import { TabContext, useBarScroll } from '../nav';
import { accentStyles, colors, MIN_TAP, TAB_BAR_SPACE } from '../theme';
import { useStore } from '../store';
import { trendAlerts } from '../insights';
import { useNow } from '../now';
import { dayKey } from '../dates';

const ALERT_AREA = { protein: 'food', kcal: 'food', train: 'training', sleep: 'sleep' };

export default function StatsScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, setPref } = useStore();
  const openTab = useContext(TabContext);
  const openTrain = (view) => {
    setPref('trainView', view);
    openTab?.('train');
  };
  const openArea = ({ key, tab, view: part }) => {
    if (key === 'sleep') setPref('progressView', 'health');
    else if (part) openTrain(part);
    else openTab?.(tab);
  };
  const [settings, setSettings] = useState(false);
  const [year, setYear] = useState(false);
  const [habit, setHabit] = useState(null); // the habit whose page is open
  const view = state.prefs?.progressView === 'health' ? 'health' : 'habits';
  const today = dayKey(useNow());
  // What holds you back is already on the balance card: said once is enough.
  const weakest = balance(state, today)?.weakest;
  const alerts = trendAlerts(state, today).filter((a) => weakest?.level !== 'low' || ALERT_AREA[a.key] !== weakest.key);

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

      <BalanceCard state={state} today={today} onOpen={openArea} />

      <AttributeRow />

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
          <FoodWeekCard today={today} onOpen={() => openTrain('calories')} />

          <Card>
            <Text style={styles.cardTitle}>Weight</Text>
            <View style={{ marginTop: 10 }}>
              <WeightChart state={state} />
            </View>
          </Card>

          <SleepChart />
          <MoodChart />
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
}));
