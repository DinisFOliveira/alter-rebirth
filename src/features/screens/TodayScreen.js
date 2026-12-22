import React, { useContext, useEffect, useState } from 'react';
import { Alert, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import SuggestedHabits from '../SuggestedHabits';
import { Button, Card, IconButton, KeyboardDoneBar, ProgressBar, PromptModal, Title, showActions } from '../components';
import { colors, MIN_TAP, pixel, pixelBold, radius, numBold, TAB_BAR_SPACE } from '../theme';
import { RULES, progression } from '../progression';
import { addDays, dayKey, habitParts, habitStreak, habitWeekStreak, isWeekly, useStore, weeklyDoneDay } from '../store';
import FocusSheet from '../FocusSheet';
import { AlterNote, DayLinks, HaircutNote, NeverMissTwice, SocialCard, VacationBanner, WeekSummaryCard } from '../TodayExtras';
import AlterAvatar from '../AlterAvatar';
import { STAGES, STATS, STAT_KEYS, stageIndexFor } from '../alter';
import { TabContext, useBarScroll } from '../nav';
import { CaloriesMini } from '../CaloriesView';
import { programStatus } from '../program';
import { useNow } from '../now';
import SleepCard from '../SleepCard';
import { useHealth } from '../health';
import { stepGoal } from '../healthData';
import SupportSheet from '../SupportSheet';
import { BAD_DAY_EVERY, LOW_MOOD_DAYS, badDayAvailable, lowMoodDays, minimumIds } from '../wellbeing';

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
function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}

${text}`)) onOk?.();
    return;
  }
  Alert.alert(title, text, onOk ? [{ text: 'Cancel', style: 'cancel' }, { text: okLabel, onPress: onOk }] : undefined);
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
  const { state, toggleHabit, togglePart, addHabit, updateHabit, deleteHabit, toggleCore, setBadDay, setPref } = useStore();
  const { steps } = useHealth();
  const [toast, setToast] = useState(null); // { text }
  const [focusOpen, setFocusOpen] = useState(false);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const [othersOpen, setOthersOpen] = useState(false);
  const coreOnly = !!state.prefs?.coreOnly;
  const [support, setSupport] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pickingCore, setPickingCore] = useState(false);
  const [editing, setEditing] = useState(null);
  const openTab = useContext(TabContext);
  const editInitial = editing
    ? { text: editing.name, emoji: editing.emoji, choice: editing.stat || 'discipline' }
    : undefined;

  const now = useNow();
  const today = dayKey(now);
  const doneToday = state.completions[today] || [];
  // Weekly habits count as done all week once they're done on any day since Monday.
  const isDone = (h) => (isWeekly(h) ? !!weeklyDoneDay(state, h.id, today) : doneToday.includes(h.id));
  const doneCount = state.habits.filter(isDone).length;
  const total = state.habits.length;
  const prog = progression(state, today);
  const lv = prog;
  const stageIndex = stageIndexFor(lv.level);
  const stage = STAGES[stageIndex];
  const run = programStatus(state, today);
  const coreSet = new Set(run.coreIds);
  // The habit picked in last night's Review as today's focus.
  const focusId = state.journal[dayKey(addDays(now, -1))]?.focusHabit;
  const focusHabit = state.habits.find((h) => h.id === focusId);

  /** What ticking a habit earns, shown for a moment: "+10 XP", or with the perfect-day multiplier. */
  const xpToast = (habit) => {
    const after = [...doneToday, habit.id];
    const perfectAfter = !prog.todayVacation && run.coreIds.length > 0 && run.coreIds.every((id) => after.includes(id));
    const mult = prog.multiplier;
    if (perfectAfter && !prog.todayPerfect) {
      setToast({ text: `🔥 Perfect day! All of today's XP ×${mult.toFixed(2)}` });
    } else if (perfectAfter) {
      setToast({ text: `+${habit.xp} × ${mult.toFixed(2)} = +${Math.round(habit.xp * mult)} XP` });
    } else {
      setToast({ text: `+${habit.xp} XP` });
    }
  };

  const onToggle = (id) => {
    const habit = state.habits.find((h) => h.id === id);
    const wasDone = habit ? isDone(habit) : doneToday.includes(id);
    Haptics.impactAsync(wasDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (habit && !wasDone) xpToast(habit);
    // Done habits slide to the end of their list.
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    // A weekly habit done earlier this week is unticked on the day it was done.
    toggleHabit(id, isWeekly(habit) && wasDone ? weeklyDoneDay(state, id, today) : today);
  };

  const confirmDelete = (habit) =>
    Alert.alert('Delete habit?', `"${habit.name}" will be removed. XP you already earned is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(habit.id) },
    ]);

  const coreAction = (habit) => {
    // A weekly habit can't decide a day.
    if (!coreSet.has(habit.id) && isWeekly(habit)) return null;
    if (!coreSet.has(habit.id)) return { label: 'Make it a core habit', onPress: () => toggleCore(habit.id) };
    // Keep at least one core habit, or no day could ever be perfect.
    if (coreSet.size > 1) return { label: 'Remove from core habits', onPress: () => toggleCore(habit.id) };
    return null;
  };

  const openMenu = (habit) =>
    showActions(
      habit.name,
      [
        coreAction(habit),
        { label: 'Edit habit', onPress: () => setEditing(habit) },
        { label: 'Delete habit', destructive: true, onPress: () => confirmDelete(habit) },
      ].filter(Boolean)
    );

  const onA11yAction = (habit, e) => {
    if (e.nativeEvent.actionName === 'core') coreAction(habit)?.onPress();
    if (e.nativeEvent.actionName === 'edit') setEditing(habit);
    if (e.nativeEvent.actionName === 'delete') confirmDelete(habit);
  };

  // On a minimum day only the minimum habits decide the day.
  const badToday = !!state.badDays?.[today];
  const dayIds = new Set(badToday ? minimumIds(state) : run.coreIds);
  // What decides the day (plus last night's focus) is always shown; the rest sits in a folded list.
  // In each list, done habits go to the end.
  const undoneFirst = (list) => [...list.filter((h) => !isDone(h)), ...list.filter(isDone)];
  const isMain = (h) => coreSet.has(h.id) || dayIds.has(h.id) || h.id === focusId;
  const mainHabits = undoneFirst(state.habits.filter(isMain));
  const otherHabits = undoneFirst(state.habits.filter((h) => !isMain(h)));
  // Without core habits there is nothing to fold away: every habit is shown.
  const fold = mainHabits.length > 0;
  // No core habits yet: pick them here (the card stays until you tap Done).
  const showCorePicker = state.habits.length > 0 && (run.coreCount === 0 || pickingCore);
  const coreChoices = state.habits.filter((h) => !isWeekly(h));
  const otherDone = otherHabits.filter(isDone).length;
  const mainDone = mainHabits.filter(isDone).length;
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
      `Only weighing in and logging your food count today. Do those two and the day is not a miss: no strike, no XP lost. Your streak and multiplier just pause. One minimum day every ${BAD_DAY_EVERY} days.`,
      'Switch',
      () => setBadDay(today, true)
    );
  };
  const hour = now.getHours();
  const hoursLeft = 24 - hour;

  const renderHabit = (h) => {
    const done = isDone(h);
    const weekly = isWeekly(h);
    const streak = weekly ? habitWeekStreak(state, h.id, now) : habitStreak(state, h.id, now);
    const unit = weekly ? 'week' : 'day';
    const core = coreSet.has(h.id);
    const { label: statLabel, color: statColor } = STATS[h.stat || 'discipline'];
    const parts = habitParts(h);
    // Steps counted by Apple Health, on a habit like "Walk 10,000 steps".
    const walked = steps?.day === today && stepGoal(h.name) ? steps.count.toLocaleString('en-US') : null;
    const a11yLabel = [
      h.name,
      walked ? `${walked} steps today` : null,
      core ? 'core habit' : null,
      h.id === focusId ? "today's focus" : null,
      weekly ? 'once a week' : null,
      streak > 0 ? `${streak} ${unit} streak` : null,
      `plus ${h.xp} XP, ${statLabel}`,
    ]
      .filter(Boolean)
      .join(', ');
    return (
      <View key={h.id} style={[styles.habit, h.id === focusId && styles.habitFocus, done && styles.habitDone]}>
        <Pressable
          onPress={() => onToggle(h.id)}
          onLongPress={() => openMenu(h)}
          accessibilityRole="checkbox"
          accessibilityLabel={a11yLabel}
          aria-checked={done}
          accessibilityHint={done ? 'Double-tap to mark as not done' : 'Double-tap to mark as done'}
          accessibilityActions={[
            ...(coreAction(h) ? [{ name: 'core', label: coreAction(h).label }] : []),
            { name: 'edit', label: 'Edit habit' },
            { name: 'delete', label: 'Delete habit' },
          ]}
          onAccessibilityAction={(e) => onA11yAction(h, e)}
          style={({ pressed }) => [styles.habitMain, { opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={styles.habitEmoji}>{h.emoji}</Text>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.habitName, done && styles.habitNameDone]}>{h.name}</Text>
              {core ? <Text style={styles.core}>CORE</Text> : null}
            </View>
            {walked ? <Text style={[styles.habitMeta, { color: colors.text }]}>{walked} steps today</Text> : null}
            <View style={styles.metaRow}>
              <Text style={styles.habitMeta}>
                {weekly ? (done ? '✓ This week  ·  ' : 'Weekly  ·  ') : ''}
                {streak > 0 ? `🔥 ${streak} ${unit}${streak === 1 ? '' : 's'}  ·  ` : ''}+{h.xp} XP
              </Text>
              <View style={[styles.statDot, { backgroundColor: statColor }]} />
              <Text style={styles.habitMeta}>{statLabel}</Text>
            </View>
          </View>
          {parts ? null : (
            <Ionicons
              name={done ? 'checkmark-circle' : 'ellipse-outline'}
              size={30}
              color={done ? colors.accent2 : colors.muted}
            />
          )}
        </Pressable>
        {parts
          ? parts.map((p) => {
              const on = (state.parts?.[today]?.[h.id] || []).includes(p.key) || done;
              return (
                <Pressable
                  key={p.key}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    // The last part completes the habit.
                    const partsDone = state.parts?.[today]?.[h.id] || [];
                    if (!on && parts.every((x) => x.key === p.key || partsDone.includes(x.key))) xpToast(h);
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    togglePart(h.id, p.key, today);
                  }}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityLabel={`${h.name}, ${p.label}`}
                  style={[styles.part, on && styles.partOn]}
                >
                  <Text style={[styles.partText, on && { color: colors.bg }]}>{p.label}</Text>
                </Pressable>
              );
            })
          : null}
        <IconButton icon="ellipsis-horizontal" label={`More options for ${h.name}`} onPress={() => openMenu(h)} />
      </View>
    );
  };

  const dateLabel = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View style={{ flex: 1 }}>
    <ScrollView
      {...barScroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      <Title sub={dateLabel}>{greeting(hour)}</Title>
      <AlterNote now={now} />

      <VacationBanner prog={prog} />
      <NeverMissTwice prog={prog} />
      <WeekSummaryCard today={today} now={now} />

      {hour >= 17 && missingCore.length && !prog.todayVacation ? (
        <View style={[styles.warning, hoursLeft <= 3 && styles.warningHot]} accessibilityRole="alert">
          <Text style={styles.warningTitle}>
            ⏳ {hoursLeft <= 1 ? 'Less than an hour' : `${hoursLeft} hours`} left to save today
          </Text>
          <Text style={styles.warningText}>
            Still to do: {missingCore.map((h) => h.name).join(', ')}.{badToday ? ' That is all today asks.' : ''} Miss it and you lose {prog.missCost} XP
            {prog.missRelapses
              ? ` and take strike ${RULES.strikesToRelapse}/${RULES.strikesToRelapse}: ${state.alterName} drops a level.`
              : ` and take strike ${prog.strikes + 1}/${RULES.strikesToRelapse}.`}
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
                : 'Just weigh in and log your food. Everything else is a bonus.'}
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

      <SleepCard onMinimumDay={!badToday && !prog.todayPerfect ? askMinimum : undefined} />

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
              ? '🌧️ Minimum day: weigh in and log food to keep today safe'
              : run.coreCount === 0
              ? 'No core habits yet'
              : `Finish your ${run.coreCount === 1 ? 'core habit' : `${run.coreCount} core habits`} for ×${prog.multiplier.toFixed(2)} XP`}
            {prog.strikes ? `  ·  ${'❌'.repeat(prog.strikes)} ${prog.strikes}/${RULES.strikesToRelapse} strikes` : ''}
          </Text>
        </View>
      </Pressable>

      {coreOnly || total === 0 ? null : (
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{"Today's progress"}</Text>
          <Text style={styles.count}>
            {doneCount}/{total}
          </Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={total ? doneCount / total : 0} color={colors.accent2} segments={total <= 12 ? total : undefined} />
        </View>
        {total > 0 && doneCount === total ? <Text style={styles.perfect}>Perfect day! Every habit done 🎉</Text> : null}
      </Card>
      )}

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
      <View style={styles.sectionRow}>
        <Text style={styles.section}>
          {!fold ? 'YOUR HABITS' : badToday ? 'TODAY ASKS' : 'CORE HABITS'} · {fold ? `${mainDone}/${mainHabits.length}` : `${otherDone}/${otherHabits.length}`}
        </Text>
        <Pressable
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setPref('coreOnly', !coreOnly);
          }}
          accessibilityRole="switch"
          aria-checked={coreOnly}
          accessibilityLabel="Show core habits only"
          style={[styles.modeChip, coreOnly && styles.modeChipOn]}
        >
          <Text style={[styles.modeText, coreOnly && { color: colors.text }]}>🎯 Core only</Text>
        </Pressable>
      </View>
      ) : null}
      {focusHabit ? (
        <Text style={styles.focusNote}>
          🎯 Last night you chose to focus on <Text style={{ color: colors.text, fontWeight: '700' }}>{focusHabit.name}</Text>
        </Text>
      ) : null}
      {mainHabits.map((h) => renderHabit(h))}

      {!fold ? otherHabits.map((h) => renderHabit(h)) : null}
      {fold && otherHabits.length && !coreOnly ? (
        <Pressable
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setOthersOpen((o) => !o);
          }}
          accessibilityRole="button"
          aria-expanded={othersOpen}
          accessibilityLabel={`Other habits, ${otherDone} of ${otherHabits.length} done`}
          style={styles.othersHead}
        >
          <Text style={styles.section}>
            OTHER HABITS · {otherDone}/{otherHabits.length}
          </Text>
          <Ionicons name={othersOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        </Pressable>
      ) : null}
      {fold && othersOpen && !coreOnly ? otherHabits.map((h) => renderHabit(h)) : null}
      {fold && coreOnly && otherHabits.length ? (
        <Text style={styles.hiddenNote}>
          {otherHabits.length} other habit{otherHabits.length === 1 ? '' : 's'} hidden ({otherDone} done)
        </Text>
      ) : null}

      <View style={{ marginTop: 8 }}>
        <SuggestedHabits onCustom={() => setAdding(true)} />
      </View>

      <HaircutNote today={today} />
      <SocialCard today={today} />
      <DayLinks
        today={today}
        now={now}
        onFocus={() => setFocusOpen(true)}
        onMinimum={!badToday && !prog.todayPerfect && !prog.todayVacation ? askMinimum : undefined}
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
    </ScrollView>
    {toast ? (
      <View pointerEvents="none" style={styles.toast} accessibilityLiveRegion="polite">
        <Text style={styles.toastText}>{toast.text}</Text>
      </View>
    ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', bottom: 16, alignSelf: 'center', backgroundColor: colors.cardAlt, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: '#FFC845' },
  toastText: { color: '#FFC845', fontSize: 15, fontWeight: '800' },
  part: { minHeight: MIN_TAP, minWidth: 54, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: colors.cardAlt, marginLeft: 6, paddingHorizontal: 6 },
  partOn: { backgroundColor: colors.accent2 },
  partText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  warning: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  warningHot: { backgroundColor: '#2A1218', borderColor: colors.danger },
  warningTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  warningText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  container: { padding: 20, paddingBottom: TAB_BAR_SPACE },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
  count: { color: colors.accent2, fontSize: 17, fontWeight: '800', ...numBold },
  perfect: { color: colors.accent2, marginTop: 10, fontWeight: '600' },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, ...pixel },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 6 },
  modeChip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 },
  modeChipOn: { backgroundColor: colors.accent },
  modeText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  othersHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MIN_TAP, marginTop: 6, marginBottom: 4 },
  hiddenNote: { color: colors.muted, fontSize: 13, textAlign: 'center', marginVertical: 8 },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 4,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHi,
  },
  habitMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  habitDone: { borderColor: colors.accent2, borderTopColor: colors.accent2, backgroundColor: '#12241F' },
  habitFocus: { borderColor: colors.gold, borderTopColor: colors.gold, borderWidth: 1.5 },
  focusNote: { color: colors.muted, fontSize: 14, marginBottom: 10, lineHeight: 20 },
  habitEmoji: { fontSize: 26 },
  habitName: { color: colors.text, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  core: {
    color: colors.accentText,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    borderWidth: 1,
    borderColor: colors.accentText,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  habitNameDone: { color: colors.muted, textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  statDot: { width: 7, height: 7, borderRadius: 4 },
  habitMeta: { color: colors.muted, fontSize: 13 },
  empty: { color: colors.muted, textAlign: 'center', marginVertical: 20, lineHeight: 20 },
  pickText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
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
