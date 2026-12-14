import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { addDays, dayKey, parseDay } from './dates';
import { PHASE_INFO, phaseFor, shortDate, trendStatus, weekAverage } from './plan';
import { foodTargets } from './nutrition';
import { fmt, fmtKg, fmtRate } from './planUi';
import { coreIdsOn, hasCore, isPerfectDay } from './program';
import { colors, MIN_TAP, numBold } from './theme';
import { isRestDay } from './wellbeing';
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
  const trend = trendStatus(state, today);
  const info = PHASE_INFO[phaseFor(state.plan, today).key];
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
          {trend.status === 'ok' ? ' ✓' : trend.status === 'low' ? ' ↓ too slow' : trend.status === 'high' ? ' ↑ too fast' : ''}
        </Text>
        <Text style={[styles.muted, { textAlign: 'right' }]}>
          {info.name} target {sign(trend.range[0])} to {sign(trend.range[1])} kg/week
        </Text>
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

  const lastIdx = weights.map((w, i) => (w != null ? i : -1)).filter((i) => i >= 0);
  const recent = lastIdx.slice(-5).reverse();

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
      <Text style={[styles.muted, { marginTop: 6 }]}>
        Recent: {recent.map((i) => `${shortDate(days[i])} ${fmtKg(weights[i])}`).join(' · ')}
      </Text>
    </View>
  );
}

/** How many months back the calendar goes, or to the month you started, if that is earlier. */
const CAL_BACK = 12;
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function dayStatus(state, d, today) {
  if (d > today) return 'future';
  const start = state.program?.startDay || today;
  if (d < start) return 'before';
  if (isPerfectDay(state, d)) return 'perfect';
  if (isRestDay(state, d)) return 'rest';
  if (d === today) return 'open';
  if (!hasCore(state, d)) return 'before';
  const core = coreIdsOn(state, d);
  const done = (state.completions[d] || []).filter((id) => core.includes(id)).length;
  return done > 0 ? 'partial' : 'missed';
}

const CELL = {
  perfect: { bg: '#1D6B55', mark: '✓', label: 'perfect day' },
  rest: { bg: '#1E3350', mark: '~', label: 'minimum day' },
  partial: { bg: '#4A3A1A', mark: '–', label: 'some core habits, missed' },
  missed: { bg: '#4A1B26', mark: '✕', label: 'missed' },
  open: { bg: colors.cardAlt, mark: '•', label: 'today, still open' },
  before: { bg: 'transparent', mark: '', label: 'before tracking' },
  future: { bg: 'transparent', mark: '', label: 'not yet' },
};

/** A month as one number, so months can be counted and compared. */
const monthOf = (key) => {
  const d = parseDay(key);
  return d.getFullYear() * 12 + d.getMonth();
};

/** One month from its 1st, Monday first: was every core habit done? The arrows change the month. */
export function PerfectCalendar({ state }) {
  const today = dayKey(useNow());
  const [picked, setPicked] = useState(null); // a month (see monthOf); null is this one
  const last = monthOf(today);
  const oldest = Math.min(last - CAL_BACK, monthOf(state.program?.startDay || today));
  const month = picked == null ? last : Math.min(last, Math.max(oldest, picked));
  const go = (n) => setPicked(month + n >= last ? null : month + n);
  const first = new Date(Math.floor(month / 12), month % 12, 1);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  // Empty cells before the 1st and after the last day keep every day under its weekday.
  const lead = (first.getDay() + 6) % 7;
  const weeks = Array.from({ length: Math.ceil((lead + count) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, k) => {
      const n = w * 7 + k - lead;
      return n >= 0 && n < count ? dayKey(addDays(first, n)) : null;
    })
  );
  const counts = { perfect: 0, missed: 0, rest: 0 };
  weeks.flat().forEach((d) => {
    if (!d) return;
    const s = dayStatus(state, d, today);
    if (s === 'perfect') counts.perfect += 1;
    if (s === 'rest') counts.rest += 1;
    if (s === 'missed' || s === 'partial') counts.missed += 1;
  });
  const arrow = (n, icon, label, off) => (
    <Pressable
      onPress={() => go(n)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      style={({ pressed }) => [styles.calArrow, off && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
  return (
    <View>
      <View style={styles.calTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.calMonth} accessibilityLiveRegion="polite">
            {first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </Text>
          <Text style={styles.muted}>
            {counts.perfect} perfect · {counts.missed} missed{counts.rest ? ` · ${counts.rest} minimum` : ''}
          </Text>
        </View>
        {arrow(-1, 'chevron-back', 'Previous month', month <= oldest)}
        {arrow(1, 'chevron-forward', 'Next month', month >= last)}
      </View>
      <View style={styles.calRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={`${w}${i}`} style={styles.calHead}>
            {w}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.calRow}>
          {week.map((d, k) => {
            if (!d) return <View key={k} style={styles.cell} />;
            const s = dayStatus(state, d, today);
            const c = CELL[s];
            return (
              <View
                key={d}
                style={[styles.cell, { backgroundColor: c.bg }, d === today && styles.cellToday]}
                accessible
                accessibilityLabel={`${shortDate(d)}: ${c.label}`}
              >
                <Text style={styles.cellDate}>{parseDay(d).getDate()}</Text>
                <Text style={styles.cellMark}>{c.mark}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        {['perfect', 'rest', 'partial', 'missed'].map((k) => (
          <View key={k} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: CELL[k].bg }]} />
            <Text style={styles.legendText}>
              {CELL[k].mark} {k === 'partial' ? 'partly done' : k === 'rest' ? 'minimum' : k}
            </Text>
          </View>
        ))}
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
  for (const d of logged) {
    const t = foodTargets(state, d);
    eaten += state.body.food[d].kcal;
    target += t.kcal;
  }
  for (const d of rows) {
    const p = state.body.food[d]?.protein;
    if (p != null && p >= foodTargets(state, d).protein) proteinHit += 1;
  }
  const avgEaten = eaten / logged.length;
  const avgTarget = target / logged.length;
  const diff = avgEaten - avgTarget;
  const firstDay = rows[0];
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.headRow}>
        <View>
          <Text style={styles.big}>{fmt(avgEaten)}</Text>
          <Text style={styles.muted}>avg kcal eaten</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.trend, Math.abs(diff) <= 150 && { color: colors.accent2 }]}>
            {Math.abs(diff) <= 150 ? 'On target ✓' : `${diff > 0 ? '+' : ''}${fmt(diff)} vs target`}
          </Text>
          <Text style={styles.muted}>target avg {fmt(avgTarget)}</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        {logged.length}/7 days logged · protein hit {proteinHit}/7 days · since {shortDate(firstDay)}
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
  swatch: { width: 12, height: 12, borderRadius: 3 },
  calTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  calMonth: { color: colors.text, fontSize: 15, fontWeight: '700' },
  calArrow: { width: MIN_TAP, height: MIN_TAP, borderRadius: MIN_TAP / 2, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  calRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  calHead: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 8 },
  cell: { flex: 1, aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellToday: { borderWidth: 1.5, borderColor: colors.accentText },
  cellDate: { color: colors.muted, fontSize: 10, position: 'absolute', top: 3, left: 5 },
  cellMark: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6 },
});
