import React, { useEffect, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import HabitIcon from './HabitIcon';
import HabitPage from './HabitPage';
import HoldMenu, { NativeHold } from './HoldMenu';
import HoldTick from './HoldTick';
import { ProgressBar } from './components';
import { STATS } from './alter';
import { whenOf } from './habitPresets';
import TipsSheet from './TipsSheet';
import { goalOf, goalText, goalToday, kindOf } from './habitGoals';
import { countdown, minutesOf, runningTimer, timerOf } from './habitTimers';
import { useHealth } from './health';
import { countedToday } from './healthData';
import { shiftDay } from './dates';
import { dayTitle } from './dayLine';
import { habitsThen } from './dayBack';
import { isNewcomer } from './newcomer';
import { habitsOn, pauseOn } from './pauses';
import { ANDROID } from './phone';
import { showToast } from './toast';
import { habitDone, isCounted, weekOf } from './habitWeek';
import { habitParts, habitStreak, habitWeekStreak, isWeekly, useStore } from './store';
import { accentStyles, colors, MIN_TAP, numBold } from './theme';
import { withWater } from './water';

const MOMENTS = [
  { key: 'morning', title: 'Morning', icon: 'sunny', color: colors.gold },
  { key: 'day', title: 'Daytime', icon: 'partly-sunny', color: colors.blue },
  { key: 'evening', title: 'Evening', icon: 'moon', color: '#B57CFF' },
  { key: 'week', title: 'This week', icon: 'calendar', color: colors.accent2 },
];
// On a minimum day the list is cut in two: what today asks, and the rest.
const MINIMUM = [
  { key: 'asks', title: 'Today asks', icon: 'rainy', color: colors.blue },
  { key: 'bonus', title: 'Bonus', icon: 'add-circle', color: colors.muted },
];
const MOVES = [
  { key: 'morning', label: 'Move to Morning', icon: 'sunny-outline', sf: 'sun.max' },
  { key: 'day', label: 'Move to Daytime', icon: 'partly-sunny-outline', sf: 'cloud.sun' },
  { key: 'evening', label: 'Move to Evening', icon: 'moon-outline', sf: 'moon' },
];

const FEW = 6;

const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

/**
 * Today's habits by part of the day, one card for each. A part that is all done folds to one line; tapping
 * its title opens or folds it. Hold a habit's circle to tick it (or tap it, with prefs.holdTick off), tap its
 * name for its page, hold it for the menu; ▶ counts down a habit that has a time.
 * isDone(habit), onToggle(habit), onPart(habit, part, isLast), coreAction(habit) => { label, onPress } | null
 * `back`: the list is yesterday's (`today` is its day), to fill in what was done and never ticked. `days`: the switch between the two.
 */
export default function HabitList({ today, now, back = false, days, coreIds, dayIds, focusId, minimumDay, isDone, onToggle, onPart, onTimer, onTimerEnd, onTimerReset, onGoal, onShort, coreAction, onEdit, onDelete, onAdd, adding, children }) {
  const { state, setPref, updateHabit, pauseHabit, resumeHabit } = useStore();
  const counts = withWater(useHealth().counts, state, today);
  const [folds, setFolds] = useState({}); // { 'day:group': folded } once you tap a title
  const [menu, setMenu] = useState(null);
  const [page, setPage] = useState(null); // the habit whose page is open
  const [tips, setTips] = useState(null); // the habit whose tips are open

  const hold = state.prefs?.holdTick !== false;
  const firstTime = Object.values(state.completions || {}).filter((ids) => ids.length).length < 2; // after that you know
  const running = runningTimer(state)?.id;

  const isMain = (h) => coreIds.has(h.id) || dayIds.has(h.id) || h.id === focusId;
  const mine = back ? habitsThen(state, today) : habitsOn(state, today);
  const away = back ? [] : state.habits.filter((h) => !mine.includes(h));
  const canFilter = mine.some(isMain);
  const coreOnly = canFilter && !!state.prefs?.coreOnly;
  // Nothing to filter in a first, short list.
  const few = mine.length <= FEW && isNewcomer(state, today);
  const shown = coreOnly ? mine.filter(isMain) : mine;
  const hidden = mine.length - shown.length;
  // One counted by the week isn't in today's count until it is done, or until its week needs today.
  const asked = shown.filter((h) => !isWeekly(h) || habitDone(state, h, today) || weekOf(state, h, today).due);
  const doneCount = asked.filter(isDone).length;

  // A habit done in parts gives one row for each part, in its own part of the day.
  const rows = shown.flatMap((h) => {
    const parts = habitParts(h);
    const group = (when) => (minimumDay ? (dayIds.has(h.id) ? 'asks' : 'bonus') : isWeekly(h) ? 'week' : when);
    // Its circle is about today; the row fades when the week has nothing left to ask.
    const week = isWeekly(h) ? { ...weekOf(state, h, today), ...(back && { due: false }) } : null; // no day that is over can still count
    if (!parts) return [{ key: h.id, habit: h, done: isDone(h), ticked: isCounted(h) ? week.today : isDone(h), week, group: group(whenOf(h)) }];
    const ticked = state.parts?.[today]?.[h.id] || [];
    return parts.map((part) => ({
      key: `${h.id}:${part.key}`,
      habit: h,
      part,
      isLast: parts.every((p) => p.key === part.key || ticked.includes(p.key)),
      done: isDone(h) || ticked.includes(part.key),
      group: group(part.when),
    }));
  });
  const groups = (minimumDay ? MINIMUM : MOMENTS)
    .map((g) => ({ ...g, rows: rows.filter((r) => r.group === g.key) }))
    .filter((g) => g.rows.length);

  const menuItems = (h) => {
    const core = coreAction(h);
    const goal = goalOf(state, h);
    // Weekly habits, habits done in parts and the night's sleep have their place already.
    const moves = isWeekly(h) || habitParts(h) || goal?.kind === 'sleep' ? [] : MOVES.filter((m) => m.key !== whenOf(h));
    return [
      { label: 'Tips', icon: 'bulb-outline', sf: 'lightbulb', onPress: () => setTips(h) },
      { label: 'See how it grows', icon: 'leaf-outline', sf: 'leaf', onPress: () => setPage(h) },
      core ? { ...core, icon: coreIds.has(h.id) ? 'star-outline' : 'star', sf: coreIds.has(h.id) ? 'star.slash' : 'star' } : null,
      ...moves.map(({ key, ...m }) => ({
        ...m,
        onPress: () => {
          ease();
          updateHabit(h.id, { when: key });
        },
      })),
      minutesOf(h) && timerOf(state, h.id, today, 0)
        ? { label: 'Start the timer over', icon: 'refresh-outline', sf: 'arrow.counterclockwise', onPress: () => onTimerReset(h) }
        : null,
      // Only what the habit is about: a goal for Steps or Sleep, a time for Read, nothing for Floss.
      !goal
        ? null
        : goal.kind === 'time'
          ? { label: goal.value ? `Time: ${goalText(goal)}` : 'Add a timer', icon: 'timer-outline', sf: 'timer', onPress: () => onGoal(h) }
          : { label: `Goal: ${goalText(goal)}`, icon: 'flag-outline', sf: 'flag', onPress: () => onGoal(h) },
      {
        label: 'Turn off for a week',
        icon: 'pause-circle-outline',
        sf: 'pause.circle',
        onPress: () => {
          ease();
          pauseHabit(h.id);
          showToast(`${h.name} is off for a week`, { label: 'Undo', onPress: () => resumeHabit(h.id) });
        },
      },
      { label: 'Edit habit', icon: 'create-outline', sf: 'pencil', onPress: () => onEdit(h) },
      { label: 'Delete habit', icon: 'trash-outline', sf: 'trash', destructive: true, onPress: () => onDelete(h) },
    ].filter(Boolean);
  };

  const openMenu = (h, ev) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const y = ev?.nativeEvent?.pageY;
    setMenu({ title: h.name, anchor: typeof y === 'number' ? { y: y - 24, height: 48 } : null, items: menuItems(h) });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text style={styles.heading} accessibilityRole="header" maxFontSizeMultiplier={1.35}>
          Habits
        </Text>
        <Text style={styles.count} maxFontSizeMultiplier={1.35} accessibilityLabel={`${doneCount} of ${asked.length} done ${back ? 'yesterday' : 'today'}`}>
          {doneCount}/{asked.length}
        </Text>
        <View style={{ flex: 1 }} />
        {canFilter && (coreOnly || !few) ? (
          <Pressable
            onPress={() => {
              ease();
              setPref('coreOnly', !coreOnly);
            }}
            hitSlop={6}
            accessibilityRole="switch"
            aria-checked={coreOnly}
            accessibilityLabel="Show core habits only"
            style={[styles.chip, coreOnly && styles.chipOn]}
          >
            <Ionicons name="star" size={12} color={coreOnly ? colors.text : colors.accentText} />
            <Text style={[styles.chipText, coreOnly && { color: colors.text }]} maxFontSizeMultiplier={1.2}>
              Core only
            </Text>
          </Pressable>
        ) : null}
        {onAdd ? (
          <Pressable onPress={onAdd} hitSlop={6} accessibilityRole="button" aria-expanded={adding} accessibilityLabel="Add a habit" style={[styles.chip, styles.add, adding && styles.chipOn]}>
            <Ionicons name={adding ? 'close' : 'add'} size={20} color={adding ? colors.text : colors.accentText} />
          </Pressable>
        ) : null}
      </View>
      {days}
      <ProgressBar value={asked.length ? doneCount / asked.length : 0} color={colors.accent2} height={6} />
      {!coreOnly && asked.length && doneCount === asked.length ? <Text style={styles.allDone}>Every habit done 🎉</Text> : null}

      {children}
      {groups.map((g) => {
        const done = g.rows.filter((r) => r.done).length;
        const complete = done === g.rows.length;
        const foldKey = `${today}:${g.key}`;
        const folded = folds[foldKey] ?? (complete || g.key === 'bonus');
        return (
          <View key={g.key} style={styles.card}>
            <Pressable
              onPress={() => {
                ease();
                setFolds((f) => ({ ...f, [foldKey]: !folded }));
              }}
              accessibilityRole="button"
              aria-expanded={!folded}
              accessibilityLabel={`${g.title}, ${done} of ${g.rows.length} done`}
              style={styles.head}
            >
              <Ionicons name={g.icon} size={18} color={g.color} />
              <Text style={styles.title}>{g.title}</Text>
              {complete ? (
                <Ionicons name="checkmark-circle" size={18} color={colors.accent2} />
              ) : g.key === 'week' ? null : ( // its rows say how the week is going
                <Text style={styles.groupCount}>
                  {done}/{g.rows.length}
                </Text>
              )}
              <Ionicons name={folded ? 'chevron-down' : 'chevron-up'} size={16} color={colors.muted} />
            </Pressable>
            {folded
              ? null
              : g.rows.map((r, i) => {
                  const h = r.habit;
                  const minutes = back ? null : minutesOf(h); // nothing to count down on a day that is over
                  return (
                    <HabitRow
                      // Remounts when its countdown starts or stops, so it always shows the right time.
                      key={`${r.key}${running === h.id ? ':on' : ''}`}
                      row={r}
                      first={i === 0}
                      core={coreIds.has(h.id)}
                      focus={h.id === focusId}
                      // Both halves in one card (a minimum day): say which is which.
                      showPart={!!r.part && g.rows.some((x) => x !== r && x.habit.id === h.id)}
                      streak={isWeekly(h) ? habitWeekStreak(state, h.id, now) : habitStreak(state, h.id, now)}
                      goal={goalToday(state, h, counts, today)}
                      // Minutes Apple Health counted, of a habit like Gym or Cardio.
                      counted={kindOf(h) ? null : countedToday(h, counts, today)}
                      minutes={minutes}
                      timerAt={(ms) => (minutes && !r.done ? timerOf(state, h.id, today, ms) : null)}
                      hold={hold}
                      items={menuItems(h)}
                      onTick={() => (r.part ? onPart(h, r.part.key, !r.done && r.isLast) : onToggle(h))}
                      onShort={onShort}
                      onTimer={() => onTimer(h)}
                      onTimerEnd={() => onTimerEnd(h)}
                      onMenu={(ev) => openMenu(h, ev)}
                      onOpen={() => setPage(h)}
                    />
                  );
                })}
          </View>
        );
      })}

      {away.length ? (
        <View style={styles.card}>
          <Pressable
            onPress={() => {
              ease();
              setFolds((f) => ({ ...f, off: !f.off }));
            }}
            accessibilityRole="button"
            aria-expanded={!!folds.off}
            accessibilityLabel={`Off for now, ${away.length}`}
            style={styles.head}
          >
            <Ionicons name="pause-circle" size={18} color={colors.muted} />
            <Text style={[styles.title, { color: colors.muted }]}>Off for now</Text>
            <Text style={styles.groupCount}>{away.length}</Text>
            <Ionicons name={folds.off ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
          </Pressable>
          {folds.off
            ? away.map((h, i) => (
                <View key={h.id} style={styles.row}>
                  {i ? <View style={styles.line} /> : null}
                  <Pressable onPress={() => setPage(h)} accessibilityRole="button" style={({ pressed }) => [styles.main, { flex: 1 }, pressed && { opacity: 0.6 }]}>
                    <HabitIcon habit={h} style={styles.faded} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.name, { color: colors.muted }]}>{h.name}</Text>
                      <Text style={styles.counted}>Back on {dayTitle(shiftDay(pauseOn(state, h.id, today).to, 1))}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      ease();
                      resumeHabit(h.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Turn ${h.name} on`}
                    style={({ pressed }) => [styles.turnOn, pressed && { opacity: 0.6 }]}
                  >
                    <Text style={styles.turnOnText}>Turn on</Text>
                  </Pressable>
                </View>
              ))
            : null}
        </View>
      ) : null}

      <Text style={styles.foot}>
        {back ? `What you tick here counts for ${dayTitle(today)}. ` : ''}{hidden ? `${hidden} more habit${hidden === 1 ? '' : 's'} hidden. ` : ''}{firstTime ? (hold ? 'Hold a circle to tick it, a name to edit it.' : 'Tap a circle to tick it, hold a name to edit it.') : ''}
      </Text>
      <HoldMenu menu={menu} onClose={() => setMenu(null)} />
      <TipsSheet habit={tips} onClose={() => setTips(null)} />
      <HabitPage
        habit={page}
        onClose={() => setPage(null)}
        onEdit={(h) => {
          // On the iPhone the next window can't open while this one is still going away.
          setPage(null);
          setTimeout(() => onEdit(h), 600);
        }}
      />
    </View>
  );
}

/** One habit: its icon in its attribute's colour, the name, the streak, its timer and the circle that ticks it. */
function HabitRow({ row, first, core, focus, showPart, streak, goal, counted, minutes, timerAt, hold, items, onTick, onShort, onTimer, onTimerEnd, onMenu, onOpen }) {
  const { habit: h, done } = row;
  const [ms, setMs] = useState(() => Date.now());
  const timer = timerAt(ms);
  const counting = !!timer?.running;
  useEffect(() => {
    if (!counting) return undefined;
    const id = setInterval(() => setMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [counting]);
  const over = counting && timer.left <= 0;
  useEffect(() => {
    if (over) onTimerEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const timerText = timer ? `${countdown(timer.left)}${counting ? '' : ' left, paused'}` : null;
  return (
    <View style={styles.row}>
      {first ? null : <View style={styles.line} />}
      {/* The menu's own wrapper on the iPhone takes the width of this box. */}
      <View style={{ flex: 1 }}>
        <NativeHold title={h.name} items={items}>
          <RowMain
            row={row}
            core={core}
            focus={focus}
            showPart={showPart}
            streak={streak}
            goal={goal}
            counted={counted}
            timerText={timerText}
            counting={counting}
            items={items}
            onPress={onOpen}
            onTick={onTick}
            onLongPress={Platform.OS === 'ios' ? undefined : onMenu}
          />
        </NativeHold>
      </View>
      {minutes && !done ? (
        <Pressable
          onPress={onTimer}
          accessibilityRole="button"
          accessibilityLabel={counting ? `Pause ${h.name}` : timer ? `Carry on with ${h.name}, ${countdown(timer.left)} left` : `Start ${h.name}, ${minutes} minutes`}
          style={({ pressed }) => [styles.playArea, pressed && { opacity: 0.6 }]}
        >
          <View style={[styles.play, counting && styles.playOn]}>
            <Ionicons name={counting ? 'pause' : 'play'} size={15} color={colors.text} style={!counting && { marginLeft: 2 }} />
          </View>
        </Pressable>
      ) : null}
      <HoldTick done={row.ticked ?? done} part={timer ? 1 - timer.left / timer.total : (goal?.part ?? 0)} hold={hold} onTick={onTick} onShort={onShort} />
    </View>
  );
}

/** The part of a row that opens the habit's page, or the menu when held. Screen readers tick the habit from here, without holding. */
function RowMain({ row, core, focus, showPart, streak, goal, counted, timerText, counting, items, onPress, onTick, onLongPress, ...rest }) {
  const { habit: h, part, done, week } = row;
  const stat = STATS[h.stat || 'discipline'];
  const unit = isWeekly(h) ? 'week' : 'day';
  const label = [
    h.name,
    part?.label,
    timerText ? `timer ${timerText}` : null,
    counted ? `${counted} today` : timerText ? null : goal?.text,
    week && isCounted(h) ? `${week.count} of ${week.times} this week` : null,
    week?.due ? 'today counts' : null,
    core ? 'core habit' : null,
    focus ? "today's focus" : null,
    streak > 1 ? `${streak} ${unit} streak` : null,
    stat.label,
  ];
  return (
    <Pressable
      {...rest}
      onPress={onPress}
      onAccessibilityTap={onTick}
      // On the iPhone holding opens the system's own menu (NativeHold) instead.
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="checkbox"
      aria-checked={row.ticked ?? done}
      accessibilityLabel={label.filter(Boolean).join(', ')}
      accessibilityHint={row.ticked ?? done ? 'Double-tap to mark as not done' : 'Double-tap to mark as done'}
      // Android tells a screen reader's double tap as one more action.
      accessibilityActions={[...(ANDROID ? [{ name: 'activate' }] : []), ...items.map((a) => ({ name: a.label, label: a.label }))]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => (actionName === 'activate' ? onTick() : items.find((a) => a.label === actionName)?.onPress())}
      style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
    >
      <HabitIcon habit={h} part={part?.key} style={done && styles.faded} />
      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, done && { color: colors.muted }]} numberOfLines={2}>
            {h.name}
            {showPart ? ` · ${part.label}` : ''}
          </Text>
          {core ? <Ionicons name="star" size={12} color={colors.accentText} /> : null}
        </View>
        {timerText ? <Text style={[styles.timer, !counting && { color: colors.muted }]}>{timerText}</Text> : null}
        {counted ? <Text style={styles.counted}>{counted} today</Text> : goal && !timerText ? <Text style={styles.counted}>{goal.text}</Text> : null}
        {week && (isCounted(h) || week.due) ? <Week week={week} counted={isCounted(h)} color={stat.color} /> : null}
        {focus && !timerText ? <Text style={styles.focus}>{"Today's focus"}</Text> : null}
      </View>
      {streak > 2 ? <Text style={styles.streak}>🔥 {streak}</Text> : null}
    </Pressable>
  );
}

/** The week of a habit that asks for a few times: a dot for each, and a word on the days it can't wait any longer. */
function Week({ week: { count, times, due }, counted, color }) {
  return (
    <View style={styles.week}>
      {counted ? Array.from({ length: Math.max(times, count) }, (_, i) => <View key={i} style={[styles.dot, i < count && { backgroundColor: color, borderColor: color }]} />) : null}
      <Text style={[styles.weekText, counted && { marginLeft: 3 }, due && styles.due]}>{due ? 'Today counts' : `${count} of ${times}`}</Text>
    </View>
  );
}

const styles = accentStyles(() => ({
  wrap: { marginTop: 10, marginBottom: 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP },
  heading: { color: colors.text, fontSize: 22, fontWeight: '700' },
  count: { color: colors.muted, fontSize: 17, marginTop: 2, ...numBold },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  add: { width: MIN_TAP, paddingHorizontal: 0, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  allDone: { color: colors.accent2, fontSize: 14, fontWeight: '600', marginTop: 10 },
  card: {
    marginTop: 12,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHi,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 16 },
  title: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  groupCount: { color: colors.muted, fontSize: 14, ...numBold },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 14, paddingVertical: 8 },
  faded: { opacity: 0.45 },
  turnOn: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 16 },
  turnOnText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  line: { position: 'absolute', top: 0, left: 64, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderHi },
  playArea: { width: MIN_TAP, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  play: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.borderHi },
  playOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  timer: { color: colors.accentText, fontSize: 14, marginTop: 1, ...numBold },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: colors.text, fontSize: 17, fontWeight: '500', flexShrink: 1 },
  focus: { color: colors.gold, fontSize: 13, fontWeight: '600', marginTop: 1 },
  counted: { color: colors.muted, fontSize: 13, marginTop: 1 },
  week: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: colors.muted },
  due: { color: colors.gold, fontWeight: '600' },
  weekText: { color: colors.muted, fontSize: 13 },
  streak: { color: colors.muted, fontSize: 14, ...numBold },
  foot: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 12, marginBottom: 8 },
}));
