import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IconButton } from './components';
import { addDays, dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { dayLine, dayTitle } from './dayLine';
import { followsPlan } from './nutrition';
import { useNow } from './now';
import { isNewcomer } from './newcomer';
import { cycleFor, isCustomPlan, shortDate } from './plan';
import { coreIdsOn, hasCore, isFirstDay, isPerfectDay } from './program';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, numBold, pixelBold } from './theme';
import { rulesOn } from './progression';
import WeekStory from './WeekStory';
import { weekStory } from './weekStats';
import { isRestDay, isVacation } from './wellbeing';

const VIEWS = [
  { key: 'calendar', label: 'Calendar', View: CalendarView },
  { key: 'weeks', label: 'Weeks', View: WeeksView },
  { key: 'plan', label: 'Plan', View: PlanView },
];

/** What each colour means, behind the ⓘ. */
const INFO = [
  ['perfect', 'Perfect: every core habit done. Hold a habit\'s name in Today to make it core.'],
  ['rest', 'Rough: a day you called rough. Nothing was lost.'],
  ['away', 'Time off: a holiday, or you were ill. Not counted.'],
  ['partial', 'Partly done: some core habits done. One short, of 3 or more, is no strike.'],
  ['missed', 'Missed: no core habits done.'],
  ['empty', 'Empty: still to come, or before you started. Not counted.'],
];

/**
 * Your perfect days, three ways: a month's calendar, week by week, or every day of the plan.
 * The three lie on top of each other and only one shows, so the card is always as tall as the
 * tallest and changing view never moves what is below it.
 */
export default function PerfectDays({ onYear }) {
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
                <Text style={[styles.tabText, on && { color: colors.text }]} maxFontSizeMultiplier={1.25} numberOfLines={1}>{v.key === 'plan' && !followsPlan(state) ? 'Year' : v.label}</Text>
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
          {INFO.map(([k, text]) => (
            <View key={k} style={styles.infoRow}>
              <View style={[styles.swatch, { backgroundColor: CELL[k]?.bg || EMPTY }]}>
                <Text style={styles.swatchMark} maxFontSizeMultiplier={1.2}>
                  {CELL[k]?.mark}
                </Text>
              </View>
              <Text style={styles.infoLine}>{text}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.stack}>
        {VIEWS.map((v, i) => {
          const on = v === view;
          return (
            <View
              key={v.key}
              style={[styles.layer, i > 0 && styles.layerOver, !on && { opacity: 0 }]}
              pointerEvents={on ? 'auto' : 'none'}
              aria-hidden={!on}
              accessibilityElementsHidden={!on}
              importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
            >
              <v.View state={state} onYear={onYear} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** How many months back the calendar goes, or to the month you started, if that is earlier. */
const CAL_BACK = 12;
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function dayStatus(state, d, today) {
  if (d > today) return 'future';
  const start = state.program?.startDay || today;
  if (d < start) return 'before';
  if (isPerfectDay(state, d)) return 'perfect';
  if (isVacation(state, d)) return 'away';
  if (isRestDay(state, d) || rulesOn(state, d).rough) return 'rest';
  if (d === today) return 'open';
  if (!hasCore(state, d)) return coreIdsOn(state, d).length ? 'away' : 'before'; // all of them were off
  if (isFirstDay(state, d)) return 'first';
  const core = coreIdsOn(state, d);
  const done = (state.completions[d] || []).filter((id) => core.includes(id)).length;
  return done > 0 ? 'partial' : 'missed';
}

const CELL = {
  perfect: { bg: '#1D6B55', mark: '✓', label: 'perfect day' },
  rest: { bg: '#1E3350', mark: '~', label: 'rough day' },
  away: { bg: '#34344A', mark: '☾', label: 'time off' },
  partial: { bg: '#4A3A1A', mark: '–', label: 'partly done' },
  missed: { bg: '#4A1B26', mark: '✕', label: 'missed' },
  open: { bg: colors.cardAlt, mark: '•', label: 'today, still open' },
  first: { bg: colors.cardAlt, mark: '⚑', label: 'the day you started' },
  before: { bg: 'transparent', mark: '', label: 'before tracking' },
  future: { bg: 'transparent', mark: '', label: 'not yet' },
};

/** A day of the plan that has no result yet. */
const EMPTY = '#262A3A';

/** Days that are over and count. */
const COUNTED = ['perfect', 'rest', 'partial', 'missed'];

/** A month as one number, so months can be counted and compared. */
const monthOf = (key) => {
  const d = parseDay(key);
  return d.getFullYear() * 12 + d.getMonth();
};

/** One month from its 1st, Monday first: was every core habit done? The arrows change the month, and a day says what was missing. */
function CalendarView({ state }) {
  const today = dayKey(useNow());
  const [picked, setPicked] = useState(null); // a month (see monthOf); null is this one
  const [day, setDay] = useState(null); // the day you tapped
  const last = monthOf(today);
  const oldest = Math.min(last - CAL_BACK, monthOf(state.program?.startDay || today));
  const month = picked == null ? last : Math.min(last, Math.max(oldest, picked));
  const go = (n) => {
    setPicked(month + n >= last ? null : month + n);
    setDay(null);
  };
  const first = new Date(Math.floor(month / 12), month % 12, 1);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  // Empty cells before the 1st and after the last day keep every day under its weekday.
  const lead = (first.getDay() + 6) % 7;
  // Never fewer than 5 rows, and a 6th shares their height: every month is equally tall.
  const weeks = Array.from({ length: Math.max(5, Math.ceil((lead + count) / 7)) }, (_, w) =>
    Array.from({ length: 7 }, (_, k) => {
      const n = w * 7 + k - lead;
      return n >= 0 && n < count ? dayKey(addDays(first, n)) : null;
    })
  );
  const counts = { perfect: 0, partial: 0, missed: 0, rest: 0 };
  weeks.flat().forEach((d) => {
    if (!d) return;
    const s = dayStatus(state, d, today);
    if (s === 'perfect') counts.perfect += 1;
    if (s === 'partial') counts.partial += 1;
    if (s === 'rest') counts.rest += 1;
    if (s === 'missed') counts.missed += 1;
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
    <View style={styles.fill}>
      <View style={styles.head}>
        {arrow(-1, 'chevron-back', 'Previous month', month <= oldest)}
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityLiveRegion="polite">
            {day ? dayTitle(day) : first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </Text>
          {/* A day speaks in the place of the month's count, so nothing moves. */}
          <Text style={[styles.muted, day && { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {day ? dayLine(state, day, dayStatus(state, day, today)) : !COUNTED.some((k) => counts[k]) ? ' ' : `${counts.perfect} perfect${counts.partial ? ` · ${counts.partial} partly` : ''} · ${counts.missed} missed${counts.rest ? ` · ${counts.rest} rough` : ''}`}
          </Text>
        </View>
        {arrow(1, 'chevron-forward', 'Next month', month >= last)}
      </View>
      <View style={styles.calRow}>
        {WEEKDAYS.map((w, i) => (
          <Text key={`${w}${i}`} style={styles.calHead}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.calGrid}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.calWeek}>
            {week.map((d, k) => {
              if (!d) return <View key={k} style={styles.cell} />;
              const s = dayStatus(state, d, today);
              const c = CELL[s];
              return (
                <Pressable
                  key={d}
                  onPress={() => setDay(d === day ? null : d)}
                  disabled={s === 'future'}
                  style={[styles.cell, { backgroundColor: c.bg }, d === today && styles.cellToday, d === day && styles.cellPicked]}
                  accessibilityRole="button"
                  accessibilityLabel={`${shortDate(d)}: ${c.label}`}
                  accessibilityState={{ selected: d === day }}
                >
                  <Text style={[styles.cellDate, COUNTED.includes(s) && { color: colors.text }]} maxFontSizeMultiplier={1.3}>
                    {parseDay(d).getDate()}
                  </Text>
                  <Text style={styles.cellMark} maxFontSizeMultiplier={1.2}>
                    {c.mark}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Weeks in one strip of the plan. A longer plan is cut into two, so its squares stay large. */
const STRIP = 14;

/** The whole plan at once: one square a day, seven to a column, left to right. */
function PlanView({ state, onYear }) {
  const today = dayKey(useNow());
  const cycle = cycleFor(state.plan, today);
  const total = daysBetween(cycle.start, cycle.next);
  const start = parseDay(cycle.start);
  const days = Array.from({ length: total }, (_, i) => {
    const date = addDays(start, i);
    const key = dayKey(date);
    return { date, key, status: dayStatus(state, key, today) };
  });
  const weeks = Math.ceil(total / 7);
  const strips = weeks > STRIP ? 2 : 1;
  const cols = Math.ceil(weeks / strips);
  const grid = Array.from({ length: strips }, (_, s) =>
    Array.from({ length: cols }, (_, c) => Array.from({ length: 7 }, (_, r) => days[(s * cols + c) * 7 + r] ?? null))
  );
  const perfect = days.filter((d) => d.status === 'perfect').length;
  // Today only counts once it is perfect or a rough day: until then it is neither won nor missed.
  const counted = days.filter((d) => COUNTED.includes(d.status)).length;
  const left = days.filter((d) => d.status === 'future').length;
  const name = !followsPlan(state) ? `${shortDate(cycle.start)} to ${shortDate(shiftDay(cycle.next, -1))}` : isCustomPlan(state.plan) ? cycle.key : `Year plan ${cycle.key}`;
  const toGo = `${left} ${left === 1 ? 'day' : 'days'} to go`;
  // The dates of a plan they never chose would say nothing to someone new.
  const line = isNewcomer(state, today) && !followsPlan(state) ? 'One square a day' : `${name} · ${toGo}`;
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>
            {counted ? `${perfect} of ${counted} days perfect` : 'Nothing to count yet'}
          </Text>
          <Text style={styles.muted}>{line}</Text>
        </View>
        <IconButton icon="expand" label="Year in pixels" size={20} color={colors.accentText} onPress={onYear} />
      </View>
      <View style={styles.strips} accessible accessibilityLabel={`${perfect} of ${counted} days perfect so far. ${line}`}>
        {grid.map((strip, s) => (
          <View key={s} style={styles.strip}>
            {strip.map((week, c) => (
              <View key={c} style={styles.stripWeek}>
                {week.map((d, r) => (
                  <View
                    key={r}
                    style={[
                      styles.square,
                      d && { backgroundColor: COUNTED.includes(d.status) ? CELL[d.status].bg : EMPTY },
                      d?.key === today && styles.squareToday,
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const WEEKS = 8;
const BAR_H = 110;
const BAR_GAP = 6;

/** Perfect days in each week, Monday to Sunday, as bars out of 7: the last ones, and all the way back to your first. A tap opens that week's story. */
function WeeksView({ state }) {
  const today = dayKey(useNow());
  const list = useRef(null);
  const [width, setWidth] = useState(0);
  const [story, setStory] = useState(null);
  const t = parseDay(today);
  const monday = addDays(t, -((t.getDay() + 6) % 7));
  const start = state.program?.startDay || today;
  const count = Math.max(WEEKS, Math.floor(daysBetween(start, dayKey(addDays(monday, 6))) / 7) + 1);
  const weeks = Array.from({ length: count }, (_, i) => {
    const from = addDays(monday, 7 * (i - count + 1));
    const n = Array.from({ length: 7 }, (_, k) => dayKey(addDays(from, k))).filter((d) => dayStatus(state, d, today) === 'perfect').length;
    return { from: dayKey(from), n, before: dayKey(addDays(from, 6)) < start }; // before you began there was nothing to win
  });
  const best = Math.max(...weeks.map((w) => w.n));
  // With older ones, a slice of the next shows at the edge: there is more that way.
  const shown = count > WEEKS ? WEEKS - 0.6 : WEEKS;
  const wide = Math.max(0, (width - BAR_GAP * Math.ceil(shown - 1)) / shown);
  const open = (w) => setStory(weekStory(state, w === weeks[count - 1] ? today : shiftDay(w.from, 6)));
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>This week: {weeks[count - 1].n} perfect so far</Text>
          <Text style={styles.muted}>{best ? `Your best: ${best} of 7 · Tap a week to look back` : ' '}</Text>
        </View>
      </View>
      <ScrollView
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        // It starts on this week, and the older ones are to the left.
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        style={styles.shelf}
        contentContainerStyle={styles.bars}
      >
        {weeks.map((w, i) => {
          const now = i === count - 1;
          return (
            <Pressable
              key={w.from}
              onPress={() => open(w)}
              disabled={w.before}
              accessibilityRole="button"
              accessibilityLabel={`${now ? 'This week' : `Week of ${shortDate(w.from)}`}: ${w.before ? 'before you started' : `${w.n} of 7 perfect days`}`}
              accessibilityHint="Opens its story"
              style={({ pressed }) => [styles.barCol, { width: wide }, w.before ? { opacity: 0.4 } : pressed && { opacity: 0.6 }]}
            >
              <Text style={[styles.barValue, !w.n && { color: colors.muted }]} maxFontSizeMultiplier={1.3}>
                {w.before ? ' ' : w.n}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: `${(w.n / 7) * 100}%` }]} />
              </View>
              <Text style={[styles.barLabel, now && { color: colors.text, fontWeight: '700' }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
                {now ? 'Now' : shortDate(w.from)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <WeekStory story={story} onClose={() => setStory(null)} />
    </View>
  );
}

const styles = accentStyles(() => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  info: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  infoText: { color: colors.muted, fontSize: 15, marginTop: -1, ...pixelBold },
  infoBox: { backgroundColor: colors.cardAlt, borderRadius: 12, padding: 12, gap: 6, marginTop: 8, marginBottom: 4 },
  infoRow: { flexDirection: 'row', gap: 10 },
  infoLine: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 },
  swatch: { width: 20, height: 20, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  swatchMark: { color: colors.text, fontSize: 11, fontWeight: '800' },
  tabs: { flex: 1, flexDirection: 'row', backgroundColor: colors.cardAlt, borderRadius: 12, padding: 3 },
  tab: { flex: 1, minHeight: MIN_TAP - 6, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  // The same title row in the three views, as tall as the calendar's arrows.
  head: { minHeight: MIN_TAP, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  headText: { flex: 1, alignItems: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2, textAlign: 'center' },
  // Three layers in a row, the last two pulled back over the first: the row is as tall as the tallest.
  stack: { flexDirection: 'row' },
  layer: { width: '100%', flexShrink: 0 },
  layerOver: { marginLeft: '-100%' },
  fill: { flex: 1 },
  strips: { flex: 1, justifyContent: 'center', gap: 12, marginTop: 10 },
  strip: { flexDirection: 'row', justifyContent: 'center', gap: 3 },
  // The limit keeps the squares of a short plan from growing huge.
  stripWeek: { flex: 1, maxWidth: 22, gap: 3 },
  square: { width: '100%', aspectRatio: 1, borderRadius: 3 },
  squareToday: { borderWidth: 1.5, borderColor: colors.accentText },
  shelf: { flex: 1, marginTop: 10 },
  bars: { gap: BAR_GAP },
  barCol: { alignItems: 'center', gap: 6 },
  barValue: { color: colors.text, fontSize: 14, ...numBold },
  barTrack: { width: '100%', maxWidth: 28, flex: 1, minHeight: BAR_H, borderRadius: 8, backgroundColor: colors.cardAlt, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { backgroundColor: colors.accent2, borderRadius: 8 },
  barLabel: { color: colors.muted, fontSize: 10 },
  calArrow: { width: MIN_TAP, height: MIN_TAP, borderRadius: MIN_TAP / 2, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  calRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  // The days share the height that is left, so they are a little wider than tall.
  calGrid: { flex: 1, minHeight: 166, gap: 4, marginTop: 4 },
  calWeek: { flex: 1, flexDirection: 'row', gap: 4 },
  calHead: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  cell: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellToday: { borderWidth: 1.5, borderColor: colors.accentText },
  cellPicked: { borderWidth: 2, borderColor: colors.text },
  cellDate: { color: colors.muted, fontSize: 10, position: 'absolute', top: 3, left: 5 },
  cellMark: { color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 6 },
}));
