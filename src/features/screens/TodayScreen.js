import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import SuggestedHabits from '../SuggestedHabits';
import { playSound, prepareSound, soundOf } from '../tickSound';
import YesterdaySheet from '../YesterdaySheet';
import HabitList from '../HabitList';
import { Button, Card, KeyboardDoneBar, ProgressBar, PromptModal, Title } from '../components';
import { colors, MIN_TAP, pixel, pixelBold, radius, numBold, TAB_BAR_SPACE } from '../theme';
import { RULES, progression } from '../progression';
import { addDays, dayKey, isWeekly, useStore, weeklyDoneDay } from '../store';
import { MAX_MINUTES, minutesOf, timerOf } from '../habitTimers';
import { ensurePermission } from '../reminders';
import FocusSheet from '../FocusSheet';
import { AlterNote, AwayCard, DayLinks, HaircutNote, NeverMissTwice, SocialCard, VacationBanner, WeekSummaryCard } from '../TodayExtras';
import AlterAvatar from '../AlterAvatar';
import { STAGES, STATS, STAT_KEYS, stageIndexFor } from '../alter';
import { PLAN_HABITS, nameKey } from '../habitPresets';
import { goTo, onTap } from '../links';
import { TabContext, useBarScroll } from '../nav';
import { CaloriesMini } from '../CaloriesView';
import { isPerfectDay, programStatus } from '../program';
import { useNow } from '../now';
import { isCustomPlan } from '../plan';
import { celebrate } from '../Party';
import SleepCard from '../SleepCard';
import StartCard from '../StartCard';
import BedtimeCard, { asksBedtime } from '../BedtimeCard';
import SupportSheet from '../SupportSheet';
import { showToast } from '../toast';
import { BAD_DAY_EVERY, LOW_MOOD_DAYS, awayGap, badDayAvailable, isVacation, lowMoodDays, minimumIds, minimumNames } from '../wellbeing';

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

export default function TodayScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, toggleHabit, togglePart, addHabit, updateHabit, deleteHabit, toggleCore, setBadDay, toggleHabitTimer, resetHabitTimer, finishHabitTimer, setPref } =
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
  const showHabits = () => {
    if (!toHabits.current || habitsY.current === null) return;
    toHabits.current = false;
    page.current?.scrollTo({ y: Math.max(0, habitsY.current - 8), animated: false });
  };
  useEffect(
    () =>
      onTap('habits', () => {
        toHabits.current = true;
        showHabits();
      }),
    []
  );
  useEffect(() => onTap('focus', () => setFocusOpen(true)), []);
  const [support, setSupport] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pickingCore, setPickingCore] = useState(false);
  const [editing, setEditing] = useState(null);
  const [asking, setAsking] = useState(null); // { habit, part?, isLast? }: ticked, but yesterday is missing
  const [timing, setTiming] = useState(null); // the habit whose minutes you are changing
  const openTab = useContext(TabContext);
  const editInitial = editing
    ? { text: editing.name, emoji: editing.emoji, choice: editing.stat || 'discipline' }
    : undefined;

  const now = useNow();
  const today = dayKey(now);
  const doneToday = state.completions[today] || [];
  // An empty app starts with one card. It stays while the first habits go in, so nothing jumps under your thumb.
  const [wasEmpty] = useState(() => !state.habits.length);
  const starting = wasEmpty && !isCustomPlan(state.plan) && !Object.keys(state.completions).some((d) => d < today);
  // Weekly habits count as done all week once they're done on any day since Monday.
  const isDone = (h) => (isWeekly(h) ? !!weeklyDoneDay(state, h.id, today) : doneToday.includes(h.id));
  const prog = progression(state, today);
  const lv = prog;
  const stageIndex = stageIndexFor(lv.level);
  const stage = STAGES[stageIndex];
  const run = programStatus(state, today);
  const away = awayGap(state, today);
  const coreSet = new Set(run.coreIds);
  // The habit picked in last night's Review as today's focus.
  const focusId = state.journal[dayKey(addDays(now, -1))]?.focusHabit;

  const sound = soundOf(state);
  useEffect(() => {
    prepareSound(sound);
  }, [sound]);

  /** What ticking a habit earns, shown for a moment: "+10 XP". */
  const xpToast = (habit) => {
    const after = [...doneToday, habit.id];
    const gain = (progression({ ...state, completions: { ...state.completions, [today]: after } }, today).earned[today] ?? 0) - (prog.earned[today] ?? 0);
    const perfectAfter = !prog.todayVacation && run.coreIds.length > 0 && run.coreIds.every((id) => after.includes(id));
    const mult = prog.multiplier;
    // Ticking "Weigh in" isn't telling the plan what the scale said.
    const weighed = nameKey(habit.name) !== nameKey(PLAN_HABITS.weighIn) || state.body.weights[today] != null;
    const ask = weighed ? null : { label: 'Log the weight', onPress: () => goTo('weigh') };
    if (perfectAfter && !prog.todayPerfect) {
      celebrate({ key: `perfect-${today}`, emoji: '🔥', title: 'Perfect day', sub: `All of today's XP ×${mult.toFixed(2)}` });
    } else {
      // The extras' XP for the day can be full already.
      showToast(gain > 0 ? `+${gain} XP` : `✓ ${habit.name}`, ask);
    }
  };

  const tick = (habit) => {
    const wasDone = isDone(habit);
    Haptics.impactAsync(wasDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!wasDone) {
      playSound(sound);
      xpToast(habit);
    }
    // A part of the day that is all done folds away.
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    // A weekly habit done earlier this week is unticked on the day it was done.
    toggleHabit(habit.id, isWeekly(habit) && wasDone ? weeklyDoneDay(state, habit.id, today) : today);
  };

  // The last part completes the habit.
  const tickPart = (habit, part, isLast) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (isLast) xpToast(habit);
    if (!isDone(habit) && !state.parts?.[today]?.[habit.id]?.includes(part)) playSound(sound);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    togglePart(habit.id, part, today);
  };

  // A habit you do most days that yesterday is missing was probably done and forgotten, so ticking it
  // asks which day it is for, until you say "today" once: a day that went badly isn't ten questions the next
  // morning. After midnight it is asked for every habit: yesterday has only just ended.
  const yesterday = dayKey(addDays(now, -1));
  const missedYesterday = (habit, part) => {
    if (isWeekly(habit) || isVacation(state, yesterday)) return false;
    const doneOn = (day) => (state.completions[day] || []).includes(habit.id);
    if (doneOn(yesterday) || (part && state.parts?.[yesterday]?.[habit.id]?.includes(part))) return false;
    if (now.getHours() < 5) return true;
    return state.prefs?.notYesterday !== today && [2, 3, 4, 5, 6, 7, 8].some((n) => doneOn(dayKey(addDays(now, -n))));
  };
  const onToggle = (habit) => {
    if (!isDone(habit) && missedYesterday(habit)) setAsking({ habit });
    else tick(habit);
  };
  const onPart = (habit, part, isLast) => {
    const ticked = isDone(habit) || state.parts?.[today]?.[habit.id]?.includes(part);
    if (!ticked && missedYesterday(habit, part)) setAsking({ habit, part, isLast });
    else tickPart(habit, part, isLast);
  };
  const onPickDay = (day) => {
    const { habit, part, isLast } = asking;
    setAsking(null);
    if (day === 'today') {
      if (now.getHours() >= 5) setPref('notYesterday', today);
      if (part) tickPart(habit, part, isLast);
      else tick(habit);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    playSound(sound);
    if (part) togglePart(habit.id, part, yesterday);
    else toggleHabit(habit.id, yesterday);
    const after = { ...state, completions: { ...state.completions, [yesterday]: [...(state.completions[yesterday] || []), habit.id] } };
    const saved = !part && !isPerfectDay(state, yesterday) && isPerfectDay(after, yesterday);
    showToast(saved ? '🔥 Yesterday is a perfect day now' : `Counted for yesterday: ${habit.name}`);
  };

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

  const coreAction = (habit) => {
    // A weekly habit can't decide a day.
    if (!coreSet.has(habit.id) && isWeekly(habit)) return null;
    if (!coreSet.has(habit.id)) return { label: 'Make it a core habit', onPress: () => toggleCore(habit.id) };
    // Keep at least one core habit, or no day could ever be perfect.
    if (coreSet.size > 1) return { label: 'Remove from core habits', onPress: () => toggleCore(habit.id) };
    return null;
  };

  // On a minimum day only the minimum habits decide the day.
  const badToday = !!state.badDays?.[today];
  const dayIds = new Set(badToday ? minimumIds(state) : run.coreIds);
  // No core habits yet: pick them here (the card stays until you tap Done).
  const showCorePicker = state.habits.length > 0 && (run.coreCount === 0 || pickingCore);
  const coreChoices = state.habits.filter((h) => !isWeekly(h));
  // With these rules today can't hurt any more: what's missing only makes it perfect.
  const safe = !prog.missCost || prog.todayNear;
  const missingCore = state.habits.filter((h) => dayIds.has(h.id) && !doneToday.includes(h.id));
  const lowMood = lowMoodDays(state, today);

  // Tapping Rough day (or being on a minimum day) brings up the way to talk to someone.
  const [rough, setRough] = useState(false);
  const askMinimum = () => {
    setRough(true);
    const avail = badDayAvailable(state, today);
    if (!avail.ok) {
      ask(
        'Minimum day used this week',
        `You can take the next one in ${avail.inDays} day${avail.inDays === 1 ? '' : 's'}. Today, even one habit is a win: start with the easiest.`
      );
      return;
    }
    ask(
      'Switch to a minimum day?',
      `All today asks is this: ${minimumNames(state)}. Do that and the day is not a miss: no strike, no XP lost. Your streak and multiplier just pause. One minimum day every ${BAD_DAY_EVERY} days.`,
      'Switch',
      () => setBadDay(today, true)
    );
  };
  const hour = now.getHours();
  const hoursLeft = 24 - hour;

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
      <Title sub={dateLabel}>{greeting(hour)}</Title>
      <AlterNote now={now} />

      <VacationBanner prog={prog} />
      {away ? <AwayCard gap={away} today={today} /> : <NeverMissTwice prog={prog} />}
      <WeekSummaryCard today={today} now={now} />

      {hour >= 17 && missingCore.length && !prog.todayVacation && !prog.todayPerfect && !prog.firstDay ? (
        <View style={[styles.warning, safe ? styles.warningCalm : hoursLeft <= 3 && styles.warningHot]} accessibilityRole="alert">
          <Text style={styles.warningTitle}>
            ⏳ {hoursLeft <= 1 ? 'Less than an hour' : `${hoursLeft} hours`} left {safe ? 'for a perfect day' : 'to save today'}
          </Text>
          <Text style={styles.warningText}>
            Still to do: {missingCore.map((h) => h.name).join(', ')}.{badToday ? ' That is all today asks.' : ''}{' '}
            {safe
              ? `${prog.todayNear ? 'Today is safe already. ' : ''}Finish for ×${prog.multiplier.toFixed(2)} XP.`
              : prog.rules.shared && run.coreCount > 2
                ? `Leave one out and it's still no strike. Miss more and you lose ${prog.missCost} XP and take strike ${prog.strikes + 1}/${RULES.strikesToRelapse}.`
                : `Miss it and you lose ${prog.missCost} XP and take strike ${prog.strikes + 1}/${RULES.strikesToRelapse}${prog.missRelapses ? `: a relapse` : ''}.`}
          </Text>
        </View>
      ) : null}

      {badToday ? (
        <View style={styles.minimum} accessibilityRole="summary">
          <View style={{ flex: 1 }}>
            <Text style={styles.minimumTitle}>🌧️ Minimum day</Text>
            <Text style={styles.minimumText}>
              {prog.todayRest
                ? 'Done. Today is safe: no strike. Rest, eat, sleep early.'
                : `Just this: ${minimumNames(state)}. Everything else is a bonus.`}
            </Text>
          </View>
          <Pressable onPress={() => setBadDay(today, false)} accessibilityRole="button" accessibilityLabel="Undo minimum day" style={styles.undo}>
            <Text style={styles.link}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {lowMood >= LOW_MOOD_DAYS ? (
        <Card style={{ borderColor: '#5CA8FF' }}>
          <Text style={styles.cardTitle}>💙 {lowMood} heavy days in a row</Text>
          <Text style={styles.lowText}>
            Your reviews say it has been rough lately. That happens, and it passes faster when you talk to someone: a friend,
            family, or a support line.
          </Text>
          <Button label="Talk to someone" outline color="#5CA8FF" onPress={() => setSupport(true)} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      <StartCard show={starting} />
      {/* One question about sleep at a time. */}
      {starting ? null : asksBedtime(state) ? <BedtimeCard /> : <SleepCard onMinimumDay={!badToday && !prog.todayPerfect ? askMinimum : undefined} />}

      <CaloriesMini />

      <Pressable
        onPress={() => openTab?.('alter')}
        accessibilityRole="button"
        accessibilityLabel={`Level ${lv.level}, ${lv.rank}. ${lv.max ? 'Max level' : `${lv.into} of ${lv.need} XP to level ${lv.level + 1}`}`}
        accessibilityHint="Opens your alter"
        style={({ pressed }) => [styles.levelCard, pressed && { opacity: 0.85 }]}
      >
        <View style={styles.levelTop}>
          <View style={[styles.levelAvatar, { borderColor: `${stage.color}55` }]}>
            <AlterAvatar stage={stageIndex} size={60} animated={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.levelLabel, { color: stage.color }]}>LEVEL {lv.level}</Text>
            <Text style={styles.rank}>{lv.rank}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </View>
        <View style={{ marginTop: 16 }}>
          <ProgressBar value={lv.max ? 1 : lv.into / lv.need} color={colors.accentText} segments={10} />
          <View style={styles.xpRow}>
            <Text style={styles.xpNum}>{lv.max ? 'MAX LEVEL' : `${lv.into} / ${lv.need} XP`}</Text>
            <Text style={styles.xpNext}>{lv.max ? `${lv.into} XP beyond it` : `to level ${lv.level + 1}`}</Text>
          </View>
          <Text style={styles.xpText}>
            {prog.todayVacation
              ? '🏖️ Vacation: habits give plain XP, nothing is lost'
              : prog.todayPerfect
              ? `🔥 Perfect day · earning ×${prog.multiplier.toFixed(2)} XP`
              : prog.todayRest
              ? '🌧️ Minimum day done · no strike today'
              : badToday
              ? `🌧️ Minimum day: ${minimumNames(state)} keeps today safe`
              : run.coreCount === 0
              ? 'No core habits yet'
              : `Finish your ${run.coreCount === 1 ? 'core habit' : `${run.coreCount} core habits`} for ×${prog.multiplier.toFixed(2)} XP`}
            {prog.strikes ? `  ·  ${'❌'.repeat(prog.strikes)} ${prog.strikes}/${RULES.strikesToRelapse} strikes` : ''}
          </Text>
        </View>
      </Pressable>

      {showCorePicker ? (
        <Card style={{ borderColor: colors.accentText }}>
          <Text style={styles.cardTitle}>🎯 Pick your core habits</Text>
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
                  <Text style={[styles.pickChipText, on && { color: colors.text }]}>
                    {on ? '✓ ' : ''}
                    {h.emoji} {h.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {run.coreCount > 0 ? (
            <Button label={`Done · ${run.coreCount} core habit${run.coreCount === 1 ? '' : 's'}`} onPress={() => setPickingCore(false)} style={{ marginTop: 12 }} />
          ) : null}
        </Card>
      ) : null}

      {state.habits.length ? (
        <View
          onLayout={(e) => {
            habitsY.current = e.nativeEvent.layout.y;
            showHabits();
          }}
        >
        <HabitList
          today={today}
          now={now}
          coreIds={coreSet}
          dayIds={dayIds}
          focusId={focusId}
          minimumDay={badToday}
          isDone={isDone}
          onToggle={onToggle}
          onPart={onPart}
          onTimer={onTimer}
          onTimerEnd={onTimerEnd}
          onTimerReset={(h) => resetHabitTimer(h.id)}
          onMinutes={setTiming}
          onShort={() => showToast('Hold the circle until it fills')}
          coreAction={coreAction}
          onEdit={setEditing}
          onDelete={confirmDelete}
        />
        </View>
      ) : null}

      <View style={{ marginTop: 8 }}>
        <SuggestedHabits onCustom={() => setAdding(true)} startOpen={wasEmpty} />
      </View>

      <HaircutNote today={today} />
      {starting ? null : <SocialCard today={today} />}
      <DayLinks
        today={today}
        now={now}
        onFocus={() => setFocusOpen(true)}
        onMinimum={run.coreCount > 0 && !badToday && !prog.todayPerfect && !prog.todayVacation ? askMinimum : undefined}
        onSupport={rough || badToday ? () => setSupport(true) : undefined}
      />
      <FocusSheet visible={focusOpen} onClose={() => setFocusOpen(false)} />
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
      <KeyboardDoneBar />

      <PromptModal
        visible={adding}
        title="New habit"
        placeholder="e.g. Cold shower"
        emojis={HABIT_EMOJIS}
        choices={STAT_CHOICES}
        choiceLabel="Which attribute does it train?"
        onSubmit={(name, emoji, stat) => addHabit(name, emoji, stat)}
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
        onSubmit={(name, emoji, stat) => {
          if (editing) updateHabit(editing.id, { name, emoji, stat });
        }}
        onClose={() => setEditing(null)}
      />

      <PromptModal
        visible={!!timing}
        title={`Minutes for ${timing?.name} (0 for no timer)`}
        placeholder="e.g. 10"
        submitLabel="Save"
        keyboardType="number-pad"
        initial={timing ? { text: String(minutesOf(timing) || '') } : undefined}
        onSubmit={(text) => {
          const n = Math.round(Number(text.replace(',', '.')));
          if (!timing || !(n >= 0)) return;
          updateHabit(timing.id, { minutes: Math.min(MAX_MINUTES, n) });
          resetHabitTimer(timing.id);
        }}
        onClose={() => setTiming(null)}
      />
      <YesterdaySheet asking={asking?.habit} onPick={onPickDay} onClose={() => setAsking(null)} />
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  warning: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  warningCalm: { backgroundColor: colors.card, borderColor: colors.accentText },
  warningHot: { backgroundColor: '#2A1218', borderColor: colors.danger },
  warningTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  warningText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  container: { padding: 20, paddingBottom: TAB_BAR_SPACE },
  // The level card: the alter, its level and a segmented XP bar, outlined in the accent.
  levelCard: {
    backgroundColor: '#15122A',
    borderRadius: radius,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.accent,
    marginBottom: 14,
  },
  levelTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  levelAvatar: {
    width: 68,
    height: 68,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  levelLabel: { letterSpacing: 1.5, fontSize: 13, ...pixel },
  rank: { color: colors.text, fontSize: 26, marginTop: 2, ...pixelBold },
  xpRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 },
  xpNum: { color: colors.text, fontSize: 15, ...numBold },
  xpNext: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  xpText: { color: colors.muted, marginTop: 4, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  pickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pickChip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  pickChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  pickChipText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  minimum: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#14213A', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#2D4A78' },
  minimumTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  minimumText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 3 },
  undo: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  lowText: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 },
});
