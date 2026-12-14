import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { useNow } from './now';
import { cycleFor, isCustomPlan, shortDate } from './plan';
import { coreIdsOn, hasCore, isPerfectDay } from './program';
import { useStore } from './store';
import { colors, MIN_TAP, numBold, pixelBold } from './theme';
import { isRestDay } from './wellbeing';

const VIEWS = [
  { key: 'calendar', label: 'Calendar', View: CalendarView },
  { key: 'plan', label: 'Plan', View: PlanView },
  { key: 'weeks', label: 'Weeks', View: WeeksView },
];

const INFO = [
  'A perfect day means every core habit was done. Pick core habits from a habit\'s ⋯ menu in Today.',
  'Minimum: a rough day where you did the minimum. It is not a miss.',
  'Partly done: some core habits done, but not all. It counts as missed.',
  'Days before you started, or without core habits, are not counted.',
  'In Plan: green is perfect, dark green is a minimum day, grey is missed. The dark squares are still to come.',
];

/** Your perfect days, three ways: a month's calendar, every day of the plan, or week by week. */
export default function PerfectDays() {
  const { state, setPref } = useStore();
  const [info, setInfo] = useState(false);
  const view = VIEWS.find((v) => v.key === state.prefs?.perfectView) || VIEWS[0];
  return (
    <View>
      <View style={styles.top}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {VIEWS.map((v) => {
            const on = v === view;
            return (
              <Pressable key={v.key} onPress={() => setPref('perfectView', v.key)} accessibilityRole="tab" aria-selected={on} style={[styles.tab, on && styles.tabOn]}>
                <Text style={[styles.tabText, on && { color: colors.text }]}>{v.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => setInfo((v) => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="What is a perfect day?"
          aria-expanded={info}
          style={[styles.info, info && { borderColor: colors.accentText }]}
        >
          <Text style={[styles.infoText, info && { color: colors.accentText }]}>i</Text>
        </Pressable>
      </View>
      {info ? (
        <View style={styles.infoBox}>
          {INFO.map((line) => (
            <Text key={line} style={styles.infoLine}>
              • {line}
            </Text>
          ))}
        </View>
      ) : null}
      <view.View state={state} />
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

const NAMES = { perfect: 'perfect', rest: 'minimum', partial: 'partly done', missed: 'missed', open: 'today', future: 'to come' };

/** What each colour means. */
function Legend({ items }) {
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.key} style={styles.legendItem}>
          <View style={[styles.swatch, it.style]} />
          <Text style={styles.legendText}>{it.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** A month as one number, so months can be counted and compared. */
const monthOf = (key) => {
  const d = parseDay(key);
  return d.getFullYear() * 12 + d.getMonth();
};

/** One month from its 1st, Monday first: was every core habit done? The arrows change the month. */
function CalendarView({ state }) {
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
      <Legend items={['perfect', 'rest', 'partial', 'missed'].map((k) => ({ key: k, style: { backgroundColor: CELL[k].bg }, text: `${CELL[k].mark} ${NAMES[k]}` }))} />
    </View>
  );
}

// Every day of the plan as a small square. Days to come are only a faint shape.
const SQUARE = {
  perfect: { backgroundColor: '#3FA66B' },
  rest: { backgroundColor: '#245C40' },
  partial: { backgroundColor: '#A9B0BE' },
  missed: { backgroundColor: '#A9B0BE' },
  open: { borderWidth: 1, borderColor: '#3FA66B' },
  future: { backgroundColor: '#2B2F40' },
  before: { backgroundColor: '#2B2F40' },
};

/** The whole plan at once: one square a day, seven to a column, left to right. */
function PlanView({ state }) {
  const today = dayKey(useNow());
  const cycle = cycleFor(state.plan, today);
  const total = daysBetween(cycle.start, cycle.next);
  const start = parseDay(cycle.start);
  const days = Array.from({ length: total }, (_, i) => dayStatus(state, dayKey(addDays(start, i)), today));
  const cols = Array.from({ length: Math.ceil(total / 7) }, (_, c) => Array.from({ length: 7 }, (_, r) => days[c * 7 + r] ?? null));
  const perfect = days.filter((s) => s === 'perfect').length;
  // Today only counts once it is perfect or a minimum day: until then it is neither won nor missed.
  const counted = days.filter((s) => s in NAMES && s !== 'future' && s !== 'open').length;
  const left = days.filter((s) => s === 'future').length;
  const name = isCustomPlan(state.plan) ? cycle.key : `Year plan ${cycle.key}`;
  const gap = cols.length > 30 ? 1 : cols.length > 15 ? 2.5 : 4;
  return (
    <View
      style={styles.plan}
      accessible
      accessibilityLabel={`${name}: ${perfect} perfect days out of ${counted} so far, ${left} days to go`}
    >
      <View style={styles.planTitle}>
        <View style={styles.planMark}>
          <Text style={[styles.planText, { color: '#14161C' }]}>{perfect}</Text>
        </View>
        <Text style={styles.planText}>/ {counted} perfect days</Text>
      </View>
      <View style={[styles.planGrid, { gap }]}>
        {cols.map((col, c) => (
          <View key={c} style={[styles.planCol, { gap }]}>
            {col.map((s, r) => (
              <View key={r} style={[styles.square, { borderRadius: cols.length > 30 ? 1 : 4 }, s && SQUARE[s]]} />
            ))}
          </View>
        ))}
      </View>
      <Text style={styles.planCaption}>
        {name} · {left} {left === 1 ? 'day' : 'days'} to go
      </Text>
    </View>
  );
}

const WEEKS = 8;
const BAR_H = 120;

/** Perfect days in each of the last weeks, Monday to Sunday, as bars out of 7. */
function WeeksView({ state }) {
  const today = dayKey(useNow());
  const t = parseDay(today);
  const monday = addDays(t, -((t.getDay() + 6) % 7));
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const from = addDays(monday, 7 * (i - WEEKS + 1));
    const n = Array.from({ length: 7 }, (_, k) => dayKey(addDays(from, k))).filter((d) => dayStatus(state, d, today) === 'perfect').length;
    return { from: dayKey(from), n };
  });
  const best = Math.max(...weeks.map((w) => w.n));
  return (
    <View>
      <Text style={styles.heading}>This week: {weeks[WEEKS - 1].n} of 7 perfect</Text>
      <Text style={styles.muted}>
        Best of the last {WEEKS} weeks: {best} of 7
      </Text>
      <View style={styles.bars}>
        {weeks.map((w, i) => {
          const now = i === WEEKS - 1;
          return (
            <View key={w.from} style={styles.barCol} accessible accessibilityLabel={`${now ? 'This week' : `Week of ${shortDate(w.from)}`}: ${w.n} of 7 perfect days`}>
              <Text style={[styles.barValue, !w.n && { color: colors.muted }]} maxFontSizeMultiplier={1.3}>
                {w.n}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: `${(w.n / 7) * 100}%` }]} />
              </View>
              <Text style={[styles.barLabel, now && { color: colors.text, fontWeight: '700' }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
                {now ? 'Now' : shortDate(w.from)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  // The same ⓘ as next to the alter.
  info: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: colors.muted, fontSize: 15, marginTop: -1, ...pixelBold },
  infoBox: { backgroundColor: colors.cardAlt, borderRadius: 12, padding: 12, gap: 6, marginTop: 8, marginBottom: 4 },
  infoLine: { color: colors.text, fontSize: 13, lineHeight: 19 },
  tabs: { flex: 1, flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 12, padding: 3 },
  tab: { flex: 1, minHeight: MIN_TAP - 6, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  heading: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 8 },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: colors.muted, fontSize: 12 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  plan: { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  planTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  planMark: { backgroundColor: '#FFE27A', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3 },
  planText: { color: colors.text, fontSize: 24, ...numBold },
  planGrid: { width: '100%', flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  // A short plan has few columns: the limit keeps its squares from growing huge.
  planCol: { flex: 1, maxWidth: 26 },
  square: { width: '100%', aspectRatio: 1 },
  planCaption: { color: colors.muted, fontSize: 13, fontStyle: 'italic', marginTop: 16 },
  bars: { flexDirection: 'row', gap: 6, marginTop: 14 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barValue: { color: colors.text, fontSize: 14, ...numBold },
  barTrack: { width: '100%', maxWidth: 28, height: BAR_H, borderRadius: 8, backgroundColor: colors.cardAlt, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { backgroundColor: colors.accent2, borderRadius: 8 },
  barLabel: { color: colors.muted, fontSize: 10 },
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
