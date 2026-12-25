import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import HabitAuto from './HabitAuto';
import HabitIcon from './HabitIcon';
import { STATS } from './alter';
import { askToNotify } from './askToNotify';
import { ProgressBar } from './components';
import { dayKey, parseDay } from './dates';
import { hillAt } from './gardenArt';
import GoalRow from './GoalRow';
import { goalOf } from './habitGoals';
import { Hill, NightSky, Plant } from './HabitGarden';
import { shiftTime } from './clock';
import { nudgeTime } from './guide';
import { nameKey } from './habitPresets';
import { STAGES, habitStats, heatMap } from './habitStats';
import { timesOf } from './habitWeek';
import { useHealth } from './health';
import HowOften from './HowOften';
import { dayName } from './moneyUi';
import { useNow } from './now';
import { supported } from './reminders';
import ScreenTimeCard from './ScreenTimeCard';
import { SCREEN_HABIT } from './screenTime';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { habitParts, useStore } from './store';
import { colors, MIN_TAP, num, numBold } from './theme';
import { waterOn } from './water';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const YEAR = 365;

/** One habit's own page: how strong it is, what comes next, and when it gets done. `habit` null keeps it closed. `onEdit(habit)`: where it can be changed. */
export default function HabitPage({ habit, onClose, onEdit }) {
  return (
    <PageSheet visible={!!habit} onClose={onClose}>
      {habit ? <HabitBody habit={habit} onClose={onClose} onEdit={onEdit} /> : null}
    </PageSheet>
  );
}

export function HabitBody({ habit: opened, onClose, onEdit }) {
  const { state, setHabitGoal, setHabitTimes } = useStore();
  const { counts } = useHealth();
  // As it is now: it can change while its page is open.
  const habit = state.habits.find((h) => h.id === opened.id) ?? opened;
  const { width: screen } = useWindowDimensions();
  const today = dayKey(useNow());
  const width = Math.min(screen, 560) - 40;
  const { color } = STATS[habit.stat] || STATS.discipline;
  const s = habitStats(state, habit, today);
  const { next } = s.milestone;
  const left = next - s.total;
  const goal = goalOf(state, habit);
  const mine = state.habits.includes(habit);
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{habit.name}</SheetTitle>} contentStyle={styles.body}>
      <Hero habit={habit} stats={s} width={width} />

      {s.total ? <StrengthChart key={habit.id} series={s.series} id={habit.id} color={color} width={width} today={today} /> : null}

      <View
        style={styles.block}
        accessible
        accessibilityLabel={`Done ${s.total} ${s.total === 1 ? 'time' : 'times'}. ${left} to go for ${next}`}
      >
        <View style={styles.row}>
          <Text style={styles.count}>
            {s.total}
            <Text style={styles.countOf}>
              {' '}
              / {next} {next === 1 ? 'time' : 'times'}
            </Text>
          </Text>
          <Text style={styles.muted}>{s.total ? `${left} to go` : 'The first is the one that counts'}</Text>
        </View>
        <ProgressBar value={s.total / next} color={color} height={10} />
      </View>

      {s.total ? (
        <>
          <View style={styles.pair}>
            {s.streak ? (
              <Figure value={s.streak} unit={s.unit} label="in a row" flame={s.streak > 2} />
            ) : (
              <Figure value={s.last30} unit="day" label="in the last 30" />
            )}
            <Figure value={s.best} unit={s.unit} label={s.streak && s.streak === s.best ? 'best run, and still going' : 'best run'} />
          </View>
          <HeatMap weeks={heatMap(state, habit, today)} color={color} width={width} />
          <Rhythm stats={s} color={color} />
        </>
      ) : null}
      {goal && mine ? <GoalRow goal={goal} onChange={(value) => setHabitGoal(habit.id, value, waterOn(state, today, counts))} style={styles.block} /> : null}
      {habitParts(habit) || !mine ? null : (
        <HowOften times={timesOf(habit)} onChange={(n) => setHabitTimes(habit.id, n)} core={!!state.program.coreIds?.includes(habit.id)} style={goal ? null : styles.block} />
      )}
      <HabitAuto habit={habit} />
      {/* The morning asks for the night by itself. */}
      {goal?.kind === 'sleep' ? null : <Nudge habit={habit} />}
      {nameKey(habit.name) === nameKey(SCREEN_HABIT) ? <ScreenTimeCard style={{ marginTop: 14 }} /> : null}
      {onEdit ? (
        <Pressable onPress={() => onEdit(habit)} accessibilityRole="button" style={({ pressed }) => [styles.nudge, { marginTop: 0 }, pressed && { opacity: 0.6 }]}>
          <Text style={[styles.nudgeText, { flex: 1 }]}>Edit habit</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </SheetScroll>
  );
}

/** A reminder for this habit alone. "I forgot", said to your coach, turns it on: here is where it goes off again. */
function Nudge({ habit }) {
  const { state, setPref } = useStore();
  const { [habit.id]: at, ...others } = state.prefs?.nudges ?? {};
  const set = (time) => setPref('nudges', time ? { ...others, [habit.id]: time } : others);
  const turn = async (on) => {
    if (on && supported && !(await askToNotify().catch(() => true))) return;
    set(on ? nudgeTime(state, habit.id) : null);
  };
  return (
    <View style={styles.nudge}>
      <Text style={[styles.nudgeText, { flex: 1 }]}>Remind me</Text>
      {at ? (
        <View style={styles.nudgeTime}>
          <Pressable onPress={() => set(shiftTime(at, -15))} accessibilityRole="button" accessibilityLabel="15 minutes earlier" style={styles.nudgeStep}>
            <Ionicons name="remove" size={20} color={colors.accentText} />
          </Pressable>
          <Text style={[styles.nudgeText, num]}>{at}</Text>
          <Pressable onPress={() => set(shiftTime(at, 15))} accessibilityRole="button" accessibilityLabel="15 minutes later" style={styles.nudgeStep}>
            <Ionicons name="add" size={20} color={colors.accentText} />
          </Pressable>
        </View>
      ) : null}
      <Switch value={!!at} onValueChange={turn} trackColor={{ true: colors.accent }} accessibilityLabel="Remind me of this habit" />
    </View>
  );
}

/** The habit's plant in the night, and its strength in one big number. */
function Hero({ habit, stats, width }) {
  const height = 196;
  const hill = height - 34;
  const x = width * 0.68;
  const { stage, strength, total, lean, up, age } = stats;
  const note = !total
    ? 'Do it once and it sprouts.'
    : lean > 0.15
      ? 'Leaning a little. One tick helps it up.'
      : age < 14
        ? 'One miss barely shows.'
        : up > 0 && age > 30
          ? `Up ${up} in a month`
          : null;
  return (
    <View
      style={[styles.hero, { height }]}
      accessible
      accessibilityLabel={[total ? `Strength ${strength} of 100` : 'Not started yet', STAGES[stage].name, note].filter(Boolean).join('. ')}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={width} height={height}>
          <NightSky width={width} height={height} tag="page" />
          <Hill y={hill} r={1} near={0.6} width={width} height={height} tag="page" />
          <Plant habit={habit} stats={stats} x={x} y={hillAt(x, hill, 1, width)} scale={1.45} />
        </Svg>
      </View>
      <View style={styles.heroText}>
        <View style={styles.heroTop}>
          <HabitIcon habit={habit} size={34} />
          {total ? <Text style={styles.note}>Strength</Text> : null}
        </View>
        {total ? (
          <Text style={styles.strength} maxFontSizeMultiplier={1.2}>
            {strength}
          </Text>
        ) : null}
        <Text style={[styles.stage, !total && { marginTop: 14 }]}>{total ? STAGES[stage].name : 'A seed'}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </View>
  );
}

const H = 128;
const PAD = 8;

/** Strength since the first time (a year at most), with the lines where the plant changes. Tap it to see a day. */
function StrengthChart({ series, id, color, width, today }) {
  const [sel, setSel] = useState(null); // the tapped day
  const days = series.slice(-YEAR);
  if (days.length < 2) return <Text style={[styles.muted, styles.block]}>Its line starts tomorrow.</Text>;
  const hi = Math.max(...days.map((d) => d.value));
  // Up to the next line it can cross, so there is always something above to reach.
  const over = STAGES.slice(2).find((x) => x.from > hi);
  const top = over ? over.from + 5 : 100;
  const x = (i) => PAD + (i / (days.length - 1)) * (width - PAD * 2);
  const y = (v) => PAD + (1 - v / top) * (H - PAD);
  const path = days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const at = Math.max(0, sel ? days.findIndex((d) => d.day === sel) : days.length - 1);
  const picked = days[at];
  // Each line has its name at the right end: over it, or under it when the curve passes there, or none.
  const end = days.filter((_, i) => x(i) > width - 84).map((d) => y(d.value));
  const free = (from) => !end.some((v) => v > from - 3 && v < from + 16);
  const lines = STAGES.slice(2)
    .filter((l) => l.from < top)
    .map((l) => ({ ...l, nameY: [y(l.from) - 16, y(l.from) + 2].find(free) }));
  const pick = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const px = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    if (!Number.isFinite(px)) return;
    const i = Math.round(((px - PAD) / (width - PAD * 2)) * (days.length - 1));
    setSel(days[Math.max(0, Math.min(days.length - 1, i))].day);
  };
  return (
    <View style={styles.block}>
      <Pressable
        onPress={pick}
        accessibilityRole="image"
        accessibilityLabel={`Strength since ${dayName(days[0].day, today)}: from ${Math.round(days[0].value)} to ${Math.round(days[days.length - 1].value)}, ${Math.round(hi)} at its highest`}
        style={{ height: H }}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={H}>
            <Defs>
              <LinearGradient id={`strength${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.38} />
                <Stop offset="1" stopColor={color} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {lines.map((l) => (
              <Line key={l.name} x1={0} x2={width} y1={y(l.from)} y2={y(l.from)} stroke={colors.borderHi} strokeWidth={1} strokeDasharray="2,5" />
            ))}
            <Path d={`${path}L${x(days.length - 1)},${H}L${x(0)},${H}Z`} fill={`url(#strength${id})`} />
            <Path d={path} stroke={color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            {sel ? <Line x1={x(at)} x2={x(at)} y1={0} y2={H} stroke={colors.muted} strokeWidth={1} strokeDasharray="3,3" /> : null}
            <Circle cx={x(at)} cy={y(picked.value)} r={5.5} fill={color} stroke={colors.bg} strokeWidth={2.5} />
          </Svg>
          {lines.filter((l) => l.nameY != null).map((l) => (
            <Text key={l.name} style={[styles.line, { top: l.nameY }]} maxFontSizeMultiplier={1.1}>
              {l.name}
            </Text>
          ))}
        </View>
      </Pressable>
      <View style={[styles.row, { marginTop: 4, marginBottom: 0 }]}>
        <Text style={styles.small}>{dayName(days[0].day, today)}</Text>
        <Text style={[styles.small, sel && { color: colors.text, fontWeight: '700' }]}>
          {dayName(picked.day, today)}
          {sel ? ` · ${Math.round(picked.value)}` : ''}
        </Text>
      </View>
    </View>
  );
}

function Figure({ value, unit, label, flame }) {
  return (
    <View style={styles.number} accessible accessibilityLabel={`${value} ${unit}${value === 1 ? '' : 's'} ${label}`}>
      <Text style={styles.numberValue} numberOfLines={1} adjustsFontSizeToFit>
        {flame ? '🔥 ' : ''}
        {value}
        <Text style={styles.numberUnit}>
          {' '}
          {unit}
          {value === 1 ? '' : 's'}
        </Text>
      </Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

const GAP = 3;
const CELLS = { miss: '#1F1F30', off: '#2B3558', before: '#15151F' };

/** Half a year, a square a day and a column a week, ending today. */
function HeatMap({ weeks, color, width }) {
  const cell = (width - GAP * (weeks.length - 1)) / weeks.length;
  const step = cell + GAP;
  const at = { done: '', part: '', miss: '', off: '', before: '' };
  let open = null;
  let count = 0;
  weeks.forEach((week, w) =>
    week.forEach(({ kind }, d) => {
      if (kind === 'done') count += 1;
      if (kind === 'open') open = { x: w * step, y: d * step };
      const key = kind === 'open' ? 'miss' : kind;
      if (key in at) at[key] += square(w * step, d * step, cell);
    })
  );
  // The name of a month over its first whole week, unless the one before is too close.
  const months = weeks.flatMap((week, w) => {
    const first = parseDay(week[0].day);
    const before = w ? parseDay(weeks[w - 1][0].day) : null;
    return w < weeks.length - 1 && (!before ? first.getDate() <= 14 : first.getMonth() !== before.getMonth()) ? [{ w, name: first.toLocaleDateString('en-GB', { month: 'short' }) }] : [];
  });
  return (
    <View style={styles.block} accessible accessibilityLabel={`Done ${count} ${count === 1 ? 'time' : 'times'} in the last ${weeks.length} weeks`}>
      <View style={styles.months}>
        {months.map((m) => (
          <Text key={m.w} style={[styles.month, { left: m.w * step }]} maxFontSizeMultiplier={1.1}>
            {m.name}
          </Text>
        ))}
      </View>
      <Svg width={width} height={7 * step - GAP}>
        {Object.entries(CELLS).map(([kind, c]) => (at[kind] ? <Path key={kind} d={at[kind]} fill={c} /> : null))}
        {at.part ? <Path d={at.part} fill={color} fillOpacity={0.4} /> : null}
        {at.done ? <Path d={at.done} fill={color} /> : null}
        {open ? <Rect x={open.x + 0.75} y={open.y + 0.75} width={cell - 1.5} height={cell - 1.5} rx={2.5} fill="none" stroke={color} strokeWidth={1.5} /> : null}
      </Svg>
    </View>
  );
}

const square = (x, y, size) => {
  const r = 3;
  const f = (n) => n.toFixed(1);
  const side = size - 2 * r;
  return `M${f(x + r)} ${f(y)}h${f(side)}a3 3 0 0 1 3 3v${f(side)}a3 3 0 0 1 -3 3h${f(-side)}a3 3 0 0 1 -3 -3v${f(-side)}a3 3 0 0 1 3 -3Z`;
};

const FROM_DAYS = 21; // three of each day of the week

/** Which days it gets done, and at what time. */
function Rhythm({ stats: { weekdays, unit, times, usual, age, total }, color }) {
  const share = weekdays.map((d) => (d.of ? d.done / d.of : 0));
  const hi = Math.max(...share);
  const best = share.indexOf(hi);
  const weekly = unit === 'week' && times === 1;
  const enough = weekly ? total >= 4 : age >= FROM_DAYS;
  if (!enough && !usual) return null;
  // One day stands out, or none does.
  const even = !weekly && (hi - Math.min(...share) < 0.1 || share.some((v, i) => i !== best && hi - v < 0.03));
  // Counted by the week, like Gym: the days it falls on.
  const usually = unit === 'week' && !weekly ? DAYS.filter((_, i) => share[i] >= 0.5).map((d) => d.slice(0, 3)) : [];
  const words = usually.length && usually.length < 7 ? `Mostly ${usually.join(', ')}` : weekly ? `Mostly on ${DAYS[best]}s` : even ? 'Any day of the week' : `Best on ${DAYS[best]}s`;
  return (
    <View style={styles.block}>
      {enough ? (
        <>
          <Text style={styles.heading}>{words}</Text>
          <View style={styles.bars} accessible accessibilityLabel={DAYS.map((d, i) => `${d} ${Math.round(share[i] * 100)}%`).join(', ')}>
            {share.map((v, i) => (
              <View key={DAYS[i]} style={styles.barBox}>
                <Text style={[styles.barValue, i === best && !even && { color: colors.text }]} maxFontSizeMultiplier={1.1}>
                  {Math.round(v * 100)}%
                </Text>
                <View style={styles.barTrack}>
                  <View style={{ height: `${Math.max(4, v * 100)}%`, borderRadius: 6, backgroundColor: color, opacity: even || i === best ? 1 : 0.42 }} />
                </View>
                <Text style={styles.barDay} maxFontSizeMultiplier={1.1}>
                  {DAYS[i][0]}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {usual ? (
        <View style={[styles.usual, enough && { marginTop: 18 }]} accessible>
          <Ionicons name="time-outline" size={20} color={color} />
          <Text style={styles.usualText}>
            Usually around <Text style={styles.usualTime}>{usual}</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 48 },
  block: { marginTop: 26 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 10 },
  hero: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi },
  heroText: { padding: 18, width: '58%' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  strength: { color: colors.text, fontSize: 60, lineHeight: 66, marginTop: 6, ...numBold },
  stage: { color: colors.text, fontSize: 17, fontWeight: '700' },
  note: { color: '#C3CAEA', fontSize: 14, lineHeight: 19, marginTop: 2 },
  muted: { color: colors.muted, fontSize: 14, flexShrink: 1, ...num },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP, marginTop: 12, marginBottom: 12 },
  nudgeTime: { flexDirection: 'row', alignItems: 'center' },
  nudgeStep: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  nudgeText: { color: colors.text, fontSize: 17, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 12, ...num },
  line: { position: 'absolute', right: 4, color: colors.muted, fontSize: 11 },
  count: { color: colors.text, fontSize: 24, ...numBold },
  countOf: { color: colors.muted, fontSize: 15, fontWeight: '400' },
  pair: { flexDirection: 'row', gap: 12, marginTop: 26 },
  number: { flex: 1, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, padding: 14 },
  numberValue: { color: colors.text, fontSize: 24, marginBottom: 2, ...numBold },
  numberUnit: { color: colors.muted, fontSize: 14, fontWeight: '400' },
  months: { height: 18 },
  month: { position: 'absolute', top: 0, color: colors.muted, fontSize: 11 },
  heading: { color: colors.text, fontSize: 17, fontWeight: '700' },
  bars: { flexDirection: 'row', gap: 8, marginTop: 12 },
  barBox: { flex: 1, alignItems: 'center' },
  barValue: { color: colors.muted, fontSize: 11, marginBottom: 4, ...num },
  barTrack: { alignSelf: 'stretch', height: 64, borderRadius: 6, justifyContent: 'flex-end', backgroundColor: '#15151F' },
  barDay: { color: colors.muted, fontSize: 12, marginTop: 6 },
  usual: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  usualText: { color: colors.muted, fontSize: 16 },
  usualTime: { color: colors.text, ...numBold },
});
