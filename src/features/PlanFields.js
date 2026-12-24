import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { DEFAULT_PLAN, estimatedMaintenance } from './plan';
import { NumberField, fmt } from './planUi';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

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

const BODY = ['startWeight', 'heightCm', 'age'];

/** The plan's starting numbers, editable. Maintenance is only used until it can be measured. */
export default function PlanFields() {
  const { state, updatePlan } = useStore();
  const plan = state.plan;
  const estimate = estimatedMaintenance(plan);
  // Still the examples, or what the app worked out: maintenance follows your body until you type your own.
  const worked = plan.maintenance === estimate || [...BODY, 'maintenance'].every((k) => plan[k] === DEFAULT_PLAN[k]);
  const change = (key, v) => updatePlan({ [key]: v, ...(worked && BODY.includes(key) ? { maintenance: estimatedMaintenance({ ...plan, [key]: v }) } : {}) });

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
              onCommit={(v) => (v == null ? null : change(key, v))}
            />
          ))}
        </View>
      ))}
      <Text style={styles.small}>
        {`Estimated maintenance: ${fmt(estimate)} kcal`}
      </Text>
      {estimate !== plan.maintenance ? (
        <Pressable onPress={() => updatePlan({ maintenance: estimate })} accessibilityRole="button" style={styles.use}>
          <Text style={styles.link}>Use {fmt(estimate)} kcal as maintenance</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', gap: 8 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  use: { minHeight: MIN_TAP, justifyContent: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
}));
