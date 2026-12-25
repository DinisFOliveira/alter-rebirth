import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './components';
import { parseDay } from './dates';
import { MACRO } from './diarySheets';
import { foodWeek, weekTip } from './foodStats';
import { eatsEnough, planCheck } from './planCheck';
import { MEAL_COLOR } from './plateArt';
import { fmt } from './planUi';
import { useStore } from './store';
import { MIN_TAP, colors, num, numBold } from './theme';

const H = 168;
const TOP = 8;
const FLOOR = 122; // where the bars stand; the lights and the letters go under it
const LIGHT = 138;
const KEYS = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['snacks', 'Snacks'],
  ['dinner', 'Dinner'],
];

const weekday = (day, style) => parseDay(day).toLocaleDateString('en-GB', { weekday: style });

/** Your last seven days of food: each a bar of its meals against that day's goal, with a light when protein got there. */
export default function FoodWeekCard({ today, onOpen }) {
  const { state } = useStore();
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState(null); // the tapped day
  const week = foodWeek(state, today);
  const title = (
    <Pressable onPress={onOpen} disabled={!onOpen} accessibilityRole={onOpen ? 'button' : 'header'} accessibilityHint={onOpen ? 'Opens your food diary' : undefined} style={({ pressed }) => [styles.titleRow, pressed && { opacity: 0.6 }]}>
      <Text style={styles.title}>Your week of food</Text>
      {onOpen ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
  if (!week.logged) {
    // On the diary itself the day says enough.
    if (!onOpen) return null;
    return (
      <Card>
        {title}
        <Text style={styles.empty}>Log what you eat in Train, under Food. This starts after one day.</Text>
      </Card>
    );
  }

  const picked = week.days.find((d) => d.day === sel && d.kcal);
  // The plan card has the scale: the two never ask for opposite things.
  const tip = weekTip(state, today, week, eatsEnough(planCheck(state, today)));
  const off = week.diff == null ? null : Math.round(week.diff / 10) * 10;
  const pick = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const px = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    const day = week.days[Math.min(6, Math.max(0, Math.floor((px / width) * 7)))];
    setSel(!day?.kcal || day.day === sel ? null : day.day);
  };
  return (
    <Card>
      {title}
      <View style={styles.head}>
        <View>
          <Text style={styles.big}>{fmt(week.avg)}</Text>
          <Text style={styles.muted}>kcal a day</Text>
        </View>
        {week.hasGoal ? (
          <View style={styles.right}>
            {/* One or two days say nothing about a week yet. */}
            <Text style={styles.word}>{week.whole < 3 ? '' : Math.abs(week.diff) <= 150 ? 'On your goal' : `${fmt(Math.abs(off))} ${off > 0 ? 'over' : 'under'}`}</Text>
            <Text style={styles.muted}>
              protein on <Text style={styles.lit}>{week.proteinHit}</Text> of {week.logged} {week.logged === 1 ? 'day' : 'days'}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.picked, !picked && styles.hint]} numberOfLines={1} adjustsFontSizeToFit accessibilityLiveRegion="polite">
        {picked
          ? `${weekday(picked.day, 'short')} ${parseDay(picked.day).getDate()}: ${fmt(picked.kcal)}${picked.goal ? ` of ${fmt(picked.goal)}` : ''} kcal, ${Math.round(picked.protein)} g protein${picked.part ? ' (in part)' : ''}`
          : 'Tap a day to see it'}
      </Text>
      <Pressable
        style={{ height: H }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={pick}
        accessibilityRole="image"
        accessibilityLabel={week.days.map((d) => `${weekday(d.day, 'long')} ${d.kcal ? `${fmt(d.kcal)} kcal${d.hit ? ', protein reached' : ''}` : 'nothing logged'}`).join('. ')}
      >
        {width > 0 ? <WeekBars week={week} width={width} sel={picked?.day} /> : null}
      </Pressable>
      <View style={styles.legend}>
        {KEYS.filter(([k]) => week.days.some((d) => d.meals.some((m) => m.key === k))).map(([k, label]) => (
          <View key={k} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: MEAL_COLOR[k] }]} />
            <Text style={styles.keyText}>{label}</Text>
          </View>
        ))}
        {week.hasGoal ? (
          <>
            <View style={styles.key}>
              <View style={styles.goalKey} />
              <Text style={styles.keyText}>Goal</Text>
            </View>
            <View style={styles.key}>
              <View style={[styles.swatch, { backgroundColor: MACRO.p, borderRadius: 5 }]} />
              <Text style={styles.keyText}>Protein reached</Text>
            </View>
          </>
        ) : null}
      </View>
      {tip ? <Text style={styles.tip}>{tip}</Text> : null}
    </Card>
  );
}

/** The drawing: a bar of meals for each day, that day's goal across it, and the protein light under it. */
export function WeekBars({ week, width, sel }) {
  const most = Math.max(...week.days.map((d) => Math.max(d.kcal, d.goal))) || 1;
  const tall = (kcal) => (kcal / most) * (FLOOR - TOP);
  const col = width / 7;
  const bar = Math.min(30, col * 0.62);
  return (
    <Svg width={width} height={H} pointerEvents="none">
      <Line x1={0} x2={width} y1={FLOOR + 0.5} y2={FLOOR + 0.5} stroke={colors.border} strokeWidth={1} />
      {week.days.map((d, i) => {
        const x = (i + 0.5) * col;
        const on = d.day === sel;
        const goalY = FLOOR - tall(d.goal);
        let top = FLOOR;
        return (
          <React.Fragment key={d.day}>
            {d.meals.map((m, j) => {
              const h = Math.max(3, tall(m.kcal));
              top -= h;
              return <Rect key={m.key} x={x - bar / 2} y={top} width={bar} height={Math.max(1.5, h - (j ? 1.5 : 0))} rx={Math.min(3, h / 3)} fill={MEAL_COLOR[m.key]} opacity={(sel && !on ? 0.4 : 1) * (d.part ? 0.45 : 1)} />;
            })}
            {d.goal ? <Line x1={x - col / 2 + 3} x2={x + col / 2 - 3} y1={goalY} y2={goalY} stroke={colors.text} strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" /> : null}
            {d.hit ? <Circle cx={x} cy={LIGHT} r={8.5} fill={MACRO.p} opacity={0.2} /> : null}
            {week.hasGoal && d.kcal ? <Circle cx={x} cy={LIGHT} r={4.5} fill={d.hit ? MACRO.p : 'none'} stroke={d.hit ? MACRO.p : '#4A4A66'} strokeWidth={1.5} /> : null}
            <SvgText x={x} y={H - 5} fontSize={12} fontWeight={on ? '700' : '500'} fill={on ? colors.text : colors.muted} textAnchor="middle">
              {weekday(d.day, 'narrow')}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: MIN_TAP, marginVertical: -10 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 10 },
  right: { flex: 1, alignItems: 'flex-end' },
  big: { color: colors.text, fontSize: 30, ...numBold },
  word: { color: colors.text, fontSize: 15, fontWeight: '700', textAlign: 'right' },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2, ...num },
  lit: { color: MACRO.p, fontWeight: '800' },
  picked: { color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 12, marginBottom: 6, ...num },
  hint: { color: colors.muted, fontWeight: '400' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 10 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  goalKey: { width: 14, height: 2, borderRadius: 1, backgroundColor: colors.text, opacity: 0.75 },
  keyText: { color: colors.muted, fontSize: 12 },
  tip: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 12 },
});
