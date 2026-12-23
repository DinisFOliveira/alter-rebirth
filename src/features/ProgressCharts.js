import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { addDays, dayKey, parseDay } from './dates';
import { PHASE_INFO, paceWord, phaseFor, shortDate, trendStatus, weekAverage, wholeDays } from './plan';
import { foodTargets, goalStatus } from './nutrition';
import { fmt, fmtKg, fmtRate } from './planUi';
import { colors, numBold } from './theme';
import { useNow } from './now';

const DAYS = 42;
const sign = (n) => `${n > 0 ? "+" : ""}${n.toFixed(2)}`;
const H = 150;
const PAD = { l: 34, r: 8, t: 10, b: 20 };

/** Weigh-ins (dots) and the 7-day average (line) over the last six weeks. */
export function WeightChart({ state }) {
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState(null); // the tapped day's index
  const now = useNow();
  const today = dayKey(now);
  const from = dayKey(addDays(now, -(DAYS - 1)));
  const days = Array.from({ length: DAYS }, (_, i) => dayKey(addDays(parseDay(from), i)));
  const weights = days.map((d) => state.body.weights[d] ?? null);
  const avg = days.map((d) => {
    const a = weekAverage(state.body, d);
    return a && a.count >= 3 ? a.kg : null;
  });
  const logged = weights.filter((w) => w != null);
  // With a calorie goal of your own, its pace is the target (none once you're there); the year plan's phase otherwise.
  const goal = goalStatus(state, today);
  const trend = trendStatus(state, today, goal ? [goal.weekly - 0.1, goal.weekly + 0.1] : null);
  const pace = paceWord(trend);
  const info = PHASE_INFO[phaseFor(state.plan, today).key];
  const target = goal ? 'Goal' : `${info.name} target`;
  const nowAvg = weekAverage(state.body, today);

  const header = (
    <View style={styles.headRow}>
      <View>
        <Text style={styles.big}>{nowAvg ? `${fmtKg(nowAvg.kg)} kg` : '–'}</Text>
        <Text style={styles.muted}>7-day average</Text>
      </View>
      <View style={{ alignItems: 'flex-end', flex: 1 }}>
        <Text style={styles.trend}>
          {trend.rate == null ? 'Trend: need more weigh-ins' : fmtRate(trend.rate)}
          {state.nutrition?.goal && pace ? `${pace === '✓' ? '' : ' ·'} ${pace}` : ''}
        </Text>
        {state.nutrition?.goal ? (
          <Text style={[styles.muted, { textAlign: 'right' }]}>
            {target} {sign(trend.range[0])} to {sign(trend.range[1])} kg/week
          </Text>
        ) : null}
      </View>
    </View>
  );

  if (logged.length < 2) {
    return (
      <View>
        {header}
        <Text style={[styles.muted, { marginTop: 12 }]}>
          The chart starts after 2 weigh-ins.
        </Text>
      </View>
    );
  }

  const vals = [...logged, ...avg.filter((v) => v != null)];
  const lo = Math.floor(Math.min(...vals) - 0.3);
  const hi = Math.ceil(Math.max(...vals) + 0.3);
  const plotW = Math.max(0, width - PAD.l - PAD.r);
  const plotH = H - PAD.t - PAD.b;
  const x = (i) => PAD.l + (i / (DAYS - 1)) * plotW;
  const y = (kg) => PAD.t + (1 - (kg - lo) / (hi - lo || 1)) * plotH;
  const ticks = [lo, (lo + hi) / 2, hi];

  // The average line breaks where there is no average, so gaps aren't drawn as data.
  const segments = [];
  let seg = [];
  avg.forEach((v, i) => {
    if (v == null) {
      if (seg.length > 1) segments.push(seg);
      seg = [];
    } else seg.push(`${x(i)},${y(v)}`);
  });
  if (seg.length > 1) segments.push(seg);

  // Tap anywhere on the chart: the nearest day with a weigh-in or an average is picked.
  const pick = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const lx = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    if (!plotW || !Number.isFinite(lx)) return;
    const at = Math.round(((lx - PAD.l) / plotW) * (DAYS - 1));
    let best = null;
    weights.forEach((w, i) => {
      if (w == null && avg[i] == null) return;
      if (best == null || Math.abs(i - at) < Math.abs(best - at)) best = i;
    });
    setSel(best === sel ? null : best);
  };
  const picked = sel != null && (weights[sel] != null || avg[sel] != null) ? sel : null;

  return (
    <View>
      {header}
      <Text style={[styles.picked, picked == null && { color: colors.muted, fontWeight: '400' }]}>
        {picked == null
          ? 'Tap the chart to see a day'
          : `${picked === DAYS - 1 ? 'Today' : shortDate(days[picked])}: ${weights[picked] != null ? `${fmtKg(weights[picked])} kg` : 'no weigh-in'}${avg[picked] != null ? ` · average ${fmtKg(avg[picked])}` : ''}`}
      </Text>
      <Pressable
        style={{ height: H, marginTop: 6 }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={pick}
        accessibilityLabel={`Weight chart, last 6 weeks: ${logged.length} weigh-ins between ${fmtKg(Math.min(...logged))} and ${fmtKg(Math.max(...logged))} kilograms`}
      >
        {width > 0 ? (
          <Svg width={width} height={H} pointerEvents="none">
            {ticks.map((t) => (
              <React.Fragment key={t}>
                <Line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
                <SvgText x={PAD.l - 6} y={y(t) + 4} fontSize={10} fill={colors.muted} textAnchor="end">
                  {t.toFixed(t % 1 ? 1 : 0)}
                </SvgText>
              </React.Fragment>
            ))}
            {[0, Math.floor((DAYS - 1) / 2), DAYS - 1].map((i) => (
              <SvgText key={i} x={x(i)} y={H - 4} fontSize={10} fill={colors.muted} textAnchor={i === 0 ? 'start' : i === DAYS - 1 ? 'end' : 'middle'}>
                {i === DAYS - 1 ? 'Today' : shortDate(days[i])}
              </SvgText>
            ))}
            {picked != null ? (
              <Line x1={x(picked)} x2={x(picked)} y1={PAD.t} y2={H - PAD.b} stroke={colors.muted} strokeWidth={1} strokeDasharray="3,3" />
            ) : null}
            {weights.map((w, i) =>
              w == null ? null : <Circle key={days[i]} cx={x(i)} cy={y(w)} r={3.5} fill={colors.muted} stroke={colors.card} strokeWidth={2} />
            )}
            {segments.map((pts) => (
              <Polyline key={pts[0]} points={pts.join(' ')} fill="none" stroke={info.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {picked != null && weights[picked] != null ? (
              <Circle cx={x(picked)} cy={y(weights[picked])} r={6} fill={colors.text} stroke={colors.card} strokeWidth={2} />
            ) : null}
            {picked != null && avg[picked] != null ? (
              <Circle cx={x(picked)} cy={y(avg[picked])} r={5} fill={info.color} stroke={colors.card} strokeWidth={2} />
            ) : null}
          </Svg>
        ) : null}
      </Pressable>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.muted }]} />
          <Text style={styles.legendText}>Weigh-in</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.lineKey, { backgroundColor: info.color }]} />
          <Text style={styles.legendText}>7-day average</Text>
        </View>
      </View>
    </View>
  );
}

/** Food over the last 7 finished days, against each day's target. */
export function FoodWeek({ state }) {
  const now = useNow();
  const rows = Array.from({ length: 7 }, (_, i) => dayKey(addDays(now, i - 7)));
  const logged = rows.filter((d) => state.body.food[d]?.kcal > 0);
  if (!logged.length) {
    return <Text style={styles.muted}>Log what you eat in Train → Calories. This fills in after one day.</Text>;
  }
  let eaten = 0;
  let target = 0;
  let proteinHit = 0;
  // A day you stopped logging after breakfast would drag the average down.
  const whole = wholeDays(state.body, rows);
  const cut = logged.length - whole.length;
  for (const d of whole) {
    const t = foodTargets(state, d);
    eaten += state.body.food[d].kcal;
    target += t.kcal;
  }
  for (const d of rows) {
    const p = state.body.food[d]?.protein;
    if (p != null && p >= foodTargets(state, d).protein) proteinHit += 1;
  }
  const hasGoal = !!state.nutrition?.goal; // before there's one, what you eat has nothing to be compared with
  const avgEaten = eaten / whole.length;
  const avgTarget = target / whole.length;
  const diff = avgEaten - avgTarget;
  const firstDay = rows[0];
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.headRow}>
        <View>
          <Text style={styles.big}>{fmt(avgEaten)}</Text>
          <Text style={styles.muted}>avg kcal eaten</Text>
        </View>
        {hasGoal ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.trend, Math.abs(diff) <= 150 && { color: colors.accent2 }]}>
              {Math.abs(diff) <= 150 ? 'On target ✓' : `${diff > 0 ? '+' : ''}${fmt(diff)} vs target`}
            </Text>
            <Text style={styles.muted}>target avg {fmt(avgTarget)}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.muted}>
        {logged.length}/7 days logged{cut ? ` (${cut} only in part, left out)` : ''}{hasGoal ? ` · protein hit ${proteinHit}/7 days` : ''} · since {shortDate(firstDay)}
        {logged.length < 5 ? '. Log every day: the plan measures your real maintenance from it.' : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  big: { color: colors.text, fontSize: 26, fontWeight: '800', ...numBold },
  trend: { color: colors.text, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  picked: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: colors.muted, fontSize: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  lineKey: { width: 16, height: 2, borderRadius: 1 },
});
