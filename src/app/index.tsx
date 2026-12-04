import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { stageIndexFor } from '../features/alter';
import EvolutionModal from '../features/EvolutionModal';
import AlterScreen from '../features/screens/AlterScreen';
import JournalScreen from '../features/screens/JournalScreen';
import OnboardingScreen from '../features/screens/OnboardingScreen';
import QuitScreen from '../features/screens/QuitScreen';
import StatsScreen from '../features/screens/StatsScreen';
import TodayScreen from '../features/screens/TodayScreen';
import { computeXp, levelInfo, useStore } from '../features/store';
import { colors } from '../features/theme';

const TABS = [
  { key: 'alter', label: 'Alter', icon: 'sparkles', Screen: AlterScreen },
  { key: 'today', label: 'Today', icon: 'checkmark-done', Screen: TodayScreen },
  { key: 'quit', label: 'Quit', icon: 'hourglass', Screen: QuitScreen },
  { key: 'journal', label: 'Journal', icon: 'book', Screen: JournalScreen },
  { key: 'stats', label: 'Progress', icon: 'stats-chart', Screen: StatsScreen },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function TabBar({ active, onChange }: { active: TabKey; onChange: (k: TabKey) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
      {TABS.map((t, i) => {
        const on = t.key === active;
        const icon = (on ? t.icon : `${t.icon}-outline`) as keyof typeof Ionicons.glyphMap;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityLabel={`${t.label}, tab ${i + 1} of ${TABS.length}`}
            aria-selected={on}
            style={styles.tab}
          >
            <Ionicons name={icon} size={24} color={on ? colors.accentText : colors.muted} />
            <Text style={[styles.tabLabel, on && { color: colors.accentText }]} maxFontSizeMultiplier={1.3}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Home() {
  const { state, markStageSeen } = useStore();
  const [tab, setTab] = useState<TabKey>('alter');
  // Tabs stay loaded once visited, so drafts and scroll positions survive switching.
  const [visited, setVisited] = useState<TabKey[]>(['alter']);
  const openTab = (k: TabKey) => {
    setTab(k);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
  };
  if (!state) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!state.onboarded) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="light" />
        <OnboardingScreen />
      </SafeAreaView>
    );
  }
  const stage = stageIndexFor(levelInfo(computeXp(state)).level);
  const evolved = stage > (state.seenStage ?? 0);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <StatusBar style="light" />
      {TABS.filter((t) => visited.includes(t.key)).map(({ key, Screen }) => {
        const on = key === tab;
        return (
          <View
            key={key}
            style={on ? styles.page : styles.hidden}
            accessibilityElementsHidden={!on}
            importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
          >
            <Screen />
          </View>
        );
      })}
      <TabBar active={tab} onChange={openTab} />
      <EvolutionModal
        visible={evolved}
        stage={stage}
        name={state.alterName}
        onClose={() => {
          markStageSeen(stage);
          openTab('alter');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  page: { flex: 1 },
  hidden: { display: 'none' },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 44 },
  tabLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
