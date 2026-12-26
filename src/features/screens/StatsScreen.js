import React, { useContext, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Segments, Title } from '../components';
import FoodWeekCard from '../FoodWeekCard';
import HabitGarden from '../HabitGarden';
import HabitPage from '../HabitPage';
import GoodCompany from '../GoodCompany';
import PerfectDays from '../PerfectDays';
import YearNow from '../YearDoor';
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
import { useNow } from '../now';
import { dayKey } from '../dates';

const VIEWS = [
  ['habits', 'Habits'],
  ['health', 'Health'],
  ['quit', 'Quit'],
];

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
  const view = VIEWS.find(([key]) => key === state.prefs?.progressView)?.[0] || 'habits';
  const today = dayKey(useNow());

  return (
    <ScrollView {...barScroll} contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}>
      <Title>Progress</Title>

      {/* Not in the first days: there is little to lose yet. */}
      {isStale(state.lastBackupAt) && Object.keys(state.completions).length > 3 ? (
        <Pressable onPress={() => setSettings(true)} accessibilityRole="button" style={styles.backup}>
          <Ionicons name="cloud-upload-outline" size={18} color={colors.fire} />
          <Text style={styles.backupText}>{state.lastBackupAt ? 'No backup in over 2 weeks.' : 'No backup yet.'} Save one in Settings</Text>
        </Pressable>
      ) : null}

      <Segments options={VIEWS} value={view} onChange={(k) => setPref('progressView', k)} />

      {view === 'habits' ? (
        <>
          <HabitGarden today={today} onOpen={setHabit} />
          <Card>
            <PerfectDays onYear={() => setYear(true)} />
          </Card>

          <YearNow today={today} />
          <LastWeek />
          <GoodCompany today={today} onOpen={setHabit} />
        </>
      ) : view === 'quit' ? (
        <QuitSection />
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
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} start="data" />
    </ScrollView>
  );
}

const styles = accentStyles(() => ({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  backup: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, backgroundColor: '#2A2010', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  backupText: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 },
}));
