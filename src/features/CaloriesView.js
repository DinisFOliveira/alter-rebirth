import React, { useContext, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AddFoodSheet from './AddFoodSheet';
import { Button, Card, KEYBOARD_DONE, ProgressBar, PromptModal } from './components';
import { CopySheet, DayPickerSheet, EntrySheet, MACRO, WhenSheet } from './diarySheets';
import HoldMenu, { NativeHold } from './HoldMenu';
import { ANDROID, HEALTH } from './phone';
import SwipeRow, { swipeA11y, useDeferredDelete } from './SwipeRow';
import { addDays, parseDay } from './dates';
import FoodPlate, { PlateIcon } from './FoodPlate';
import { plateOf } from './foodStats';
import { onTap } from './links';
import GoalSetupSheet from './GoalSetupSheet';
import { TabContext, scrollPageTo } from './nav';
import { nowHHMM } from './clock';
import { foodEmoji } from './foodEmoji';
import { useHealth } from './health';
import { showToast } from './toast';
import { QUICK_ADD, dayLog, entryTotals, goalNumbers, goalOn, mealForTime, projection, remaining, usualMeal } from './nutrition';
import PlanCard, { TONE } from './PlanCard';
import { planCheck } from './planCheck';
import { MEAL_COLOR } from './plateArt';
import { NumberField, fmt, fmtKg, parseNumber } from './planUi';
import { isJump, weighLine } from './weighLine';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';
import WeekStrip from './WeekStrip';
import WaterCard from './WaterCard';

const MAX_BACK = 60;

/** Where a press happened, for a menu to open there. */
const anchorOf = (ev) => {
  const y = ev?.nativeEvent?.pageY;
  return typeof y === 'number' ? { y: y - 24, height: 48 } : null;
};
const buzz = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${text}`)) onOk();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

/** Kilos from one weigh-in to the next that are more likely a typo. */
const ODD_KG = 4;
const EVENING = 18; // before that nobody has finished eating

const latestWeight = (state, upTo) => {
  const days = Object.keys(state.body.weights)
    .filter((d) => d <= upTo)
    .sort();
  return days.length ? state.body.weights[days[days.length - 1]] : null;
};

/** What is under an exercise's name: when and how long, and why its calories aren't added. */
const exerciseMeta = (e) => [e.at, e.minutes && `${e.minutes} min`, e.guess && 'Estimate', e.auto && 'From your workout in Train', e.planned && 'Already in your plan'].filter(Boolean).join(' · ');

/** The calorie diary: goal − food + exercise = remaining, meals, exercise and your goal. */
export default function CaloriesView() {
  const { state, logWeight, deleteDiary, deleteDiaryMany, duplicateDiary, moveDiary, repeatDiary, addBurn, deleteBurn, saveMeal, finishDiary, setDayNote } = useStore();
  const now = useNow();
  const health = useHealth();
  const today = dayKey(now);
  const [picked, setPicked] = useState(null); // a day key; null is today
  const oldest = dayKey(addDays(now, -MAX_BACK));
  const day = picked && picked < today ? (picked < oldest ? oldest : picked) : today;
  const back = Math.round((parseDay(today) - parseDay(day)) / 86400000);
  const yesterday = dayKey(addDays(parseDay(day), -1));
  const dayLabel =
    back === 0 ? 'Today' : back === 1 ? 'Yesterday' : parseDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const monthLabel = parseDay(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toUpperCase();
  // The arrows move a week, landing on the same weekday (never past today or before the oldest day).
  const moveWeek = (n) => {
    const d = dayKey(addDays(parseDay(day), 7 * n));
    setPicked(d > today ? null : d < oldest ? oldest : d);
    setSelecting(null);
  };
  const pick = (d) => {
    setPicked(d === today ? null : d);
    setSelecting(null);
  };
  const [adding, setAdding] = useState(null); // the time ('HH:MM') food is being added at
  const [addStart, setAddStart] = useState('search'); // what the food sheet opens on
  const [weighing, setWeighing] = useState(false);
  const [setup, setSetup] = useState(false);
  const [editing, setEditing] = useState(null); // diary entry
  const [saving, setSaving] = useState(null); // an hour's food to save as one of your meals
  const [noting, setNoting] = useState(false);
  const [menu, setMenu] = useState(null); // the menu you opened by holding something
  const [job, setJob] = useState(null); // moving or copying food to another day
  const [selecting, setSelecting] = useState(null); // ids picked in select mode; null when not selecting
  const [calendar, setCalendar] = useState(false);
  const [copying, setCopying] = useState(null); // copying foods here: from the day 'before', or from 'any' day, picked first
  const [burn, setBurn] = useState(null); // { name, kcal } while adding exercise
  // A deleted food waits a few seconds as an Undo row before it really goes.
  const deletes = useDeferredDelete(deleteDiary);

  // Reminders and the Home Screen shortcuts: today's diary, and on top of it the food sheet or the weight.
  useEffect(() => {
    let timer;
    const stop = onTap('diary', (action) => {
      setPicked(null);
      setSelecting(null);
      setWeighing(false);
      clearTimeout(timer);
      if (action === 'diary') return;
      // A moment for the app to be on screen: iOS won't open a sheet over an app still arriving.
      timer = setTimeout(() => {
        if (action === 'weigh') {
          setWeighing(true);
          return;
        }
        setAddStart(action === 'log' ? 'search' : action);
        setAdding(nowHHMM(new Date()));
      }, 350);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, []);

  const goal = state.nutrition?.goal;
  const r = remaining(state, day);
  const t = r.targets;
  const weight = state.body.weights[day];
  const lastKg = latestWeight(state, day);
  // 87 typed for 78 would bend the trend, and the calories that follow it, for weeks.
  const saveWeight = (kg) => {
    const before = latestWeight(state, yesterday);
    const off = kg != null && before != null ? kg - before : 0;
    if (Math.abs(off) < ODD_KG) {
      if (back === 0 && isJump(state.body.weights, day, kg)) showToast(weighLine(state.body.weights, day, kg));
      return logWeight(day, kg);
    }
    return Alert.alert(`${fmtKg(kg)} kg?`, `That's ${fmtKg(Math.abs(off))} kg ${off > 0 ? 'more' : 'less'} than your last weigh-in, ${fmtKg(before)} kg.`, [
      { text: "No, it's a typo", style: 'cancel' },
      { text: "Yes, it's right", onPress: () => logWeight(day, kg) },
    ]);
  };
  // Where days like this one lead: only once you say the day is fully logged, so it isn't half a day.
  const finished = !!state.nutrition?.done?.[day];
  const plate = plateOf(state, day, back === 0 && !finished, r);
  // Before a goal the app doesn't know what your body burns.
  const proj = finished && goal ? projection(state, day, lastKg) : null;
  const leastKcal = goal?.mode === 'custom' ? goalNumbers(goalOn(state, day)).min : 1200;
  const tooLittle = r.food.kcal < leastKcal;
  const log = dayLog(state, day);
  // Copy opens on the day before, like Macros (empty or not); any other day is a tap away.
  const copyLabel = `Copy from ${back === 0 ? 'yesterday' : 'the day before'}`;
  const note = state.nutrition?.notes?.[day] || '';
  // New food goes in at the time it is now (on any day you look at).
  const nowAt = nowHHMM(now);
  // Tapping a meal on the plate goes down to it. Where things are on the page, each inside the one before it.
  const places = useRef({ view: 0, log: 0, plan: 0, hours: {} });
  const showMeal = (key) => {
    const first = log.find((grp) => mealForTime(grp.hour) === key);
    const { view, log: list, hours } = places.current;
    if (first) scrollPageTo('train', view + list + (hours[first.hour] ?? 0) - 12);
    else setAdding(nowAt);
  };
  // With nothing else to say about today, the line under the plate says whether the weight follows; the plan card says why.
  const check = back === 0 && plate.note === t.label ? planCheck(state, today) : null;
  const verdict = check && check.tone !== 'unknown' ? check : null;
  // What you usually eat at this time, ready to log.
  const usual = back === 0 ? usualMeal(state, today, nowAt) : null;
  const logUsual = () => {
    const ids = repeatDiary(usual.picks, today, nowAt);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(`🔁 Usual ${usual.meal} · ${fmt(usual.kcal)} kcal`, { label: 'Undo', onPress: () => deleteDiaryMany(today, ids) });
  };

  const logged = (d) => !!state.nutrition?.diary?.[d]?.length;
  // Is there any other day to copy from?
  const canCopy = Object.keys(state.nutrition?.diary || {}).some((d) => d !== day && logged(d));
  const allIds = log.flatMap((grp) => grp.entries.map((e) => e.id));
  const onDay = (d) => (d === today ? 'today' : d === dayKey(addDays(now, -1)) ? 'yesterday' : parseDay(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  const moveJob = (ids, at, copy) =>
    setJob({
      title: copy ? (ids.length === 1 ? 'Copy to' : `Copy ${ids.length} foods to`) : ids.length === 1 ? 'Move' : `Move ${ids.length} foods`,
      confirm: copy ? 'Copy' : 'Move',
      day: copy ? today : day,
      at,
      many: ids.length > 1,
      onConfirm: (d, time) => {
        moveDiary(day, ids, d, time, copy);
        setSelecting(null);
      },
    });

  // Hold a food: the same menu as in Macros (the system's own on the iPhone, with the same SF Symbols).
  const entryItems = (e) => [
    { label: 'Edit', icon: 'pencil-outline', sf: 'pencil', onPress: () => setEditing(e) },
    { label: 'Duplicate', icon: 'duplicate-outline', sf: 'plus.square.on.square', onPress: () => duplicateDiary(day, e.id) },
    { label: 'Move…', icon: 'time-outline', sf: 'clock.arrow.circlepath', onPress: () => moveJob([e.id], e.at, false) },
    ...(back > 0 ? [{ label: 'Copy to today', icon: 'copy-outline', sf: 'doc.on.doc', onPress: () => moveDiary(day, [e.id], today, null, true) }] : []),
    { label: 'Copy to…', icon: 'calendar-outline', sf: 'calendar.badge.plus', onPress: () => moveJob([e.id], e.at, true) },
    { label: 'Select', icon: 'checkmark-circle-outline', sf: 'checkmark.circle', onPress: () => setSelecting([e.id]) },
    { label: 'Delete', icon: 'trash-outline', sf: 'trash', destructive: true, onPress: () => deletes.schedule(day, e.id) },
  ];
  const entryMenu = (e, ev) => {
    buzz();
    setMenu({ title: e.name, anchor: anchorOf(ev), items: entryItems(e) });
  };

  // An hour's time: everything eaten in that hour at once.
  const groupMenu = (grp, ev) => {
    const ids = grp.entries.map((e) => e.id);
    setMenu({
      title: `${grp.hour} · ${fmt(grp.totals.kcal)} kcal`,
      anchor: anchorOf(ev),
      items: [
        { label: `Add food at ${grp.hour}`, icon: 'add-circle-outline', onPress: () => setAdding(grp.hour) },
        ...(back > 0 ? [{ label: 'Copy to today', icon: 'copy-outline', onPress: () => moveDiary(day, ids, today, null, true) }] : []),
        { label: 'Copy to…', icon: 'calendar-outline', onPress: () => moveJob(ids, grp.entries[0].at, true) },
        { label: 'Save as one of my meals', icon: 'bookmark-outline', onPress: () => setSaving(grp) },
        { label: 'Select', icon: 'checkmark-circle-outline', onPress: () => setSelecting(ids) },
        {
          label: 'Delete',
          icon: 'trash-outline',
          destructive: true,
          onPress: () => ask(`Delete the food at ${grp.hour}?`, `${ids.length} item${ids.length === 1 ? '' : 's'} will be removed.`, 'Delete', () => deleteDiaryMany(day, ids)),
        },
      ],
    });
  };

  // The ••• button: things for the whole day.
  const dayMenu = (ev) =>
    setMenu({
      title: dayLabel,
      anchor: anchorOf(ev),
      items: [
        ...(canCopy ? [{ label: 'Copy from another day', icon: 'documents-outline', onPress: () => setCopying('any') }] : []),
        ...(allIds.length ? [{ label: 'Select', icon: 'checkmark-circle-outline', onPress: () => setSelecting([]) }] : []),
        { label: note ? 'Edit note' : 'Add a note', icon: 'create-outline', onPress: () => setNoting(true) },
        ...(allIds.length ? [{ label: 'Save as one of my meals', icon: 'bookmark-outline', onPress: () => setSaving({ totals: r.diary.totals }) }] : []),
        ...(r.food.kcal > 0 ? [{ label: finished ? 'Not finished yet' : 'Finish this log', icon: 'checkmark-done-outline', onPress: () => finishDiary(day, !finished) }] : []),
        ...(allIds.length
          ? [{ label: 'Delete all food', icon: 'trash-outline', destructive: true, onPress: () => ask(`Delete all the food on ${onDay(day)}?`, `${allIds.length} item${allIds.length === 1 ? '' : 's'} will be removed.`, 'Delete', () => deleteDiaryMany(day, allIds)) }]
          : []),
      ],
    });

  const noteMenu = (ev) =>
    note
      ? setMenu({
          title: 'Note',
          anchor: anchorOf(ev),
          items: [
            { label: 'Edit note', icon: 'pencil-outline', onPress: () => setNoting(true) },
            { label: 'Delete note', icon: 'trash-outline', destructive: true, onPress: () => setDayNote(day, '') },
          ],
        })
      : setNoting(true);

  // Select mode: tap foods to pick them, then act on all of them.
  const picks = selecting || [];
  const toggle = (id) => setSelecting((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const selectBar = selecting ? (
    <View style={styles.selBar}>
      <View style={styles.selTop}>
        <Text style={styles.selCount}>{picks.length ? `${picks.length} selected` : 'Tap foods to select them'}</Text>
        <Pressable onPress={() => setSelecting(picks.length === allIds.length ? [] : allIds)} accessibilityRole="button" style={styles.selLink}>
          <Text style={styles.selLinkText}>{picks.length === allIds.length ? 'Select none' : 'Select all'}</Text>
        </Pressable>
        <Pressable onPress={() => setSelecting(null)} accessibilityRole="button" style={styles.selLink}>
          <Text style={[styles.selLinkText, { fontWeight: '800' }]}>Done</Text>
        </Pressable>
      </View>
      <View style={styles.selActions}>
        {[
          back > 0
            ? { label: 'Copy to today', icon: 'copy-outline', onPress: () => (moveDiary(day, picks, today, null, true), setSelecting(null)) }
            : { label: 'Duplicate', icon: 'duplicate-outline', onPress: () => (moveDiary(day, picks, day, null, true), setSelecting(null)) },
          { label: 'Copy to…', icon: 'calendar-outline', onPress: () => moveJob(picks, log.flatMap((g) => g.entries).find((e) => picks.includes(e.id))?.at || nowAt, true) },
          { label: 'Move…', icon: 'time-outline', onPress: () => moveJob(picks, log.flatMap((g) => g.entries).find((e) => picks.includes(e.id))?.at || nowAt, false) },
          {
            label: 'Delete',
            icon: 'trash-outline',
            danger: true,
            onPress: () => ask(`Delete ${picks.length} item${picks.length === 1 ? '' : 's'}?`, 'They will be removed from this day.', 'Delete', () => (deleteDiaryMany(day, picks), setSelecting(null))),
          },
        ].map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            disabled={!picks.length}
            accessibilityRole="button"
            style={({ pressed }) => [styles.selAction, !picks.length && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name={a.icon} size={22} color={a.danger ? colors.danger : colors.text} />
            <Text style={[styles.selActionText, a.danger && { color: colors.danger }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  ) : null;

  const burnKcal = burn ? parseNumber(burn.kcal, 1, 5000) : null;
  const addBurnNow = () => {
    if (!burn?.name.trim() || burnKcal == null) return;
    addBurn(day, { name: burn.name.trim(), kcal: Math.round(burnKcal) });
    setBurn(null);
  };

  // The scale comes before breakfast: until noon its field is on top.
  const scaleFirst = back === 0 && now.getHours() < 12;
  const weightField = (
    <View style={[styles.weightRow, scaleFirst && { marginTop: 12, marginBottom: 0 }]}>
      <View style={{ flex: 1 }}>
        <NumberField key={day} label={`Weight · ${back < 2 ? dayLabel.toLowerCase() : dayLabel}`} unit="kg" value={weight} decimals={1} min={30} max={300} onCommit={saveWeight} />
      </View>
    </View>
  );

  return (
    <View
      onLayout={(e) => {
        places.current.view = e.nativeEvent.layout.y;
      }}
    >
      {!goal ? (
        <Card style={{ borderColor: colors.accentText }}>
          <Text style={styles.cardTitle}>🎯 Set your calorie goal</Text>
          <Text style={styles.muted}>Then you see how much is left each day. Until then, only what you eat.</Text>
          <Button label="Set my goal" onPress={() => setSetup(true)} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      <View style={styles.head}>
        <Pressable onPress={() => setCalendar(true)} accessibilityRole="button" accessibilityLabel={`${dayLabel}. Pick a day`} style={styles.headTitle}>
          <Text style={styles.headDay} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityLiveRegion="polite">
            {dayLabel}
          </Text>
          <Ionicons name="chevron-down" size={20} color={colors.muted} style={{ marginTop: 6 }} />
        </Pressable>
        {back > 0 ? (
          <Pressable onPress={() => pick(today)} accessibilityRole="button" accessibilityLabel="Go to today" style={styles.headPill}>
            <Text style={styles.headPillText}>Today</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => setCalendar(true)} accessibilityRole="button" accessibilityLabel="Calendar" style={styles.headRound}>
            <Ionicons name="calendar-clear-outline" size={20} color={colors.text} />
          </Pressable>
        )}
        <Pressable onPress={dayMenu} accessibilityRole="button" accessibilityLabel="More for this day" style={styles.headRound}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.subHead}>
        <Text style={styles.headMonth}>{monthLabel}</Text>
        <Pressable onPress={() => moveWeek(-1)} disabled={day <= oldest} accessibilityRole="button" accessibilityLabel="Previous week" style={[styles.weekArrow, day <= oldest && { opacity: 0.3 }]}>
          <Ionicons name="chevron-back" size={18} color={colors.muted} />
        </Pressable>
        <Pressable onPress={() => moveWeek(1)} disabled={back === 0} accessibilityRole="button" accessibilityLabel="Next week" style={[styles.weekArrow, back === 0 && { opacity: 0.3 }]}>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </View>

      <WeekStrip state={state} selected={day} today={today} oldest={oldest} onPick={pick} />

      <View style={styles.hero}>
        <FoodPlate plate={plate} onMeal={showMeal} onPress={() => setAdding(nowAt)} />
        <View style={styles.facts}>
          <Text style={styles.eaten} numberOfLines={1} adjustsFontSizeToFit accessible accessibilityLabel={`${fmt(r.food.kcal)}${goal ? ` of ${fmt(plate.goal)}` : ''} kcal eaten`}>
            {fmt(r.food.kcal)}
            <Text style={styles.eatenOf}>{goal ? ` / ${fmt(plate.goal)} kcal` : ' kcal'}</Text>
          </Text>
          {[
            ['Protein', r.food.protein, t.protein, MACRO.p],
            ['Carbs', r.food.carbs, t.carbs, MACRO.c],
            ['Fat', r.food.fat, t.fat, MACRO.f],
          ].map(([label, got, want, color]) => (
            <View key={label} style={styles.macro} accessible accessibilityLabel={`${label}: ${Math.round(got)}${goal ? ` of ${want}` : ''} grams`}>
              <View style={styles.macroRow}>
                <Text style={styles.macroLabel} maxFontSizeMultiplier={1.25}>
                  {label}
                </Text>
                <Text style={styles.macroValue} maxFontSizeMultiplier={1.25}>
                  {Math.round(got)}
                  <Text style={styles.macroOf}>{goal ? ` / ${want} g` : ' g'}</Text>
                </Text>
              </View>
              {goal ? <ProgressBar value={want ? got / want : 0} color={color} height={4} /> : null}
            </View>
          ))}
          {verdict ? (
            <Pressable
              onPress={() => scrollPageTo('train', places.current.view + places.current.plan - 12)}
              accessibilityRole="button"
              accessibilityLabel={`Your weight: ${verdict.title}`}
              accessibilityHint="Goes to your goal"
              hitSlop={8}
              style={styles.verdict}
            >
              <View style={[styles.verdictDot, { backgroundColor: TONE[verdict.tone] }]} />
              <Text style={styles.verdictText} numberOfLines={1}>
                {verdict.title}
              </Text>
              <Ionicons name="chevron-down" size={14} color={colors.muted} />
            </Pressable>
          ) : (
            <Text style={styles.plateNote} numberOfLines={2}>
              {plate.note}
            </Text>
          )}
        </View>
      </View>
      {scaleFirst ? weightField : null}
      {back === 0 ? <WaterCard /> : null}
      {usual ? (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.noteStrong}>🔁 Your usual {usual.meal}:</Text>
          <View style={styles.ideas}>
            <Pressable onPress={logUsual} accessibilityRole="button" style={styles.idea}>
              <Text style={styles.ideaText} numberOfLines={2}>
                + {usual.names.join(', ')}
              </Text>
              <Text style={styles.ideaMeta}>
                {usual.protein} g · {fmt(usual.kcal)} kcal
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {log.length ? (
        <View
          style={{ marginTop: 18 }}
          onLayout={(e) => {
            places.current.log = e.nativeEvent.layout.y;
          }}
        >
          {selectBar}
          {log.map((grp) => (
            <View
              key={grp.hour}
              onLayout={(e) => {
                places.current.hours[grp.hour] = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.groupHead}>
                <Pressable onPress={(ev) => groupMenu(grp, ev)} onLongPress={(ev) => (buzz(), groupMenu(grp, ev))} accessibilityRole="button" accessibilityLabel={`${grp.hour}, ${fmt(grp.totals.kcal)} kcal. Options`} style={styles.groupTimeBtn}>
                  <View style={[styles.groupDot, { backgroundColor: MEAL_COLOR[mealForTime(grp.hour)] }]} />
                  <Text style={styles.groupTime}>{grp.hour}</Text>
                </Pressable>
                <View style={styles.groupLine} />
                <Text style={styles.groupKcal}>{fmt(grp.totals.kcal)} kcal</Text>
                <Pressable onPress={() => setAdding(grp.hour)} accessibilityRole="button" accessibilityLabel={`Add food at ${grp.hour}`} style={styles.groupAdd} hitSlop={4}>
                  <Ionicons name="add" size={26} color={colors.text} />
                </Pressable>
              </View>
              {grp.entries.map((e) => {
                if (deletes.pending.has(e.id)) return <UndoRow key={e.id} name={e.name} onUndo={() => deletes.undo(e.id)} />;
                // Swipe left, like Macros: delete, or a second one.
                const swipe = selecting
                  ? null
                  : [
                      { label: 'Delete', icon: 'trash', destructive: true, onPress: () => deletes.schedule(day, e.id) },
                      { label: 'Duplicate', icon: 'duplicate', onPress: () => duplicateDiary(day, e.id) },
                    ];
                return (
                  <SwipeRow key={e.id} actions={swipe}>
                    <NativeHold title={e.name} items={selecting ? null : entryItems(e)}>
                      <EntryRow
                        e={e}
                        picked={selecting ? picks.includes(e.id) : null}
                        onPress={() => (selecting ? toggle(e.id) : setEditing(e))}
                        onLongPress={selecting ? undefined : (ev) => entryMenu(e, ev)}
                        native={!selecting && Platform.OS === 'ios'}
                        {...swipeA11y(swipe)}
                      />
                    </NativeHold>
                  </SwipeRow>
                );
              })}
            </View>
          ))}
          <Pressable onPress={() => setAdding(nowAt)} accessibilityRole="button" style={styles.addFoodRow}>
            <Ionicons name="add" size={24} color={colors.text} />
            <Text style={styles.addFoodText}>Add food</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="restaurant-outline" size={40} color={colors.muted} />
          <Text style={styles.emptyTitle}>{r.legacy ? 'Only the totals' : 'Nothing logged'}</Text>
          <Text style={styles.emptyText}>
            {r.legacy
              ? 'This day has no list of foods. Add one and the totals stay as a “Quick add”.'
              : canCopy
                ? 'Add what you ate, or copy from a day you’ve already logged.'
                : 'Add what you ate.'}
          </Text>
          <Button label="＋  Add food" onPress={() => setAdding(nowAt)} style={styles.emptyBtn} />
          {canCopy ? (
            <Button
              label={copyLabel}
              outline
              color={colors.text}
              onPress={() => setCopying('before')}
              style={[styles.emptyBtn, { marginTop: 10 }]}
            />
          ) : null}
        </View>
      )}

      <Pressable onPress={noteMenu} accessibilityRole="button" accessibilityLabel={note ? `Note: ${note}` : 'Add a note for this day'} style={styles.noteRow}>
        <Ionicons name="create-outline" size={22} color={colors.muted} />
        <Text style={[styles.noteText, note && { color: colors.text }]} numberOfLines={2}>
          {note || 'Add a note for this day'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      {scaleFirst ? null : weightField}

      <Card style={styles.mealCard}>
        <View style={styles.mealHead}>
          <Text style={styles.mealTitle}>🏃 Exercise</Text>
          <Text style={styles.mealKcal}>{r.exercise.kcal ? fmt(r.exercise.kcal) : ''}</Text>
        </View>
        {r.exercise.list.map((e) => (
          <Pressable
            key={e.id}
            onPress={
              e.auto
                ? undefined
                : e.from === 'health'
                  ? () => ask('Leave this one out?', `${e.name}, ${e.kcal} kcal. It stays in ${HEALTH}.`, 'Leave out', () => deleteBurn(day, e.id))
                  : () => ask('Delete this exercise?', `${e.name}, ${e.kcal} kcal`, 'Delete', () => deleteBurn(day, e.id))
            }
            disabled={e.auto}
            accessibilityRole={e.auto ? 'text' : 'button'}
            accessibilityLabel={[e.name, `${e.kcal} calories`, exerciseMeta(e)].filter(Boolean).join(', ')}
            style={styles.exEntry}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.entryName}>{e.name}</Text>
              {exerciseMeta(e) ? <Text style={styles.entryMeta}>{exerciseMeta(e)}</Text> : null}
            </View>
            <Text style={[styles.entryKcal, e.planned && { color: colors.muted }]}>{fmt(e.kcal)}</Text>
          </Pressable>
        ))}
        {burn ? (
          <View style={{ gap: 8, marginTop: 6 }}>
            <TextInput
              value={burn.name}
              onChangeText={(v) => setBurn((b) => ({ ...b, name: v }))}
              placeholder="e.g. Football, 60 min"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Exercise name"
              style={styles.input}
              maxLength={40}
              autoFocus
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={burn.kcal}
                onChangeText={(v) => setBurn((b) => ({ ...b, kcal: v }))}
                placeholder="kcal burned"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel="Calories burned"
                style={[styles.input, { flex: 1 }]}
                maxLength={5}
              />
              <Button label="Add" disabled={!burn.name.trim() || burnKcal == null} onPress={addBurnNow} style={{ flex: 1 }} />
            </View>
            {health.on && health.lastSync && !health.last.workout ? (
              <Text style={styles.entryMeta}>
                {ANDROID
                  ? 'Did your watch record it? None came from Health Connect yet. Its app has to share workouts there.'
                  : 'Did your watch record it? None came from Apple Health yet. In the Health app, tap your picture › Apps › Alter Rebirth and turn on Workouts and Active Energy.'}
              </Text>
            ) : null}
            <Pressable onPress={() => setBurn(null)} accessibilityRole="button" style={styles.addRow}>
              <Text style={[styles.addText, { color: colors.muted }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setBurn({ name: '', kcal: '' })} accessibilityRole="button" accessibilityLabel="Add exercise" style={styles.addRow}>
            <Text style={styles.addText}>+ Add exercise</Text>
          </Pressable>
        )}
      </Card>

      {r.food.kcal > 0 && finished ? (
        <View style={styles.projection} accessible>
          <Text style={styles.projText}>
            {'✓ Log finished. '}
            {/* No weight to look forward to on a day with far too little food: the warning below says why. */}
            {tooLittle ? null : proj != null ? (
              <>
                If every day were like this one, you would weigh about <Text style={styles.projKg}>{fmtKg(proj)} kg</Text> in 5 weeks.
              </>
            ) : (
              `${goal ? 'Log your weight' : 'Set a calorie goal'} to see where days like this one lead.`
            )}
          </Text>
          {tooLittle ? (
            <Text style={styles.lowNote}>
              ⚠️ That is under {fmt(leastKcal)} kcal: too little to keep up for long. Eat closer to your goal so the progress lasts.
            </Text>
          ) : null}
          <Pressable onPress={() => finishDiary(day, false)} accessibilityRole="button" style={styles.change}>
            <Text style={styles.link}>Not finished yet</Text>
          </Pressable>
        </View>
      ) : r.food.kcal > 0 && back === 0 && now.getHours() >= EVENING ? (
        <Button label="✓ Finish today's log" outline color={colors.accent2} onPress={() => finishDiary(day)} style={{ marginBottom: 14 }} />
      ) : null}

      <View
        onLayout={(e) => {
          places.current.plan = e.nativeEvent.layout.y;
        }}
      >
        <PlanCard
          onWeigh={() => {
            setPicked(null);
            setWeighing(true);
          }}
          onChange={() => setSetup(true)}
        />
      </View>

      <AddFoodSheet
        visible={!!adding}
        day={day}
        at={adding}
        start={addStart}
        today={today}
        oldest={oldest}
        logged={logged}
        onClose={() => {
          setAdding(null);
          setAddStart('search');
        }}
      />
      <GoalSetupSheet visible={setup} onClose={() => setSetup(false)} />
      <EntrySheet entry={editing} day={day} today={today} oldest={oldest} logged={logged} onClose={() => setEditing(null)} />
      <WhenSheet job={job} today={today} oldest={oldest} logged={logged} onClose={() => setJob(null)} />
      <DayPickerSheet visible={calendar} selected={day} today={today} oldest={oldest} logged={logged} onPick={pick} onClose={() => setCalendar(false)} />
      <CopySheet visible={!!copying} pickDay={copying === 'any'} from={yesterday} to={day} today={today} oldest={oldest} logged={logged} onClose={() => setCopying(null)} />
      <HoldMenu menu={menu} onClose={() => setMenu(null)} />
      <PromptModal
        visible={!!saving}
        title="Save as one of my meals"
        placeholder="e.g. My usual lunch"
        submitLabel="Save"
        onSubmit={(name) => {
          if (saving) saveMeal({ name, kcal: saving.totals.kcal, protein: Math.round(saving.totals.protein), carbs: Math.round(saving.totals.carbs), fat: Math.round(saving.totals.fat) });
        }}
        onClose={() => setSaving(null)}
      />
      <PromptModal
        visible={noting}
        title="Note for this day"
        placeholder="e.g. Dinner out, guessed the portions"
        submitLabel="Save"
        initial={note ? { text: note } : undefined}
        onSubmit={(text) => setDayNote(day, text)}
        onClose={() => setNoting(false)}
      />
      <PromptModal
        visible={weighing}
        title="Weigh in · today, in kg"
        placeholder={lastKg ? `Last time ${fmtKg(lastKg)}` : 'e.g. 72.4'}
        submitLabel="Save"
        keyboardType="decimal-pad"
        onSubmit={(text) => {
          const kg = parseNumber(text, 30, 300);
          // The diary is on today when this opens, so it's today's weight.
          if (kg) saveWeight(Math.round(kg * 10) / 10);
          else Alert.alert('That weight doesn’t look right', 'Type it in kilos, like 72.4.');
        }}
        onClose={() => setWeighing(false)}
      />
    </View>
  );
}

/** A food just deleted: crossed out, with Undo for a few seconds. */
function UndoRow({ name, onUndo }) {
  return (
    <View style={[styles.entry, styles.undoRow]}>
      <Text style={styles.undoName} numberOfLines={1}>
        {name}
      </Text>
      <Pressable onPress={onUndo} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Undo deleting ${name}`} style={styles.undoBtn}>
        <Text style={styles.undoText}>Undo</Text>
      </Pressable>
    </View>
  );
}

/** One food in the day's list: a picture, the name, amount · brand · time, its macros and calories. */
function EntryRow({ e, picked, onPress, onLongPress, native, ...rest }) {
  const x = entryTotals(e);
  const n = e.servings ?? 1;
  const quick = e.name === QUICK_ADD;
  const emoji = quick ? null : foodEmoji(e.name);
  const amount = e.grams ? `${Math.round(e.grams * n)} g` : e.serving ? `${n === 1 ? '' : `${n} × `}${e.serving}` : null;
  return (
    <Pressable
      {...rest}
      onPress={onPress}
      // Inside the iPhone's own menu (NativeHold) holding opens that menu instead.
      onLongPress={native ? undefined : onLongPress}
      delayLongPress={350}
      accessibilityRole={picked == null ? 'button' : 'checkbox'}
      aria-checked={picked == null ? undefined : picked}
      accessibilityLabel={`${e.name}, ${x.kcal} calories, at ${e.at}`}
      accessibilityHint={picked == null ? 'Tap to edit, hold for more' : undefined}
      style={({ pressed }) => [styles.entry, pressed && { opacity: 0.7 }]}
    >
      {picked != null ? <Ionicons name={picked ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={picked ? colors.accentText : colors.muted} /> : null}
      <View style={styles.entryPic}>
        {emoji ? <Text style={styles.entryEmoji}>{emoji}</Text> : <Ionicons name={quick ? 'flash-outline' : 'restaurant-outline'} size={20} color={colors.muted} />}
      </View>
      <View style={styles.entryBody}>
        <Text style={styles.entryName} numberOfLines={1}>
          {e.name}
        </Text>
        <Text style={styles.entryMeta} numberOfLines={1}>
          {[amount || (quick ? '1 entry' : null), e.brand || null, e.at].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.entryMacros}>
          {[
            ['P', x.protein, MACRO.p],
            ['C', x.carbs, MACRO.c],
            ['F', x.fat, MACRO.f],
          ].map(([k, v, c]) => (
            <Text key={k} style={styles.entryMacro}>
              <Text style={{ color: c }}>{k}</Text> {Math.round(v)}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.entryRight}>
        <Text style={styles.entryKcal}>{fmt(x.kcal)}</Text>
        <Text style={styles.entryUnit}>kcal</Text>
      </View>
    </Pressable>
  );
}

/** Today's calories in one line, on the Today tab. Tapping it opens the diary in Train. */
export function CaloriesMini() {
  const { state, setPref } = useStore();
  const openTab = useContext(TabContext);
  const today = dayKey(useNow());
  const goal = state.nutrition?.goal;
  const plate = plateOf(state, today, !state.nutrition?.done?.[today]);
  const open = () => {
    setPref('trainView', 'calories');
    openTab?.('train');
  };
  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityHint="Opens your food diary in Train" style={({ pressed }) => [styles.mini, pressed && { opacity: 0.8 }]}>
      <PlateIcon plate={plate} />
      <View style={{ flex: 1 }}>
        <Text style={styles.miniTitle}>{!goal ? 'Set up your calorie goal' : plate.kind === 'done' ? 'Food done for today' : plate.kind === 'start' ? `${plate.big} kcal to eat today` : `${plate.big} ${plate.small}`}</Text>
        {goal ? <Text style={styles.miniSub}>{`${fmt(plate.eaten)} eaten · protein ${plate.protein.got}/${plate.protein.want} g`}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TAP },
  headDay: { color: colors.text, fontSize: 32, fontWeight: '800', flexShrink: 1 },
  headPill: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.card, justifyContent: 'center' },
  headPillText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  headRound: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  subHead: { flexDirection: 'row', alignItems: 'center', marginTop: -4 },
  selBar: { backgroundColor: colors.card, borderRadius: 18, padding: 12, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi },
  selTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  selCount: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700' },
  selLink: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 8 },
  selLinkText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  selActions: { flexDirection: 'row', marginTop: 4 },
  selAction: { flex: 1, alignItems: 'center', gap: 4, minHeight: 56, justifyContent: 'center' },
  selActionText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  headMonth: { flex: 1, color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.5 },
  weekArrow: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  facts: { flex: 1, gap: 11 },
  eaten: { color: colors.text, fontSize: 20, ...numBold },
  eatenOf: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  macro: { gap: 5 },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 },
  macroLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  macroValue: { color: colors.text, fontSize: 15, ...numBold },
  macroOf: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  plateNote: { color: colors.muted, fontSize: 12, lineHeight: 16, minHeight: 32 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 32 },
  verdictDot: { width: 9, height: 9, borderRadius: 5 },
  verdictText: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, marginTop: 6 },
  groupTimeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  groupDot: { width: 9, height: 9, borderRadius: 3 },
  groupTime: { color: colors.muted, fontSize: 15, fontWeight: '700', ...num },
  groupLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  groupKcal: { color: colors.muted, fontSize: 14, ...num },
  groupAdd: { width: 36, minHeight: MIN_TAP, alignItems: 'flex-end', justifyContent: 'center' },
  entryPic: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  entryEmoji: { fontSize: 26 },
  entryBody: { flex: 1, gap: 3 },
  entryMacros: { flexDirection: 'row', gap: 14 },
  entryMacro: { color: colors.muted, fontSize: 13, fontWeight: '600', ...num },
  entryRight: { alignItems: 'flex-end' },
  entryUnit: { color: colors.muted, fontSize: 12 },
  addFoodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  addFoodText: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 12 },
  emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 12 },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  emptyBtn: { alignSelf: 'stretch' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, marginBottom: 16 },
  noteText: { flex: 1, color: colors.muted, fontSize: 15 },
  noteStrong: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  ideas: { gap: 6 },
  idea: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 12, minHeight: MIN_TAP },
  ideaText: { color: colors.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  ideaMeta: { color: colors.muted, fontSize: 12 },
  weightRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  mealCard: { paddingVertical: 8, paddingHorizontal: 16 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  mealTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  mealKcal: { color: colors.text, fontSize: 15, fontWeight: '700', ...num },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10 },
  undoRow: { paddingLeft: 56 },
  undoName: { flex: 1, color: colors.muted, fontSize: 16, textDecorationLine: 'line-through' },
  undoBtn: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 4 },
  undoText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  exEntry: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: 6 },
  entryName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  entryMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  entryKcal: { color: colors.text, fontSize: 18, ...numBold },
  addRow: { minHeight: MIN_TAP, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  addText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  input: { backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 12, color: colors.text, fontSize: 15, minHeight: MIN_TAP },
  projection: { backgroundColor: '#14241F', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#1F5B4A' },
  projText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  projKg: { color: colors.accent2, fontWeight: '800' },
  lowNote: { color: colors.fire, fontSize: 13, lineHeight: 18, marginTop: 8 },
  change: { minHeight: MIN_TAP, justifyContent: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, padding: 14, marginBottom: 14 },
  miniTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  miniSub: { color: colors.muted, fontSize: 13, marginTop: 3 },
}));
