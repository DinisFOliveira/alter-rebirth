import { StatusBar } from 'expo-status-bar';
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { Animated, AppState, type GestureResponderEvent, Keyboard, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { stageIndexFor, wornStage } from '../features/alter';
import { nowHHMM } from '../features/clock';
import { coachSays } from '../features/CoachCard';
import AlterCover from '../features/AlterCover';
import EvolutionModal from '../features/EvolutionModal';
import { addDays, dayKey } from '../features/dates';
import { runningTimer } from '../features/habitTimers';
import { justTapped, onTap, tabFor, waitingTab } from '../features/links';
import { useNow } from '../features/now';
import { catInfo, eur, guessCat } from '../features/money';
import { showMoney } from '../features/moneyLock';
import { leftToday } from '../features/moneyUi';
import NightMode from '../features/NightMode';
import { BarScrollContext, PageContext, scrollPageToTop, SeenContext, TabContext } from '../features/nav';
import { challengeToCheer } from '../features/insights';
import { weightToCheer } from '../features/nutrition';
import { fmtKg } from '../features/planUi';
import { quitToCheer } from '../features/life';
import { blockHours } from '../features/focusRules';
import PartyHost, { celebrate } from '../features/Party';
import { shortDate } from '../features/plan';
import { isFirstDay } from '../features/program';
import { blockXp } from '../features/progression';
import { syncReminders } from '../features/reminders';
import { reminderKey } from '../features/remindersConfig';
import { isReviewed, lateReview } from '../features/review';
import HabitCheer from '../features/HabitCheer';
import FocusCheer from '../features/FocusCheer';
import ReviewSheet, { REVIEW_FROM_HOUR } from '../features/ReviewSheet';
import ReviewToast from '../features/ReviewToast';
import { NIGHT_SCREEN, inNight } from '../features/sleep';
import { onSpendLink } from '../features/spendLink';
import { useSheetOpen } from '../features/sheets';
import GotSheet from '../features/GotSheet';
import { accountForCard } from '../features/payFrom';
import SpendSheet from '../features/SpendSheet';
import AlterScreen from '../features/screens/AlterScreen';
import MoneyScreen from '../features/screens/MoneyScreen';
import StatsScreen from '../features/screens/StatsScreen';
import TodayScreen from '../features/screens/TodayScreen';
import TrainScreen from '../features/screens/TrainScreen';
import { computeXp, levelInfo, PageStore, useStore } from '../features/store';
import TabBar from '../features/TabBar';
import { countSets, forgottenWorkout, isTraining, sessionName } from '../features/training';
import { setAlterStyle } from '../features/alterStyle';
import { colors, setAccent } from '../features/theme';
import ToastHost, { showToast } from '../features/toast';

// Icons whose filled form is the outline turned inside out, like Instagram's: the open tab is a
// solid white shape with its detail cut out (a tick in a box, a pulse in a heart).
const TABS = [
  { key: 'today', label: 'Today', icon: 'checkbox', Screen: TodayScreen },
  { key: 'train', label: 'Train', icon: 'fitness', Screen: TrainScreen },
  { key: 'alter', label: 'Alter', icon: 'sparkles', Screen: AlterScreen },
  { key: 'money', label: 'Money', icon: 'wallet', Screen: MoneyScreen },
  { key: 'stats', label: 'Progress', icon: 'stats-chart', Screen: StatsScreen },
] as const;

type TabKey = (typeof TABS)[number]['key'];

// Like Instagram: while you swipe, the tabs slide past as cards, a black strip between them and
// their corners rounded like the screen's. At rest the open card fills the screen, corners square.
const GAP = 10;
const CARD_RADIUS = 44;

/** Away from the app longer than this, and it opens on the alter again. */
const COVER_AFTER_AWAY = 10 * 60 * 1000;

/** One of the tabs. It stays loaded behind the others, where it has nothing to hurry for. */
function Page({ name, Screen, seen, worn }: { name: TabKey; Screen: ComponentType; seen: boolean; worn: string }) {
  return (
    <PageContext.Provider value={name}>
      <SeenContext.Provider value={seen}>
        <PageStore later={!seen}>
          <Screen key={worn} />
        </PageStore>
      </SeenContext.Provider>
    </PageContext.Provider>
  );
}

export default function Home() {
  const { state, markStageSeen, finishTimer, finishHabitTimer, setPref, addSpend, markQuitCheered, finishWorkout, setNutritionGoal } = useStore();
  // The app opens on your alter: the big cover first, then the Alter tab underneath.
  // Opened from a notification or a shortcut on the Home Screen, it goes straight to what was tapped.
  const [tab, setTab] = useState<TabKey>(() => (waitingTab() as TabKey | null) ?? 'alter');
  // Tabs stay loaded once visited, so drafts and scroll positions survive switching.
  const [visited, setVisited] = useState<TabKey[]>(() => [tab]);
  const index = TABS.findIndex((t) => t.key === tab);

  const ready = !!state;

  // The tabs are pages side by side: swipe left or right to move between them, or tap the tab bar.
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  // The pager's own size, measured once it is laid out; until then the window's. It runs a strip
  // wider than the screen, so each page is a card plus the gap after it.
  const [pageSize, setPageSize] = useState({ w: winW + GAP, h: winH });
  const pager = useRef<ScrollViewInstance>(null);
  const pageW = useRef(winW + GAP);
  // The page the pager shows or is heading to. A swipe sets it first, so the tab change it
  // causes doesn't scroll the pages again.
  const shown = useRef(index);
  // While the pages scroll to a tab that was tapped, the page in between doesn't count.
  const scrollingTo = useRef<number | null>(null);
  const [startOffset] = useState(() => ({ x: index * (winW + GAP), y: 0 }));
  const [scrollX] = useState(() => new Animated.Value(index * (winW + GAP)));
  // The cards' corners: square at rest, rounded as soon as the pages move.
  const corner =
    pageSize.w > 80
      ? Animated.modulo(scrollX, pageSize.w).interpolate({
          inputRange: [0, 30, pageSize.w - 30, pageSize.w],
          outputRange: [0, CARD_RADIUS, CARD_RADIUS, 0],
          extrapolate: 'clamp',
        })
      : 0;
  const onPagerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const w = pageW.current;
    // Hidden under a sheet the pager can measure 0 wide: nothing to follow then. A browser also says it went back to 0.
    if (!(w > 0) || e.nativeEvent.layoutMeasurement?.width === 0) return;
    const x = e.nativeEvent.contentOffset.x;
    scrollX.setValue(x);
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
  // A finger that goes sideways is a swipe, never a tap. Left alone, the button under it lets go only once the pages have
  // moved, so a quick flick (or one on the first or last page, which can't move) would also press it.
  const touchFrom = useRef({ x: 0, y: 0 });
  const swipeNotTap = {
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      touchFrom.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      return false;
    },
    // Past the 10 points iOS itself needs to start a scroll, so the rows that scroll sideways still do.
    onMoveShouldSetResponderCapture: (e: GestureResponderEvent) => {
      const dx = Math.abs(e.nativeEvent.pageX - touchFrom.current.x);
      return dx > 12 && dx > Math.abs(e.nativeEvent.pageY - touchFrom.current.y);
    },
  };
  // A tab chosen any other way (the tab bar, a link, coming back to the app): the pages follow.
  // Next door they slide over; further away they jump, like a tab bar.
  useEffect(() => {
    if (index === shown.current) return;
    const from = shown.current;
    shown.current = index;
    scrollingTo.current = index;
    pager.current?.scrollTo({ x: index * pageW.current, y: 0, animated: Math.abs(from - index) === 1 });
    // In case the slide never got to the page (nor a finger took it): there at once.
    const id = setTimeout(() => {
      if (scrollingTo.current !== index) return;
      pager.current?.scrollTo({ x: index * pageW.current, y: 0, animated: false });
      scrollingTo.current = null;
    }, 800);
    return () => clearTimeout(id);
  }, [index]);
  // Pages are as wide as the pager; when that changes (or on the first layout), line the open one up again.
  // Also once the pages are there: a browser doesn't know contentOffset and would start on an empty one.
  useEffect(() => {
    pageW.current = pageSize.w;
    pager.current?.scrollTo({ x: shown.current * pageSize.w, y: 0, animated: false });
  }, [pageSize.w, ready]);
  // Like Instagram, the tab bar shrinks while the open page is scrolled down and grows back when
  // it is scrolled up, back at the top, or on another tab. The pages report their scrolling here.
  const [bar] = useState(() => {
    const mini = new Animated.Value(0);
    let lastY: number | null = null;
    let small = false;
    const shrink = (to: boolean) => {
      if (small === to) return;
      small = to;
      Animated.spring(mini, { toValue: to ? 1 : 0, speed: 16, bounciness: 4, useNativeDriver: false }).start();
    };
    return {
      mini,
      reset: () => {
        lastY = null;
        shrink(false);
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const y = e.nativeEvent.contentOffset.y;
        const dy = lastY === null ? 0 : y - lastY;
        lastY = y;
        if (y <= 8) shrink(false);
        else if (dy > 4) shrink(true);
        else if (dy < -4) shrink(false);
      },
    };
  });
  useEffect(() => bar.reset(), [index, bar]);
  // The pages next to the open one load a moment later, so a swipe always lands on a ready page.
  useEffect(() => {
    const near = [TABS[index - 1]?.key, TABS[index + 1]?.key].filter((k): k is TabKey => !!k);
    const id = setTimeout(() => setVisited((v) => (near.every((k) => v.includes(k)) ? v : [...v, ...near.filter((k) => !v.includes(k))])), 300);
    return () => clearTimeout(id);
  }, [index]);
  // The page you left goes on moving until it has slid away.
  const [left, setLeft] = useState(tab);
  useEffect(() => {
    const id = setTimeout(() => setLeft(tab), 500);
    return () => clearTimeout(id);
  }, [tab]);
  // The review is a sheet, not a tab: openTab('review') opens it.
  const [reviewOpen, setReviewOpen] = useState(false);
  // The day the reminder is about (today, or yesterday left unreviewed); null when there is none.
  const [reviewToast, setReviewToast] = useState<string | null>(null);
  // The day the sheet reviews; null is today.
  const [reviewDay, setReviewDay] = useState<string | null>(null);
  // So is logging a spend: openTab('spend'), with what it starts from (see SpendSheet).
  const [spend, setSpend] = useState<object | null>(null);
  const [got, setGot] = useState<object | null>(null); // and money you received: openTab('got')
  const openTab = (k: TabKey | 'review' | 'spend' | 'got', what?: object) => {
    if (k === 'got') {
      setGot(what ?? {});
      return;
    }
    if (k === 'spend') {
      setSpend(what ?? {});
      return;
    }
    if (k === 'review') {
      setReviewDay(state ? lateReview(state, new Date()) : null);
      setReviewOpen(true);
      return;
    }
    if (k === tab) {
      // The open tab again: its page goes back to the top.
      pager.current?.scrollTo({ x: index * pageW.current, y: 0, animated: true });
      scrollPageToTop(k);
      return;
    }
    // The pages stay as you left them, so a field you were in would keep the keyboard up over the next one.
    Keyboard.dismiss();
    setTab(k);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
  };
  const [cover, setCover] = useState(() => !waitingTab());
  // Coming back after a while counts as opening the app again; a quick look at another app doesn't. Nor does a
  // long rest in a workout, or a focus timer: you come back to where you were.
  const busy = !!state && (!!state.timer || isTraining(state.training));
  useEffect(() => {
    let awaySince = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') awaySince = Date.now();
      if (s !== 'active') return;
      if (awaySince && Date.now() - awaySince > COVER_AFTER_AWAY && !busy && !justTapped()) {
        setCover(true);
        setTab('alter');
        setVisited((v) => (v.includes('alter') ? v : [...v, 'alter']));
      }
      awaySince = 0;
    });
    return () => sub.remove();
  }, [busy]);
  // A notification or a widget on the Home Screen was tapped (see links.js). The food diary opens its sheet
  // itself (CaloriesView), and Today scrolls to the habits.
  useEffect(() => {
    if (!ready) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stop = onTap('shell', (action: string, about?: string) => {
      const k = tabFor(action) as TabKey;
      if (k !== 'alter') setCover(false);
      if (k === 'train') setPref('trainView', action === 'workout' || action === 'friends' ? 'workout' : 'calories');
      if (action === 'wallet' || action === 'unblur') setPref('moneyView', 'wallet');
      setTab(k);
      setVisited((v) => (v.includes(k) ? v : [...v, k]));
      clearTimeout(timer);
      if (action !== 'spend' && action !== 'review' && action !== 'unblur') return;
      // A moment for the app to be on screen: iOS won't open a sheet over an app still arriving.
      timer = setTimeout(() => {
        if (action === 'spend') {
          setSpend({});
          return;
        }
        if (action === 'unblur') {
          showMoney();
          return;
        }
        // Last night's reminder, tapped after midnight, is about the day that just ended.
        setReviewDay(about === dayKey(addDays(new Date(), -1)) ? about : null);
        setReviewOpen(true);
      }, 350);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  // A payment Shortcuts sent over: logged at once, unless the amount is missing or isn't in euros.
  const heardSpend = useRef<(s: { amount: number | null; place: string; foreign: boolean }) => void>(() => {});
  useEffect(() => {
    heardSpend.current = ({ amount, place, foreign }) => {
      if (!state) return;
      if (!amount || foreign) {
        setSpend({ note: place, ...(amount ? { amount } : {}) });
        return;
      }
      const day = dayKey();
      const cat = guessCat(state, place);
      const entry = { day, amount, cat, note: place || undefined, src: 'pay', acc: accountForCard(state.money, '') ?? undefined };
      const id = addSpend(day, amount, cat, entry);
      const after = { ...state, money: { ...state.money, log: [...state.money.log, { ...entry, id }] } };
      showToast(`${catInfo(cat).emoji} ${eur(amount)}${place ? ` at ${place}` : ''}${leftToday(after, day)}`, { label: 'Change', onPress: () => setSpend({ entry: { ...entry, id } }) });
    };
  });
  const sheetOpen = useSheetOpen();
  useEffect(() => (ready ? onSpendLink((s: Parameters<typeof heardSpend.current>[0]) => heardSpend.current(s)) : undefined), [ready]);
  // Before anything reads the name or the colour of a level.
  const look = setAlterStyle(state?.prefs?.alterStyle);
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
    if (!timerOver) return;
    finishTimer();
    // With the Focus sheet open, the sheet itself says so.
    if (state?.timer?.mode !== 'focus' || sheetOpen) return;
    // A round number of hours has a party of its own (FocusCheer).
    if (blockHours(state, state.timer)) return;
    const { startedAt, endsAt } = state.timer;
    const xp = blockXp(state, state.timer);
    celebrate({ key: `focus-${endsAt}`, text: `${xp ? `+${xp} XP  ·  ` : ''}${Math.round((endsAt - startedAt) / 60000)} min of focus` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerOver]);
  // The same for a habit's countdown (Today counts it to the second while it is on screen).
  const habitTimer = state ? runningTimer(state) : null;
  const habitTimerOver = !!habitTimer && now.getTime() >= habitTimer.endsAt;
  useEffect(() => {
    if (habitTimerOver) finishHabitTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitTimerOver]);
  // At night the sleep screen opens the app instead of the cover; the cover would only sit under it.
  const night = NIGHT_SCREEN && !!state && !state.reminders?.nightOff && inNight(state, nowHHMM(now));
  // With something your coach asks for, the place to do it is under the cover, not your alter.
  const says = state && cover ? coachSays(state, now, 1) : null;
  const asking = !!says && 'habit' in says && !!says.habit;
  // Nor in an empty app: that is where it starts.
  const empty = !!state && cover && !state.habits.length;
  if ((asking || empty) && tab !== 'today') {
    setTab('today');
    if (!visited.includes('today')) setVisited([...visited, 'today']);
  }
  // A quit that reached a milestone gets its party once the app is in view.
  const inView = !!state && !night && !cover && !sheetOpen;
  const cheer = inView ? quitToCheer(state.quits, now.getTime()) : null;
  const cheerKey = cheer ? `quit-${cheer.id}-${cheer.at}` : ''; // two quits started together get there together
  useEffect(() => {
    if (!cheer) return;
    celebrate({ key: cheerKey, text: `${state?.quits.find((q: { id: string }) => q.id === cheer.id)?.name}: ${cheer.label} clean` });
    markQuitCheered(cheer.id, cheer.at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheerKey]);
  // So does a finished challenge: 30 days of protein deserve more than a tick in Settings.
  const won = inView && !cheer ? challengeToCheer(state, today) : null;
  useEffect(() => {
    if (!won) return;
    celebrate({ key: `challenge-${won.key}`, text: `${won.title}: challenge complete` });
    setPref('challengesCheered', [...(state?.prefs?.challengesCheered || []), won.key]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won?.key]);
  // And the weight you were after, once for each goal.
  const weight = inView && !cheer && !won ? weightToCheer(state, today) : null;
  useEffect(() => {
    if (!weight) return;
    celebrate({ key: `weight-${weight.kg}`, text: `You got to ${fmtKg(weight.kg)} kg. Now you eat to stay there.` });
    setNutritionGoal({ ...state?.nutrition.goal, cheered: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weight?.kg]);
  // A workout you forgot to finish counts anyway: only the sets you ticked, on its own day.
  const forgotten = inView ? forgottenWorkout(state.training, now.getTime()) : null;
  useEffect(() => {
    if (!forgotten || !state) return;
    const w = state.training.sessions[forgotten];
    finishWorkout(forgotten, { tickedOnly: true });
    const sets = countSets(w);
    showToast(`💪 ${sessionName(w)} from ${forgotten === dayKey(addDays(now, -1)) ? 'yesterday' : shortDate(forgotten)} finished for you: ${sets} set${sets === 1 ? '' : 's'}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forgotten]);
  // Set while rendering, not in an effect, so the cover never shows for a frame first.
  if (night && cover) setCover(false);
  const remindKey = state ? reminderKey(state, today) : null;
  useEffect(() => {
    if (remindKey && state) syncReminders(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remindKey]);
  if (!state) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const evolved = stage > seen;
  // The app wears the colour of the alter you equipped, or the last you have seen: it changes as the level-up closes (or
  // with another alter or style), and every screen is mounted again to pick it up.
  const wearing = wornStage(state, Math.min(stage, seen));
  setAccent(wearing, look);
  const worn = `${look}${wearing}`;
  // First time this alter is reached: it starts as a black silhouette. Reached again after a relapse: no silhouette.
  const firstTime = stage > Math.max(state.bestStage ?? 0, seen);
  // Every opening of the app (once the alter slides away) brings a soft reminder of a review left
  // undone: today's from two hours before the day ends, and before that yesterday's, if it was
  // skipped (only days the app was already in use). Skipping it costs nothing.
  const yesterday = dayKey(addDays(now, -1));
  const usedSince = state.program?.judgeFrom ?? today;
  // The first day, with nothing done yet, has nothing to review. Nor has an app with no habits.
  const didToday = !!state.completions[today]?.length || !!state.body.food[today] || countSets(state.training.sessions[today]) > 0;
  // Yesterday isn't brought up before you have done a first one: nobody told you there was a review.
  const everReviewed = Object.values(state.journal).some(isReviewed);
  const reviewDue = !state.habits.length
    ? null
    : now.getHours() >= REVIEW_FROM_HOUR
      ? isReviewed(state.journal[today]) || (isFirstDay(state, today) && !didToday) ? null : today
      : yesterday >= usedSince && !isReviewed(state.journal[yesterday]) && everReviewed ? yesterday : null;
  const openApp = () => {
    setCover(false);
    if (reviewDue) setReviewToast(reviewDue);
  };
  return (
    <TabContext.Provider value={openTab}>
    <BarScrollContext.Provider value={bar.onScroll}>
    <View style={styles.root}>
      <StatusBar style="light" />
      {/* The gesture handler's ScrollView, so a food row swiped left takes the swipe instead of the pages. */}
      <GestureScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        keyboardDismissMode="on-drag"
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
        // Where the pages came to rest, in case the last scroll event was skipped: the corners square up.
        onMomentumScrollEnd={(e) => scrollX.setValue(e.nativeEvent.contentOffset.x)}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (!(w > 0 && h > 0)) return;
          if (w !== pageSize.w || h !== pageSize.h) setPageSize({ w, h });
          // A browser forgets where the pages were while a sheet hides them.
          else if (Platform.OS === 'web') pager.current?.scrollTo({ x: shown.current * w, y: 0, animated: false });
        }}
        style={styles.pager}
      >
        {TABS.map(({ key, Screen }) => {
          const on = key === tab;
          const read = on && !cover; // for a screen reader: under the cover there is nothing yet
          return (
            <View
              key={key}
              {...swipeNotTap}
              style={{ width: pageSize.w, height: pageSize.h }}
              accessibilityElementsHidden={!read}
              importantForAccessibility={read ? 'auto' : 'no-hide-descendants'}
            >
              <Animated.View style={[styles.card, { width: pageSize.w - GAP, paddingTop: insets.top, borderRadius: corner }]}>
                {visited.includes(key) ? <Page name={key} Screen={Screen} seen={!cover && (on || key === left)} worn={worn} /> : null}
              </Animated.View>
            </View>
          );
        })}
      </GestureScrollView>
      {/* Floats over the pages, like Instagram: the pages run on under it. */}
      <TabBar key={`bar${worn}`} tabs={TABS} active={tab} onChange={openTab} mini={bar.mini} />
      <ToastHost key={`toast${worn}`} />
      {/* Always mounted; it only hides once you're in. */}
      <AlterCover key={`cover${worn}`} shown={cover && !night} onOpen={openApp} />
      <NightMode key={`night${worn}`} />
      {reviewToast ? (
        <ReviewToast
          yesterday={reviewToast !== today}
          first={!everReviewed}
          onReview={() => {
            setReviewDay(reviewToast === today ? null : reviewToast);
            setReviewOpen(true);
          }}
          onClose={() => setReviewToast(null)}
        />
      ) : null}
      <ReviewSheet key={`review${worn}`} visible={reviewOpen} day={reviewDay} onClose={() => setReviewOpen(false)} />
      <SpendSheet key={`spend${worn}`} open={spend} onClose={() => setSpend(null)} />
      <GotSheet key={`got${worn}`} open={got} onClose={() => setGot(null)} />
      <HabitCheer on={inView && !evolved} />
      <FocusCheer on={inView && !evolved} />
      <PartyHost />
      {/* After the cover and any sheet, so the level-up isn't hidden under them. */}
      <EvolutionModal
        key={`evolution${look}`}
        visible={evolved && !cover && !sheetOpen}
        firstTime={firstTime}
        stage={stage}
        wearing={wearing}
        name={state.alterName}
        onClose={(equip: boolean) => {
          // Equipped, it is the one of your level and goes on changing with it. Kept, the old one stays until you say so.
          setPref('alterStage', equip ? null : wearing);
          markStageSeen(stage);
          openTab('alter');
        }}
      />
    </View>
    </BarScrollContext.Provider>
    </TabContext.Provider>
  );
}

const styles = StyleSheet.create({
  // 'hidden' still lets a browser scroll it by the gap, to bring something into view.
  root: { flex: 1, backgroundColor: '#000', overflow: Platform.OS === 'web' ? ('clip' as 'hidden') : 'hidden' },
  pager: { flex: 1, marginRight: -GAP },
  card: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
});
