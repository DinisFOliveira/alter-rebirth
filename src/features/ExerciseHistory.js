import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardDoneBar, PageSheet } from './components';
import { muscleLabel } from './exercises';
import FixSets from './FixSets';
import { useNow } from './now';
import { isCutting } from './nutrition';
import { shortDate } from './plan';
import { SheetScroll, SheetTitle } from './sheets';
import { dayKey, useStore } from './store';
import { exerciseHistory, exerciseInfo } from './training';
import { colors, MIN_TAP, num, numBold } from './theme';

const kg = (n) => `${Math.round(n * 10) / 10}`;
const setText = (s, secs) => `${s.kg > 0 ? `${kg(s.kg)} × ` : ''}${s.reps}${secs ? ' s' : ''}`;

/** An exercise's past: best set, estimated 1RM over time, and every session with it. Tap one to correct its sets; `day` opens on that one. */
export default function ExerciseHistory({ name, day, training, onClose }) {
  return (
    <PageSheet visible={!!name} onClose={onClose}>
      {name ? <History key={`${name}${day}`} name={name} day={day} training={training} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function History({ name, day = null, training, onClose }) {
  const [fixing, setFixing] = useState(day);
  const { state } = useStore();
  const now = useNow();
  const info = exerciseInfo(name, training);
  const list = exerciseHistory(training, name);
  const weighted = list.some((h) => h.sets.some((s) => s.kg > 0));
  // Best set: heaviest estimated 1RM, or most reps for bodyweight.
  let best = null;
  for (const h of list) for (const s of h.sets) if (!best || (weighted ? (s.kg || 0) * (1 + s.reps / 30) : s.reps) > best.score) best = { ...s, day: h.day, score: weighted ? (s.kg || 0) * (1 + s.reps / 30) : s.reps };
  const top = (h) => Math.max(...h.sets.map((s) => s.kg || 0));
  const heaviest = weighted && list.length ? list.reduce((a, b) => (top(b) > top(a) ? b : a)) : null;
  // The last 12 sessions, oldest first, as bars. The ones only ticked have no weight to draw.
  const bars = (weighted ? list.filter((h) => h.sets.some((s) => s.kg > 0)) : list).slice(0, 12).reverse();
  const values = bars.map((h) => (weighted ? h.best : Math.max(...h.sets.map((s) => s.reps))));
  const max = Math.max(1, ...values);
  const min = Math.min(...values, max);
  const first = values[0];
  const last = values[values.length - 1];
  // Less than before is no warning while you cut.
  const less = isCutting(state, dayKey(now)) ? colors.muted : colors.fire;
  const change = values.length >= 2 && first > 0 ? Math.round(((last - first) / first) * 100) : null;

  const header = <SheetTitle onClose={onClose}>{name}</SheetTitle>;

  return (
    <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <Text style={styles.meta}>
        {muscleLabel(name, info.muscle)} · {info.reps[0]}–{info.reps[1]} {info.secs ? 'seconds' : 'reps'}
      </Text>
      {list.length === 0 ? (
        <Text style={styles.empty}>Nothing logged yet. Tick your first set and its history starts here.</Text>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Best set" value={setText(best, info.secs)} sub={shortDate(best.day)} wide />
            {weighted ? <Stat label="Heaviest" value={`${kg(top(heaviest))} kg`} sub={shortDate(heaviest.day)} /> : null}
            {weighted ? <Stat label="Est. 1RM" value={`${kg(best.score)} kg`} /> : <Stat label="Sessions" value={String(list.length)} />}
          </View>
          {bars.length >= 2 ? (
            <View style={styles.chartCard} accessible accessibilityLabel={`${weighted ? 'Estimated one-rep max' : 'Best reps'} over the last ${bars.length} sessions: from ${kg(first)} to ${kg(last)}${change != null ? `, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)}%` : ''}`}>
              <View style={styles.rowBetween}>
                <Text style={styles.chartTitle}>{weighted ? 'Estimated 1RM' : 'Best reps'} · last {bars.length}</Text>
                {change != null ? <Text style={[styles.change, { color: change >= 0 ? colors.accent2 : less }]}>{change >= 0 ? '+' : ''}{change}%</Text> : null}
              </View>
              <View style={styles.chart}>
                {bars.map((h, i) => {
                  // Bars start from just under the lowest value, so small gains are visible.
                  const floor = min * 0.85;
                  const height = 12 + ((values[i] - floor) / Math.max(1e-6, max - floor)) * 88;
                  return (
                    <View key={h.day} style={styles.barCol}>
                      <View style={[styles.bar, { height, backgroundColor: i === bars.length - 1 ? colors.accentText : colors.borderHi }]} />
                    </View>
                  );
                })}
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.axis}>{shortDate(bars[0].day)}</Text>
                <Text style={styles.axis}>{shortDate(bars[bars.length - 1].day)}</Text>
              </View>
            </View>
          ) : null}
          <Text style={styles.section}>SESSIONS</Text>
          {/* The one you came to correct is on top, not under years of others. */}
          {[...list.filter((h) => h.day === day), ...list.filter((h) => h.day !== day)].map((h) => {
            const open = fixing === h.day;
            const sets = h.sets.map((s) => setText(s, info.secs) + (s.rir != null ? ` (RIR ${s.rir >= 4 ? '4+' : s.rir})` : '')).join('  ·  ');
            return (
              <View key={h.day} style={styles.session}>
                <Pressable onPress={() => setFixing(open ? null : h.day)} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${shortDate(h.day)}: ${sets}`} accessibilityHint="Corrects its sets" style={styles.sessionHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.day}>{shortDate(h.day)}</Text>
                    {open ? null : <Text style={styles.sets}>{sets}</Text>}
                  </View>
                  <Ionicons name={open ? 'checkmark' : 'create-outline'} size={18} color={open ? colors.accentText : colors.muted} />
                </Pressable>
                {open ? <FixSets name={name} day={h.day} /> : null}
              </View>
            );
          })}
        </>
      )}
      <KeyboardDoneBar />
    </SheetScroll>
  );
}

function Stat({ label, value, sub, wide }) {
  return (
    <View style={[styles.stat, wide && styles.wide]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 60 },
  meta: { color: colors.muted, fontSize: 14 },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 20 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12 },
  wide: { flex: 1.25 }, // "102.5 × 10"
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  statValue: { color: colors.text, fontSize: 18, marginTop: 4, ...numBold },
  statSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  chartCard: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chartTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  change: { fontSize: 14, ...numBold },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 104, gap: 4, marginTop: 10, marginBottom: 6 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '70%', maxWidth: 18, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { color: colors.muted, fontSize: 11, ...num },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginTop: 22, marginBottom: 4 },
  session: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: 4 },
  sessionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, paddingVertical: 6 },
  day: { color: colors.text, fontSize: 15, fontWeight: '700' },
  sets: { color: colors.muted, fontSize: 14, marginTop: 3, lineHeight: 20, ...num },
});
