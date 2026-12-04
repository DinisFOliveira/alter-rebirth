import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, ProgressBar } from './components';
import { addDays, daysBetween } from './dates';
import FoodQuick from './FoodQuick';
import { bulkShortfall } from './food';
import PlanSheet from './PlanSheet';
import {
  PHASE_INFO,
  cutRecommendation,
  dayTargets,
  nextInbody,
  nextPhaseChange,
  projectWeight,
  rateTone,
  shortDate,
  trendStatus,
  weekAverage,
} from './plan';
import { tipFor } from './tips';
import { NumberField, fmt, fmtKg, fmtRate } from './planUi';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** Today's calories and macros from the year plan, with quick logging. */
export default function PlanCard() {
  const { state, logWeight, logFood } = useStore();
  const [open, setOpen] = useState(false);
  // Days back from today (0 = today): forgot to log yesterday? Fix it here, up to a week back.
  const [back, setBack] = useState(0);
  const now = useNow();
  const today = dayKey(now);
  const day = back ? dayKey(addDays(now, -back)) : today;
  const dayLabel = back === 0 ? 'Today' : back === 1 ? 'Yesterday' : shortDate(day);
  const t = dayTargets(state, day);
  const food = state.body.food[day] || {};
  const weight = state.body.weights[day];
  const inbody = nextInbody(state, today);
  const mondayChange = t.changes.find((c) => c.day === today);
  const rec = t.phase.key === 'build' ? cutRecommendation(state, today) : null;
  const phaseDay = Math.max(1, daysBetween(t.phase.since, today) + 1);
  // From 18:00 in the bulk: far behind on calories? Say so while there's still time to eat.
  const short = !back && now.getHours() >= 18 ? bulkShortfall(state, today) : null;
  // The weight trend, coloured by how close it is to the phase's range, and where it leads.
  const trend = trendStatus(state, today);
  const tone = rateTone(trend);
  const avg = weekAverage(state.body, today);
  const change = nextPhaseChange(state, today);
  const projected = projectWeight(state, today, change.day);
  const changeIn = daysBetween(today, change.day);
  const tip = tipFor(today, t.phase.key);

  return (
    <Card style={{ borderColor: t.info.color }}>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: t.info.color }]}>
          {t.info.name.toUpperCase()} PHASE · DAY {phaseDay}
        </Text>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open your year plan"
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

      {changeIn > 0 && changeIn <= 7 ? (
        <Text style={[styles.note, { color: PHASE_INFO[change.key].color, marginTop: 8 }]}>
          {`${CHANGE_ICON[change.key]} ${PHASE_INFO[change.key].name} ${change.sure ? 'starts' : 'is planned to start'} in ${changeIn} day${changeIn === 1 ? '' : 's'} (${shortDate(change.day)}). ${CHANGE_TEXT[change.key]}`}
        </Text>
      ) : null}

      <View style={styles.dayRow}>
        <Pressable
          onPress={() => setBack((b) => Math.min(6, b + 1))}
          disabled={back >= 6}
          accessibilityRole="button"
          accessibilityLabel="Log an earlier day"
          style={[styles.dayArrow, back >= 6 && { opacity: 0.3 }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.accentText} />
        </Pressable>
        <Text style={styles.dayText} accessibilityLiveRegion="polite">
          Logging: {dayLabel}
        </Text>
        <Pressable
          onPress={() => setBack((b) => Math.max(0, b - 1))}
          disabled={back === 0}
          accessibilityRole="button"
          accessibilityLabel="Log a later day"
          style={[styles.dayArrow, back === 0 && { opacity: 0.3 }]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.accentText} />
        </Pressable>
      </View>
      {back ? (
        <Text style={[styles.noteMuted, { marginTop: 2, marginBottom: 6 }]}>
          {`Target that day: ${fmt(t.kcal)} kcal, ${t.protein} g protein. Past days fix your numbers but don't tick habits.`}
        </Text>
      ) : null}

      <View style={styles.fields}>
        <NumberField
          label="Weight"
          unit="kg"
          value={weight}
          decimals={1}
          min={30}
          max={250}
          onCommit={(kg) => logWeight(day, kg)}
        />
        <NumberField
          label="Eaten"
          unit="kcal"
          value={food.kcal}
          min={0}
          max={10000}
          onCommit={(kcal) => logFood(day, { kcal, protein: food.protein })}
        />
        <NumberField
          label="Protein"
          unit="g"
          value={food.protein}
          min={0}
          max={600}
          onCommit={(protein) => logFood(day, { kcal: food.kcal, protein })}
        />
      </View>

      {food.kcal != null || food.protein != null ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          {food.kcal != null ? (
            <View accessible accessibilityLabel={`${food.kcal} of ${t.kcal} calories eaten`}>
              <Text style={styles.barLabel}>
                Calories {fmt(food.kcal)} / {fmt(t.kcal)}
                {food.kcal < t.kcal ? `  ·  ${fmt(t.kcal - food.kcal)} left` : ''}
              </Text>
              <ProgressBar value={food.kcal / t.kcal} color={food.kcal > t.kcal + 150 ? colors.fire : t.info.color} height={6} />
            </View>
          ) : null}
          {food.protein != null ? (
            <View accessible accessibilityLabel={`${food.protein} of ${t.protein} grams of protein`}>
              <Text style={styles.barLabel}>
                Protein {food.protein} / {t.protein} g{food.protein >= t.protein ? '  ✓' : ''}
              </Text>
              <ProgressBar value={food.protein / t.protein} color={colors.accent2} height={6} />
            </View>
          ) : null}
        </View>
      ) : null}

      <FoodQuick day={day} isToday={!back} targets={t} />

      {short != null ? (
        <Text style={[styles.note, { color: colors.fire }]}>
          {`🍽️ About ${fmt(Math.round(short / 50) * 50)} kcal still to eat today. In the bulk, missed food is missed muscle: a shake with whole milk, oats and whey is ~800 kcal.`}
        </Text>
      ) : null}

      {back ? null : mondayChange ? (
        <Text style={styles.note}>
          📅 Monday check-in: {mondayChange.step > 0 ? '+' : ''}
          {mondayChange.step} kcal (trend {fmtRate(mondayChange.rate)})
        </Text>
      ) : null}
      {!back && inbody.due <= today ? <Text style={styles.note}>📏 InBody due{inbody.last ? '' : ': add your first result in the plan'}</Text> : null}
      {back ? null : rec && today >= rec.best ? (
        <Text style={[styles.note, { color: PHASE_INFO.cut.color }]}>✂️ The plan says start the cut now. Open the plan to start it.</Text>
      ) : rec ? (
        <Text style={styles.noteMuted}>Cut planned for {rec.enough ? `${shortDate(rec.from)}–${shortDate(rec.to)}` : shortDate(rec.best)}</Text>
      ) : null}

      {!back ? <Text style={styles.tip}>💡 {tip}</Text> : null}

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

const styles = StyleSheet.create({
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  rateDot: { width: 10, height: 10, borderRadius: 5 },
  rateText: { color: colors.text, fontSize: 13, fontWeight: '600', flex: 1 },
  tip: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 12, fontStyle: 'italic' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  planButton: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, paddingLeft: 12, gap: 2 },
  planButtonText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  kcal: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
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
