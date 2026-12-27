import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, LayoutAnimation, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import KeyboardRoom from '../KeyboardRoom';
import SuggestedHabits from '../SuggestedHabits';
import { playSound } from '../tickSound';
import { useHabitTick } from '../useHabitTick';
import HabitList from '../HabitList';
import { askedYesterday, leftYesterday } from '../dayBack';
import { Button, Card, IconButton, KeyboardDoneBar, PromptModal, Segments, Title } from '../components';
import { accentStyles, colors, MIN_TAP, TAB_BAR_SPACE } from '../theme';
import { RULES, progression } from '../progression';
import { timesOf } from '../habitWeek';
import { addDays, dayKey, isWeekly, useStore } from '../store';
import { edited, goalOf, withGoal } from '../habitGoals';
import { timerOf } from '../habitTimers';
import { ensurePermission } from '../reminders';
import FocusSheet from '../FocusSheet';
import DoneForToday from '../DoneForToday';
import { dayOver } from '../dayOver';
import { AlterNote, AwayCard, DayLinks, NeverMissTwice, SocialCard, VacationBanner, WeekSummaryCard } from '../TodayExtras';
import DayRing from '../DayRing';
import { fireOf } from '../fire';
import GoalSheet from '../GoalSheet';
import HabitIcon from '../HabitIcon';
import { NewCardBanner } from '../MonthCards';
import NewestApp from '../NewestApp';
import { beenHere, goodThing } from '../hardDays';
import { moodNow } from '../insights';
import { stages, STATS, STAT_KEYS, stageIndexFor, wornStage } from '../alter';
import { onTap } from '../links';
import { TabContext, useBarScroll } from '../nav';
import { CaloriesMini } from '../CaloriesView';
import { MANY, automatic, wayOf } from '../habitReminders';
import { coreFor, programStatus } from '../program';
import { eats, isNewcomer } from '../newcomer';
import { useNow } from '../now';
import { isCustomPlan } from '../plan';
import CoachCard, { GuideQuestion, TidyCard } from '../CoachCard';
import { alterCalled, guideOf } from '../guide';
import QuietSheet from '../QuietSheet';
import SettingsSheet from '../SettingsSheet';
import { useHealth } from '../health';
import { habitLike, readyMade } from '../sameHabit';
import SleepCard from '../SleepCard';
import StartCard from '../StartCard';
import BedtimeCard, { asksBedtime } from '../BedtimeCard';
import SupportSheet from '../SupportSheet';
import { showToast } from '../toast';
import { YearReady } from '../YearDoor';
import TwinCard from '../TwinCard';
import { waterOn } from '../water';
import { BAD_DAY_EVERY, LOW_MOOD_DAYS, awayGap, badDayAvailable, lowMoodDays, minimumIds, minimumNames, timeOffNow } from '../wellbeing';

const HABIT_EMOJIS = [
  '💪', '🏋️', '🏃', '🤸', '💧', '🥗', '💊', '😴', '📚', '🗣️', '🧘', '☀️',
  '✍️', '📋', '🎯', '📵', '🧹', '🚿', '🧴', '🪥', '🙏', '⭐',
];
const STAT_CHOICES = STAT_KEYS.map((k) => ({
  key: k,
  label: `${STATS[k].icon} ${STATS[k].label}`,
  a11yLabel: STATS[k].label,
  color: STATS[k].color,
}));

/** Alert on the phone, confirm() in the browser (where Alert does nothing). */
function ask(title, text, okLabel, onOk, destructive) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}

${text}`)) onOk?.();
    return;
  }
  Alert.alert(title, text, onOk ? [{ text: 'Cancel', style: 'cancel' }, { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: onOk }] : undefined);
}

function greeting(h) {
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

// In words: the pixel font's numbers are hard to tell apart.
const OFF_LINE = { holiday: 'Enjoy it', ill: 'Get well' };
const COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export default function TodayScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, addHabit, updateHabit, setHabitGoal, setHabitTimes, deleteHabit, toggleCore, setBadDay, toggleHabitTimer, resetHabitTimer, finishHabitTimer, setPref } =
    useStore();
  const [focusOpen, setFocusOpen] = useState(false);
  // Opened from a reminder or the habits widget: straight to them, past the cards on top. The first time, the page
  // still has to be laid out, so onLayout does it.
  const page = useRef(null);
  const barRef = barScroll.ref;
  const setPage = useCallback(
    (view) => {
      page.current = view;
      barRef?.(view);
    },
    [barRef]
  );
  const habitsY = useRef(null);
  const toHabits = useRef(false);
  const [unfolded, setUnfolded] = useState(null); // the day you wanted to see after it was over
  const showHabits = () => {
    if (!toHabits.current || habitsY.current === null) return;
    toHabits.current = false;
    page.current?.scrollTo({ y: Math.max(0, habitsY.current - 8), animated: false });
  };
  useEffect(
    () =>
      onTap('habits', () => {
        toHabits.current = true;
        setUnfolded(dayKey());
        showHabits();
      }),
    []
  );
  useEffect(() => onTap('focus', () => setFocusOpen(true)), []);
  const [support, setSupport] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ideas, setIdeas] = useState(false); // the suggested habits, opened from the ＋ beside "Habits"
  const [settings, setSettings] = useState(false);
  const toggleIdeas = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIdeas(!ideas);
  };
  const [pickingCore, setPickingCore] = useState(false);
  const [quieting, setQuieting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [aiming, setAiming] = useState(null); // the habit whose goal you are changing
  const openTab = useContext(TabContext);
  const editInitial = editing
    ? { text: editing.name, emoji: editing.emoji, choice: editing.stat || 'discipline' }
    : undefined;

  const now = useNow();
  const today = dayKey(now);
  const doneToday = state.completions[today] || [];
  const waterToday = waterOn(state, today, useHealth().counts);
  // An empty app starts with one card. It stays while the first habits go in, so nothing jumps under your thumb.
  const [wasEmpty] = useState(() => !state.habits.length);
  const guide = guideOf(state);
  const fresh = isNewcomer(state, today);
  const { isDone, onToggle, onPart, xpToast, sound, sheet } = useHabitTick();
  // Yesterday, for as long as something of it isn't ticked, and until you go back to today.
  const [backOn, setBackOn] = useState(null); // the day you were on when you went back to yesterday
  const back = backOn === today;
  const behind = leftYesterday(state, today);
  const missed = behind ? askedYesterday(state, behind, today) : 0;
  const yesterday = dayKey(addDays(now, -1));
  const past = useHabitTick({ back: true });
  const prog = progression(state, today);
  const lv = prog;
  const stageIndex = wornStage(state, stageIndexFor(lv.level));
  const stage = stages()[stageIndex];
  const run = programStatus(state, today);
  // Picking your habits by hand is over with your core ones chosen.
  const starting = wasEmpty && !guide && !isCustomPlan(state.plan) && !Object.keys(state.completions).some((d) => d < today) && (run.coreCount === 0 || pickingCore);
  const away = awayGap(state, today);
  const coreSet = new Set(run.coreIds);
  // The habit picked in last night's Review as today's focus.
  const focusId = state.journal[dayKey(addDays(now, -1))]?.focusHabit;

  // Habits with a time: ▶ counts it down and ticks it at the end.
  const onTimer = (habit) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // So it can ring with the app closed. Asked the first time only.
    if (!timerOf(state, habit.id, today, now.getTime())?.running) ensurePermission().catch(() => {});
    toggleHabitTimer(habit.id);
  };
  const onTimerEnd = (habit) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    playSound(sound);
    if (!isDone(habit)) xpToast(habit);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    finishHabitTimer();
  };

  const confirmDelete = (habit) =>
    ask('Delete habit?', `"${habit.name}" will be removed. XP you already earned is kept.`, 'Delete', () => deleteHabit(habit.id), true);

  // One more can make them many: then it asks which ones may remind you.
  const addCore = (habit) => {
    toggleCore(habit.id);
    const next = { ...state, program: { ...state.program, coreIds: [...(state.program.coreIds || []), habit.id] } };
    if (automatic(next).length >= MANY && wayOf(next, habit) === 'auto') setTimeout(() => setQuieting(true), 600);
  };
  const coreAction = (habit) => {
    // A weekly habit can't decide a day.
    if (!coreSet.has(habit.id) && isWeekly(habit)) return null;
    if (!coreSet.has(habit.id)) return { label: 'Make it a core habit', onPress: () => addCore(habit) };
    // Keep at least one core habit, or no day could ever be perfect.
    if (coreSet.size > 1) return { label: 'Remove from core habits', onPress: () => toggleCore(habit.id) };
    return null;
  };

  // On a minimum day only the minimum habits decide the day, and in exams only a few of the core ones.
  const badToday = !!state.badDays?.[today];
  const dayIds = new Set(badToday ? minimumIds(state, today) : run.dayIds);
  // No core habits yet: pick them here (the card stays until you tap Done).
  const coreChoices = state.habits.filter((h) => !isWeekly(h));
  const showCorePicker = coreChoices.length > 0 && (run.coreCount === 0 || pickingCore);
  // With these rules today can't hurt any more: what's missing only makes it perfect.
  const safe = !prog.missCost || prog.todayNear;
  const missingCore = state.habits.filter((h) => dayIds.has(h.id) && !doneToday.includes(h.id));
  const lowMood = lowMoodDays(state, today);
  const good = lowMood >= LOW_MOOD_DAYS ? goodThing(state, today) : null;

  // Tapping Rough day (or being on a minimum day) brings up the way to talk to someone.
  const [rough, setRough] = useState(false);
  const askMinimum = () => {
    setRough(true);
    const avail = badDayAvailable(state, today);
    if (!avail.ok) {
      ask(
        'Rough day used this week',
        `The next one is in ${avail.inDays} day${avail.inDays === 1 ? '' : 's'}. Today, even one habit is a win: start with the easiest.`
      );
      return;
    }
    ask(
      'Call it a rough day?',
      `Nothing can be lost today: no XP, no strike. If you can, do just this: ${minimumNames(state)}. Then your streak and multiplier only pause. One rough day every ${BAD_DAY_EVERY} days.`,
      'Rough day',
      () => setBadDay(today, true)
    );
  };
  const allOff = run.coreCount > 0 && !dayIds.size && !prog.todayVacation;
  // What the ring says: how many are left, and what closing it is worth.
  const left = missingCore.length;
  const strikes = prog.strikes ? `  ·  ${'❌'.repeat(prog.strikes)} ${prog.strikes}/${RULES.strikesToRelapse} strikes` : '';
  const ringLine = !state.habits.length
    ? 'Pick your habits'
    : run.coreCount === 0
      ? 'No core habits yet'
      : allOff
        ? 'Nothing today'
      : prog.todayPerfect
        ? 'Perfect day'
        : prog.todayVacation
          ? OFF_LINE[timeOffNow(state, today)?.why] ?? 'Day off'
        : badToday
          ? 'Rough day'
          : prog.restart && !prog.todayNear
            ? `${prog.restart.need === 1 ? 'One is' : 'Two are'} enough today`
            : `${COUNT[left] ?? left} to go`;
  // Until a second perfect day in a row, "×1.05" says nothing: what the ★ is for comes first.
  const learning = fresh && prog.streak < 2 && !(prog.restart && prog.todayNear);
  const ringNote =
    (allOff
      ? 'Your core habits are off'
      : prog.todayVacation
      ? 'Nothing is lost'
      : badToday
        ? prog.todayRest
          ? 'Your streak is safe'
          : `${left === 1 ? 'One habit keeps' : `${COUNT[left] ?? left} habits keep`} your streak`
        : run.coreCount === 0
          ? 'They decide your day'
          : learning
            ? prog.todayPerfect
              ? '🔥 Each one in a row gives more XP'
              : 'The ★ habits make a perfect day'
            : prog.todayPerfect
              ? `🔥 Earning ×${prog.multiplier.toFixed(2)} XP`
              : `${prog.restart && prog.todayNear ? 'Safe today. ' : ''}Close the ring for ×${prog.multiplier.toFixed(2)} XP`) + strikes;
  const asksQuiet = !state.prefs?.quietAsked && automatic(state).length >= MANY;
  const mood = moodNow(state, now, prog);
  // Where an area of your week lives (balance.js).
  const openArea = ({ key, tab, view }) => {
    if (key === 'sleep') setPref('progressView', 'health');
    if (view) setPref('trainView', view);
    openTab?.(tab);
  };
  const hour = now.getHours();
  const over = unfolded !== today && !away && dayOver(state, now);
  const hoursLeft = 24 - hour;

  // One question about sleep at a time. In the first week your bedtime is asked in the evening, and nothing on the first day.
  const sleepCard = starting || (fresh && prog.firstDay) ? null : asksBedtime(state) && (!fresh || hour >= 17) ? <BedtimeCard /> : <SleepCard onMinimumDay={dayIds.size && !badToday && !prog.todayPerfect ? askMinimum : undefined} />;

  const dateLabel = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View style={{ flex: 1 }}>
    <ScrollView
      {...barScroll}
      ref={setPage}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      <Title sub={dateLabel} right={<IconButton icon="settings-outline" label="Settings" size={26} color={colors.accentText} onPress={() => setSettings(true)} />}>
        {greeting(hour)}
      </Title>
      <AlterNote now={now} />

      <NewestApp />
      <VacationBanner />
      {away ? <AwayCard gap={away} today={today} /> : <NeverMissTwice prog={prog} today={today} quiet={!!guide} why={state.prefs?.why} />}
      {/* One voice at a time: your coach takes the place of the warnings, and support has none. */}
      {guide || !state.habits.length || starting ? null : <GuideQuestion name={alterCalled(state)} />}
      <NewCardBanner today={today} />

      {!guide && hour >= 17 && missingCore.length && !badToday && !prog.todayVacation && !prog.todayPerfect && !prog.firstDay ? (
        <View style={[styles.warning, safe ? styles.warningCalm : hoursLeft <= 3 && styles.warningHot]} accessibilityRole="alert">
          <Text style={styles.warningTitle}>
            ⏳ {hoursLeft <= 1 ? 'Less than an hour' : `${hoursLeft} hours`} left {safe ? 'for a perfect day' : 'to save today'}
          </Text>
          <Text style={styles.warningText}>
            {prog.restart && !safe ? `${prog.restart.need - prog.restart.done === 1 ? 'One' : 'Two'} of these and today is safe` : 'Still to do'}: {missingCore.map((h) => h.name).join(', ')}.{' '}
            {safe ? `${prog.todayNear ? 'Today is safe already. ' : ''}Finish for ×${prog.multiplier.toFixed(2)} XP.` : `A miss costs ${prog.missCost} XP${prog.missRelapses ? ' and a relapse' : ''}.`}
          </Text>
        </View>
      ) : null}

      {badToday ? (
        <View style={styles.minimum} accessibilityRole="summary">
          <View style={{ flex: 1 }}>
            <Text style={styles.minimumTitle}>🌧️ Rough day</Text>
            <Text style={styles.minimumText}>
              {prog.todayRest
                ? 'Done, and your streak is safe too. Rest, eat, sleep early.'
                : `Nothing can be lost today. If you can, just this: ${minimumNames(state)}. It keeps your streak too.`}
            </Text>
          </View>
          <Pressable onPress={() => setBadDay(today, false)} accessibilityRole="button" accessibilityLabel="Undo rough day" style={styles.undo}>
            <Text style={styles.link}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {lowMood >= LOW_MOOD_DAYS ? (
        <Card style={{ borderColor: '#5CA8FF' }}>
          <Text style={styles.cardTitle}>💙 {lowMood} heavy days in a row</Text>
          <Text style={styles.lowText}>
            {beenHere(state, today) ?? 'Your reviews say it has been rough lately. That happens.'} It passes faster when you talk to someone: a friend, family, or a support line.
          </Text>
          {good ? <Text style={styles.lowText}>{good}</Text> : null}
          <Button label="Talk to someone" outline color="#5CA8FF" onPress={() => setSupport(true)} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      <StartCard show={starting} />
      {/* Later it opens from the ＋ beside "Habits": adding one isn't a daily thing. What you add goes below it, so nothing moves under your thumb. */}
      {starting || !state.habits.length ? (
        <SuggestedHabits onCustom={() => setAdding(true)} startOpen={starting} />
      ) : null}
      {/* The night is a morning matter: it waits on top until noon, and below the habits after that. */}
      {hour < 12 ? sleepCard : null}
      {/* The weekly question about a habit you don't keep waits for a moment when your coach has nothing to say. */}
      {away || starting || over ? null : asksQuiet ? (
        <TidyCard today={today} onQuiet={() => setQuieting(true)} />
      ) : !guide ? null : guide === 'coach' ? (
        <CoachCard now={now} level={lv.level} onDo={onToggle} onOpen={openArea}>
          <TidyCard today={today} />
        </CoachCard>
      ) : (
        <TidyCard today={today} />
      )}
      {/* Nothing to close before you have picked your habits. */}
      {starting ? null : (
        <DayRing
          done={dayIds.size - missingCore.length}
          total={dayIds.size}
          line={ringLine}
          note={ringNote}
          level={lv}
          stage={stageIndex}
          stageColors={stage}
          mood={mood.key}
          fire={fireOf(state, today, mood.key === 'asleep')}
          onPress={() => openTab?.('alter')}
        />
      )}

      {over ? (
        <>
          <DoneForToday today={today} onOpen={() => setUnfolded(today)} />
          {state.quits.length ? <DayLinks today={today} now={now} over /> : null}
        </>
      ) : (
        <>
      {showCorePicker ? (
        <Card style={{ borderColor: colors.accentText }}>
          <Text style={styles.cardTitle}>🎯 Pick your core habits</Text>
          <Text style={styles.pickText}>Two or three you can keep. Do them all and it is a perfect day.</Text>
          <View style={styles.pickWrap}>
            {coreChoices.map((h) => {
              const on = coreSet.has(h.id);
              return (
                <Pressable
                  key={h.id}
                  onPress={() => {
                    setPickingCore(true);
                    toggleCore(h.id);
                  }}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityLabel={`${h.name}, core habit`}
                  style={[styles.pickChip, on && styles.pickChipOn]}
                >
                  <HabitIcon habit={h} size={28} style={on && { backgroundColor: colors.card }} />
                  <Text style={[styles.pickChipText, on && { color: colors.text }]}>
                    {h.name}
                    {on ? ' ✓' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {run.coreCount > 0 ? (
            <Button label={`Done · ${run.coreCount} core habit${run.coreCount === 1 ? '' : 's'}`} onPress={() => {
                setPickingCore(false);
                if (starting) page.current?.scrollTo({ y: 0, animated: false });
                if (automatic(state).length >= MANY) setQuieting(true);
              }}
              style={{ marginTop: 12 }}
            />
          ) : null}
        </Card>
      ) : null}

      <TwinCard />
      {state.habits.length ? (
        <View
          onLayout={(e) => {
            habitsY.current = e.nativeEvent.layout.y;
            showHabits();
          }}
        >
        <HabitList
          today={back ? yesterday : today}
          now={back ? addDays(now, -1) : now}
          back={back}
          days={
            back || behind?.length ? (
              <Segments
                options={[
                  ['yesterday', missed ? `Yesterday · ${missed} left` : behind?.length ? 'Yesterday' : 'Yesterday ✓'],
                  ['today', 'Today'],
                ]}
                value={back ? 'yesterday' : 'today'}
                onChange={(k) => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setBackOn(k === 'yesterday' ? today : null);
                }}
              />
            ) : null
          }
          coreIds={coreSet}
          dayIds={back ? new Set(coreFor(state, yesterday)) : dayIds}
          focusId={back ? null : focusId}
          minimumDay={!back && badToday}
          isDone={back ? past.isDone : isDone}
          onToggle={back ? past.onToggle : onToggle}
          onPart={back ? past.onPart : onPart}
          onTimer={onTimer}
          onTimerEnd={onTimerEnd}
          onTimerReset={(h) => resetHabitTimer(h.id)}
          onGoal={setAiming}
          onShort={() => showToast('Hold the circle until it fills')}
          coreAction={coreAction}
          onEdit={setEditing}
          onDelete={confirmDelete}
          adding={ideas}
          onAdd={starting || back ? undefined : toggleIdeas}
        >
          {ideas && !starting ? (
            <View style={{ marginTop: 14, marginBottom: -14 }}>
              <SuggestedHabits onCustom={() => setAdding(true)} onClose={toggleIdeas} startOpen />
            </View>
          ) : null}
        </HabitList>
        </View>
      ) : null}

      {hour < 12 ? null : sleepCard}
      {starting || (fresh && !eats(state)) ? null : <CaloriesMini />}
      {starting ? null : (
        <DayLinks
          today={today}
          now={now}
          onFocus={() => setFocusOpen(true)}
          onMinimum={dayIds.size && !badToday && !prog.todayPerfect && !prog.todayVacation && !(fresh && prog.firstDay) ? askMinimum : undefined}
          onSupport={rough || badToday ? () => setSupport(true) : undefined}
        />
      )}
      {/* What belongs to the week comes after what belongs to the day. */}
      <WeekSummaryCard today={today} now={now} />
      <YearReady today={today} />
      {starting ? null : <SocialCard today={today} />}
        </>
      )}
      <FocusSheet visible={focusOpen} onClose={() => setFocusOpen(false)} />
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
      <KeyboardDoneBar />

      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
      <QuietSheet visible={quieting} onClose={() => setQuieting(false)} />
      <PromptModal
        visible={adding}
        title="New habit"
        placeholder="e.g. Cold shower"
        emojis={HABIT_EMOJIS}
        choices={STAT_CHOICES}
        choiceLabel="Which attribute does it train?"
        often={{ times: 7 }}
        about={(name) => {
          const ready = readyMade(name);
          return { goal: goalOf(state, withGoal({ name })), emoji: ready?.[1], choice: ready?.[2] };
        }}
        onSubmit={(name, emoji, stat, times, value) => {
          const same = habitLike(state.habits, name);
          if (same) showToast(`You already have “${same.name}”`);
          else addHabit(name, emoji, stat, times, value);
        }}
        onClose={() => setAdding(false)}
      />

      <PromptModal
        visible={!!editing}
        title="Edit habit"
        placeholder="Habit name"
        emojis={HABIT_EMOJIS}
        choices={STAT_CHOICES}
        choiceLabel="Which attribute does it train?"
        submitLabel="Save"
        initial={editInitial}
        often={editing && !editing.parts ? { times: timesOf(editing), core: coreSet.has(editing.id) } : undefined}
        about={(name) => ({ goal: editing && goalOf(state, edited(editing, { name })) })}
        onSubmit={(name, emoji, stat, times, value) => {
          if (!editing) return;
          updateHabit(editing.id, { name, emoji, stat });
          if (!editing.parts && times !== timesOf(editing)) setHabitTimes(editing.id, times);
          if (value != null) setHabitGoal(editing.id, value, waterToday);
        }}
        onClose={() => setEditing(null)}
      />

      <GoalSheet habit={aiming} goal={aiming && goalOf(state, aiming)} onSave={(habit, value) => setHabitGoal(habit.id, value, waterToday)} onClose={() => setAiming(null)} />
      {sheet}
      {past.sheet}
      <KeyboardRoom />
    </ScrollView>
    </View>
  );
}

const styles = accentStyles(() => ({
  warning: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  warningCalm: { backgroundColor: colors.card, borderColor: colors.accentText },
  warningHot: { backgroundColor: '#2A1218', borderColor: colors.danger },
  warningTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  warningText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  container: { padding: 20, paddingBottom: TAB_BAR_SPACE },
  // The level card: the alter, its level and a segmented XP bar, outlined in the accent.
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  pickText: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pickChip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP, paddingLeft: 9, paddingRight: 13, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  pickChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  pickChipText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  minimum: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#14213A', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#2D4A78' },
  minimumTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  minimumText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 3 },
  undo: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  lowText: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 },
}));
