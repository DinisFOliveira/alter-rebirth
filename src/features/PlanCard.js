import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, ProgressBar } from './components';
import { daysBetween } from './dates';
import PlanSheet from './PlanSheet';
import { PHASE_INFO, cutRecommendation, dayTargets, nextInbody, shortDate } from './plan';
import { NumberField, fmt, fmtRate } from './planUi';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** Today's calories and macros from the year plan, with quick logging. */
export default function PlanCard() {
  const { state, logWeight, logFood } = useStore();
  const [open, setOpen] = useState(false);
  const today = dayKey();
  const t = dayTargets(state, today);
  const food = state.body.food[today] || {};
  const weight = state.body.weights[today];
  const inbody = nextInbody(state, today);
  const mondayChange = t.changes.find((c) => c.day === today);
  const rec = t.phase.key === 'build' ? cutRecommendation(state, today) : null;
  const phaseDay = Math.max(1, daysBetween(t.phase.since, today) + 1);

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

      <View style={styles.fields}>
        <NumberField
          label="Weight"
          unit="kg"
          value={weight}
          decimals={1}
          min={30}
          max={250}
          onCommit={(kg) => logWeight(today, kg)}
        />
        <NumberField
          label="Eaten"
          unit="kcal"
          value={food.kcal}
          min={0}
          max={10000}
          onCommit={(kcal) => logFood(today, { kcal, protein: food.protein })}
        />
        <NumberField
          label="Protein"
          unit="g"
          value={food.protein}
          min={0}
          max={600}
          onCommit={(protein) => logFood(today, { kcal: food.kcal, protein })}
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

      <PlanSheet visible={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

const styles = StyleSheet.create({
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
  fields: { flexDirection: 'row', gap: 8, marginTop: 14 },
  barLabel: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 4 },
  note: { color: colors.text, fontSize: 13, marginTop: 12, lineHeight: 19 },
  noteMuted: { color: colors.muted, fontSize: 12, marginTop: 12 },
});
