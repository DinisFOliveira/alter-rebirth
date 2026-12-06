import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './components';
import { daysBetween } from './dates';
import { bulkShortfall } from './food';
import PlanSheet from './PlanSheet';
import {
  PHASE_INFO,
  cutRecommendation,
  dayTargets,
  isCustomPlan,
  nextInbody,
  nextPhaseChange,
  projectWeight,
  rateTone,
  shortDate,
  trendStatus,
  weekAverage,
} from './plan';
import { tipFor } from './tips';
import { fmt, fmtKg, fmtRate } from './planUi';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixel, pixelBold } from './theme';

/** The plan (the year plan or your own): today's phase, calories and macros, the weight trend and what's coming. */
export default function PlanCard() {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const now = useNow();
  const today = dayKey(now);
  const t = dayTargets(state, today);
  const inbody = nextInbody(state, today);
  const mondayChange = t.changes.find((c) => c.day === today);
  const custom = isCustomPlan(state.plan);
  const rec = !custom && t.phase.key === 'build' ? cutRecommendation(state, today) : null;
  const phaseDay = Math.max(1, daysBetween(t.phase.since, today) + 1);
  // From 18:00 in the bulk: far behind on calories? Say so while there's still time to eat.
  const short = now.getHours() >= 18 ? bulkShortfall(state, today) : null;
  // The weight trend, coloured by how close it is to the phase's range, and where it leads.
  const trend = trendStatus(state, today);
  const tone = rateTone(trend);
  const avg = weekAverage(state.body, today);
  const change = nextPhaseChange(state, today);
  const projected = change ? projectWeight(state, today, change.day) : null;
  const changeIn = change ? daysBetween(today, change.day) : 0;
  const kicker = !custom
    ? `YEAR PLAN · ${t.info.name.toUpperCase()} · DAY ${phaseDay}`
    : t.phase.pending
      ? `YOUR PLAN · STARTS ${shortDate(t.phase.cycle.start).toUpperCase()}`
      : t.phase.after
        ? 'YOUR PLAN · COMPLETE · MAINTAIN'
        : `YOUR PLAN · ${t.info.name.toUpperCase()} · DAY ${phaseDay}`;
  const tip = tipFor(today, t.phase.key);

  return (
    <Card style={{ borderColor: t.info.color }}>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: t.info.color, flexShrink: 1 }]}>{kicker}</Text>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={custom ? 'Open your plan' : 'Open your year plan'}
          style={styles.planButton}
          hitSlop={6}
        >
          <Text style={styles.planButtonText}>Plan</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.accentText} />
        </Pressable>
      </View>

      <Text style={styles.kcal} accessibilityLabel={`Target ${t.kcal} calories`}>
        {fmt(t.kcal)} <Text style={styles.kcalUnit}>kcal</Text>
      </Text>
      <View style={styles.macros}>
        {[
          ['Protein', t.protein, colors.accent2],
          ['Fat', t.fat, '#FFC845'],
          ['Carbs', t.carbs, '#5CA8FF'],
        ].map(([label, g, color]) => (
          <View key={label} style={styles.macro} accessible accessibilityLabel={`${label} ${g} grams`}>
            <Text style={[styles.macroValue, { color }]}>{g} g</Text>
            <Text style={styles.macroLabel}>{label}</Text>
          </View>
        ))}
      </View>

      {avg ? (
        <View style={styles.rateRow} accessible accessibilityLabel={`Weight trend: ${TONE[tone].a11y}`}>
          <View style={[styles.rateDot, { backgroundColor: TONE[tone].color }]} />
          <Text style={styles.rateText}>
            {fmtKg(avg.kg)} kg avg
            {trend.rate != null ? ` · ${fmtRate(trend.rate)} ${TONE[tone].word}` : ' · trend after 6 weigh-ins'}
            {projected != null ? ` · ≈${fmtKg(projected)} kg by ${shortDate(change.day)}` : ''}
          </Text>
        </View>
      ) : null}

      {change && changeIn > 0 && changeIn <= 7 ? (
        <Text style={[styles.note, { color: PHASE_INFO[change.key].color, marginTop: 8 }]}>{changeNote(change, changeIn, custom)}</Text>
      ) : null}

      {short != null ? (
        <Text style={[styles.note, { color: colors.fire }]}>
          {`🍽️ About ${fmt(Math.round(short / 50) * 50)} kcal still to eat today. In the bulk, missed food is missed muscle: a shake with whole milk, oats and whey is ~800 kcal.`}
        </Text>
      ) : null}

      {mondayChange ? (
        <Text style={styles.note}>
          📅 Monday check-in: {mondayChange.step > 0 ? '+' : ''}
          {mondayChange.step} kcal (trend {fmtRate(mondayChange.rate)})
        </Text>
      ) : null}
      {inbody.due <= today ? <Text style={styles.note}>📏 InBody due{inbody.last ? '' : ': add your first result in the plan'}</Text> : null}
      {rec && today >= rec.best ? (
        <Text style={[styles.note, { color: PHASE_INFO.cut.color }]}>✂️ The plan says start the cut now. Open the plan to start it.</Text>
      ) : rec ? (
        <Text style={styles.noteMuted}>Cut planned for {rec.enough ? `${shortDate(rec.from)}–${shortDate(rec.to)}` : shortDate(rec.best)}</Text>
      ) : null}

      <Text style={styles.tip}>💡 {tip}</Text>

      <PlanSheet visible={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

const TONE = {
  good: { color: colors.accent2, word: '✓ on track', a11y: 'on track' },
  close: { color: '#FFC845', word: '· a little off', a11y: 'a little off the target range' },
  off: { color: colors.danger, word: '· off target', a11y: 'off the target range' },
  unknown: { color: colors.muted, word: '', a11y: 'not enough weigh-ins yet' },
};
const CHANGE_ICON = { cut: '✂️', maintain: '🌞', build: '🏗️' };
const CHANGE_TEXT = {
  cut: 'Calories drop and protein goes up. Keep lifting heavy.',
  maintain: 'Calories go to maintenance for the summer.',
  build: 'A new build: calories go back up.',
};
const PLAN_CHANGE_TEXT = {
  cut: 'Calories drop and protein goes up. Keep lifting heavy.',
  maintain: 'Calories go to maintenance.',
  build: 'Calories go up: eat for muscle.',
};

/** "✂️ Cut starts in 3 days (12 Jan). …" for the next phase change. */
function changeNote(change, days, custom) {
  const when = `in ${days} day${days === 1 ? '' : 's'} (${shortDate(change.day)})`;
  const name = PHASE_INFO[change.key].name;
  if (!custom) return `${CHANGE_ICON[change.key]} ${name} ${change.sure ? 'starts' : 'is planned to start'} ${when}. ${CHANGE_TEXT[change.key]}`;
  if (change.end) return `🏁 Your plan ends ${when}. After it, calories stay at maintenance.`;
  return `${CHANGE_ICON[change.key]} Phase ${change.index + 1} (${name}) starts ${when}. ${PLAN_CHANGE_TEXT[change.key]}`;
}

const styles = StyleSheet.create({
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  rateDot: { width: 10, height: 10, borderRadius: 5 },
  rateText: { color: colors.text, fontSize: 13, fontWeight: '600', flex: 1 },
  tip: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 12, fontStyle: 'italic' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, ...pixel },
  planButton: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, paddingLeft: 12, gap: 2 },
  planButtonText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  kcal: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: 0, ...pixelBold },
  kcalUnit: { color: colors.muted, fontSize: 16, fontWeight: '700' },
  macros: { flexDirection: 'row', gap: 8, marginTop: 10 },
  macro: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  macroValue: { fontSize: 17, fontWeight: '800' },
  macroLabel: { color: colors.muted, fontSize: 12, marginTop: 1 },
  fields: { flexDirection: 'row', gap: 8, marginTop: 8 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  dayArrow: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  barLabel: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 4 },
  note: { color: colors.text, fontSize: 13, marginTop: 12, lineHeight: 19 },
  noteMuted: { color: colors.muted, fontSize: 12, marginTop: 12 },
});
