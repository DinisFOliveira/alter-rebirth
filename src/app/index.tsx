import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Dimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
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

const MARK_WIDTH = 22;

/** How long after opening (or coming back) the app keeps checking that it fills the screen. */
const FIT_FOR = 15 * 1000;

type TabBarProps = {
  active: TabKey;
  onChange: (k: TabKey) => void;
  /** How far the pages are scrolled, so the marker follows a swipe as it happens. */
  scrollX: Animated.Value;
  pageWidth: number;
};

function TabBar({ active, onChange, scrollX, pageWidth }: TabBarProps) {
  const insets = useSafeAreaInsets();
  // The bar is as wide as a page, so one page of scroll moves the marker by one tab.
  const w = Math.max(pageWidth, 1);
  const tabW = w / TABS.length;
  const first = (tabW - MARK_WIDTH) / 2;
  const markX = scrollX.interpolate({
    inputRange: [0, w * (TABS.length - 1)],
    outputRange: [first, first + tabW * (TABS.length - 1)],
    extrapolate: 'clamp',
  });
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
      {/* Expo Go on iOS can leave a strip under the app; the bar's colour carries on below its edge to cover it. */}
      {Platform.OS === 'ios' ? <View pointerEvents="none" style={styles.tabBarBelow} /> : null}
      {/* A short bar along the top edge marks the open tab, and slides with the pages. */}
      <Animated.View pointerEvents="none" style={[styles.tabMark, { transform: [{ translateX: markX }] }]} />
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
  const { state, markStageSeen, finishTimer } = useStore();
  // The app opens on your alter: the big cover first, then the Alter tab underneath.
  const [tab, setTab] = useState<TabKey>('alter');
  // Tabs stay loaded once visited, so drafts and scroll positions survive switching.
  const [visited, setVisited] = useState<TabKey[]>(['alter']);
  const index = TABS.findIndex((t) => t.key === tab);

  // The tabs are pages side by side: swipe left or right to move between them, or tap the tab bar.
  const { width: winW, height: winH } = useWindowDimensions();
  // The pager's own size, measured once it is laid out; the window size until then.
  const [pageSize, setPageSize] = useState({ w: winW, h: winH });
  const pager = useRef<ScrollViewInstance>(null);
  const pageW = useRef(winW);
  // The page the pager shows or is heading to. A swipe sets it first, so the tab change it
  // causes doesn't scroll the pages again.
  const shown = useRef(index);
  // While the pages scroll to a tab that was tapped, the page in between doesn't count.
  const scrollingTo = useRef<number | null>(null);
  const [startOffset] = useState(() => ({ x: index * winW, y: 0 }));
  const [scrollX] = useState(() => new Animated.Value(index * winW));
  const onPagerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    scrollX.setValue(x);
    const w = pageW.current;
    if (scrollingTo.current !== null) {
      if (Math.abs(x - scrollingTo.current * w) < 1) scrollingTo.current = null;
      return;
    }
    // The tab changes once a swipe is past the middle of the page.
    const i = Math.min(TABS.length - 1, Math.max(0, Math.round(x / w)));
    if (i === shown.current) return;
    shown.current = i;
    const k = TABS[i].key;
    setTab(k);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
  };
  // A tab chosen any other way (the tab bar, a link, coming back to the app): the pages follow.
  // Next door they slide over; further away they jump, like a tab bar.
  useEffect(() => {
    if (index === shown.current) return;
    const from = shown.current;
    shown.current = index;
    scrollingTo.current = index;
    pager.current?.scrollTo({ x: index * pageW.current, y: 0, animated: Math.abs(from - index) === 1 });
    // In case the scroll never reports reaching the page.
    const id = setTimeout(() => {
      if (scrollingTo.current === index) scrollingTo.current = null;
    }, 800);
    return () => clearTimeout(id);
  }, [index]);
  // Pages are as wide as the pager; when that changes (or on the first layout), line the open one up again.
  useEffect(() => {
    pageW.current = pageSize.w;
    pager.current?.scrollTo({ x: shown.current * pageSize.w, y: 0, animated: false });
  }, [pageSize.w]);
  // The pages next to the open one load a moment later, so a swipe always lands on a ready page.
  useEffect(() => {
    const near = [TABS[index - 1]?.key, TABS[index + 1]?.key].filter((k): k is TabKey => !!k);
    const id = setTimeout(() => setVisited((v) => (near.every((k) => v.includes(k)) ? v : [...v, ...near.filter((k) => !v.includes(k))])), 300);
    return () => clearTimeout(id);
  }, [index]);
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
  // Expo Go on iOS lays the app out above its "Loading project…" bar while it opens, and only takes
  // the full screen at the next change to the view tree (closing the cover did it). Until the app
  // fills the window, a tiny invisible view comes and goes every moment; it stops once it fits.
  const [shortBy, setShortBy] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [fitUntil, setFitUntil] = useState(() => Date.now() + FIT_FOR);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const id = setTimeout(() => {
      // The first moments always, as the window may report the short size too; after that only while short.
      const soon = Date.now() < fitUntil - FIT_FOR + 3000;
      if (Date.now() < fitUntil && (soon || shortBy >= 1)) setNudge((n) => !n);
    }, 400);
    return () => clearTimeout(id);
  }, [nudge, shortBy, fitUntil]);
  // Coming back after a while counts as opening the app again; a quick look at another app doesn't.
  useEffect(() => {
    let awaySince = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') awaySince = Date.now();
      if (s !== 'active') return;
      setFitUntil(Date.now() + FIT_FOR);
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
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.bg }}
      edges={['top']}
      onLayout={(e) => setShortBy(Math.max(0, Math.round(Dimensions.get('window').height - e.nativeEvent.layout.height)))}
    >
      <StatusBar style="light" />
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollsToTop={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={startOffset}
        scrollEventThrottle={16}
        onScroll={onPagerScroll}
        // Grabbing the pages mid-slide hands them back to the finger.
        onScrollBeginDrag={() => {
          scrollingTo.current = null;
        }}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (w !== pageSize.w || h !== pageSize.h) setPageSize({ w, h });
        }}
        style={styles.pager}
      >
        {TABS.map(({ key, Screen }) => {
          const on = key === tab;
          return (
            <View
              key={key}
              style={{ width: pageSize.w, height: pageSize.h }}
              accessibilityElementsHidden={!on}
              importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
            >
              {visited.includes(key) ? <Screen /> : null}
            </View>
          );
        })}
      </ScrollView>
      <TabBar active={tab} onChange={openTab} scrollX={scrollX} pageWidth={pageSize.w} />
      {nudge ? <View pointerEvents="none" style={styles.settle} /> : null}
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
  settle: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  pager: { flex: 1 },
  tab: { flex: 1, alignItems: 'center', minHeight: 44 },
  tabMark: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MARK_WIDTH,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.accentText,
  },
  tabLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 3 },
});
