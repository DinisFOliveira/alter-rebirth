import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { stageIndexFor } from '../features/alter';
import AlterCover from '../features/AlterCover';
import EvolutionModal from '../features/EvolutionModal';
import { addDays, dayKey } from '../features/dates';
import { useNow } from '../features/now';
import NightMode from '../features/NightMode';
import { TabContext } from '../features/nav';
import { syncReminders } from '../features/reminders';
import { reminderKey } from '../features/remindersConfig';
import { isReviewed } from '../features/review';
import ReviewSheet, { REVIEW_FROM_HOUR } from '../features/ReviewSheet';
import ReviewToast from '../features/ReviewToast';
import AlterScreen from '../features/screens/AlterScreen';
import MoneyScreen from '../features/screens/MoneyScreen';
import StatsScreen from '../features/screens/StatsScreen';
import TodayScreen from '../features/screens/TodayScreen';
import TrainScreen from '../features/screens/TrainScreen';
import { computeXp, levelInfo, useStore } from '../features/store';
import { colors } from '../features/theme';

const TABS = [
  { key: 'today', label: 'Today', icon: 'checkmark-done', Screen: TodayScreen },
  { key: 'train', label: 'Train', icon: 'barbell', Screen: TrainScreen },
  { key: 'alter', label: 'Alter', icon: 'sparkles', Screen: AlterScreen },
  { key: 'money', label: 'Money', icon: 'wallet', Screen: MoneyScreen },
  { key: 'stats', label: 'Progress', icon: 'stats-chart', Screen: StatsScreen },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/** Away from the app longer than this, and it opens on the alter again. */
const COVER_AFTER_AWAY = 10 * 60 * 1000;

function TabBar({ active, onChange }: { active: TabKey; onChange: (k: TabKey) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
      {/* Expo Go on iOS can leave a strip under the app; the bar's colour carries on below its edge to cover it. */}
      {Platform.OS === 'ios' ? <View pointerEvents="none" style={styles.tabBarBelow} /> : null}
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
            {/* A short bar along the top edge marks the open tab. */}
            <View style={[styles.tabMark, on && { backgroundColor: colors.accentText }]} />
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
  const { state, markStageSeen, finishTimer } = useStore();
  // The app opens on your alter: the big cover first, then the Alter tab underneath.
  const [tab, setTab] = useState<TabKey>('alter');
  // Tabs stay loaded once visited, so drafts and scroll positions survive switching.
  const [visited, setVisited] = useState<TabKey[]>(['alter']);
  // The review is a sheet, not a tab: openTab('review') opens it.
  const [reviewOpen, setReviewOpen] = useState(false);
  // The day the reminder is about (today, or yesterday left unreviewed); null when there is none.
  const [reviewToast, setReviewToast] = useState<string | null>(null);
  // The day the sheet reviews; null is today.
  const [reviewDay, setReviewDay] = useState<string | null>(null);
  const openTab = (k: TabKey | 'review') => {
    if (k === 'review') {
      setReviewDay(null);
      setReviewOpen(true);
      return;
    }
    setTab(k);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
  };
  const [cover, setCover] = useState(true);
  // Coming back after a while counts as opening the app again; a quick look at another app doesn't.
  useEffect(() => {
    let awaySince = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') awaySince = Date.now();
      if (s !== 'active') return;
      if (awaySince && Date.now() - awaySince > COVER_AFTER_AWAY) {
        setCover(true);
        setTab('alter');
        setVisited((v) => (v.includes('alter') ? v : [...v, 'alter']));
      }
      awaySince = 0;
    });
    return () => sub.remove();
  }, []);
  const stage = state ? stageIndexFor(levelInfo(computeXp(state)).level) : 0;
  const seen = state?.seenStage ?? 0;
  // A relapse can cost an evolution; lower the "seen" stage so evolving again is celebrated again.
  useEffect(() => {
    if (state && stage < seen) markStageSeen(stage);
  }, [state, stage, seen, markStageSeen]);
  // Reminders are rescheduled on launch and whenever they should change (settings, today's progress).
  // The day is part of the key, so reminders are rescheduled after midnight too.
  const now = useNow();
  const today = dayKey(now);
  // A focus timer that ended while the app was closed or on another screen is counted here.
  const timerOver = !!state?.timer && now.getTime() >= state.timer.endsAt;
  useEffect(() => {
    if (timerOver) finishTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerOver]);
  const remindKey = state ? reminderKey(state, today) : null;
  useEffect(() => {
    if (remindKey && state) syncReminders(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remindKey]);
  if (!state) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const evolved = stage > seen;
  // First time this alter is reached: it starts as a black silhouette. Reached again after a relapse: no silhouette.
  const firstTime = stage > Math.max(state.bestStage ?? 0, seen);
  // Every opening of the app (once the alter slides away) brings a soft reminder of a review left
  // undone: today's from two hours before the day ends, and before that yesterday's, if it was
  // skipped (only days the app was already in use). Skipping it costs nothing.
  const yesterday = dayKey(addDays(now, -1));
  const usedSince = state.program?.judgeFrom ?? today;
  const reviewDue =
    now.getHours() >= REVIEW_FROM_HOUR
      ? isReviewed(state.journal[today]) ? null : today
      : yesterday >= usedSince && !isReviewed(state.journal[yesterday]) ? yesterday : null;
  const openApp = () => {
    setCover(false);
    if (reviewDue) setReviewToast(reviewDue);
  };
  return (
    <TabContext.Provider value={openTab}>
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
      {cover ? <AlterCover onOpen={openApp} /> : null}
      <NightMode />
      {reviewToast ? (
        <ReviewToast
          yesterday={reviewToast !== today}
          onReview={() => {
            setReviewDay(reviewToast === today ? null : reviewToast);
            setReviewOpen(true);
          }}
          onClose={() => setReviewToast(null)}
        />
      ) : null}
      <ReviewSheet visible={reviewOpen} day={reviewDay} onClose={() => setReviewOpen(false)} />
      <EvolutionModal
        visible={evolved}
        firstTime={firstTime}
        stage={stage}
        name={state.alterName}
        onClose={() => {
          markStageSeen(stage);
          openTab('alter');
        }}
      />
    </SafeAreaView>
    </TabContext.Provider>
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
  tabBarBelow: { position: 'absolute', left: 0, right: 0, top: '100%', height: 300, backgroundColor: colors.card },
  page: { flex: 1 },
  hidden: { display: 'none' },
  tab: { flex: 1, alignItems: 'center', minHeight: 44 },
  tabMark: { width: 22, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, marginTop: -10, marginBottom: 7 },
  tabLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 3 },
});
