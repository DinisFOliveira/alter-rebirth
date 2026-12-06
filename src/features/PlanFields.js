import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { activityOf, basalKcal, estimatedMaintenance } from './plan';
import { NumberField, fmt } from './planUi';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

// [key, label, unit, min, max, decimals]
const FIELDS = [
  [
    ['startWeight', 'Start weight', 'kg', 30, 250, 1],
    ['startFatPct', 'Start body fat', '%', 3, 60, 1],
  ],
  [
    ['heightCm', 'Height', 'cm', 120, 230, 0],
    ['age', 'Age', 'years', 14, 99, 0],
  ],
  [
    ['maintenance', 'Maintenance', 'kcal', 1200, 5000, 0],
    ['targetFatPct', 'Target fat', '%', 3, 40, 1],
  ],
];

/** The plan's starting numbers, editable. Maintenance is only used until it can be measured. */
export default function PlanFields() {
  const { state, updatePlan } = useStore();
  const plan = state.plan;
  const estimate = estimatedMaintenance(plan);

  return (
    <View style={{ gap: 10 }}>
      {FIELDS.map((row) => (
        <View key={row[0][0]} style={styles.row}>
          {row.map(([key, label, unit, min, max, decimals]) => (
            <NumberField
              key={key}
              label={label}
              unit={unit}
              value={plan[key]}
              min={min}
              max={max}
              decimals={decimals}
              // A starting number can be changed, never left empty.
              onCommit={(v) => (v == null ? null : updatePlan({ [key]: v }))}
            />
          ))}
        </View>
      ))}
      <Text style={styles.small}>
        {`From your numbers: basal ~${fmt(basalKcal(plan))} kcal × ${activityOf(plan)} = ${fmt(estimate)} kcal. Once you have logged 4 weeks of food and weigh-ins, the plan measures your real maintenance and uses that instead.`}
      </Text>
      {estimate !== plan.maintenance ? (
        <Pressable onPress={() => updatePlan({ maintenance: estimate })} accessibilityRole="button" style={styles.use}>
          <Text style={styles.link}>Use {fmt(estimate)} kcal as maintenance</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  use: { minHeight: MIN_TAP, justifyContent: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
});
