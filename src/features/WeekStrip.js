import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { addDays, dayKey, parseDay } from './dates';
import { wayOf } from './foodStats';
import { remaining } from './nutrition';
import { colors, num } from './theme';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SIZE = 40;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const OVER = '#C4834A'; // the macros' own colour for it

/** The Monday of the week a day is in. */
export const mondayOf = (key) => {
  const d = parseDay(key);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
};

/**
 * A week of days, Monday first. Each day's ring fills with what you ate against that day's goal, and turns green
 * once it's there. Well over it turns brown, but not while you gain.
 * Days after today, or older than `oldest`, can't be picked.
 */
export default function WeekStrip({ state, selected, today, oldest, onPick }) {
  const start = parseDay(mondayOf(selected));
  const days = Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i)));
  return (
    <View style={styles.row}>
      {days.map((d, i) => {
        const on = d === selected;
        const off = d > today || d < oldest;
        const r = off ? null : remaining(state, d);
        // Before you set a goal there's nothing to compare with: a full ring means something was logged.
        const goal = r && state.nutrition?.goal ? r.targets.kcal + r.exercise.kcal : 0;
        const pct = goal ? Math.min(1, r.food.kcal / goal) : r?.food.kcal ? 1 : 0;
        const over = goal ? r.food.kcal > goal * 1.05 && wayOf(state, d, r.targets) < 1 : false;
        const there = goal ? r.food.kcal >= goal - 50 : false;
        const date = parseDay(d);
        const name = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
        return (
          <Pressable
            key={d}
            onPress={() => onPick(d)}
            disabled={off}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: off }}
            accessibilityLabel={r ? `${name}, ${Math.round(r.food.kcal)}${goal ? ` of ${goal}` : ''} kcal` : name}
            style={styles.day}
          >
            <Text style={[styles.letter, on && { color: colors.text }]}>{LETTERS[i]}</Text>
            <View style={styles.circle}>
              <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={off ? colors.card : colors.border} strokeWidth={STROKE} fill="none" />
                {pct > 0 ? (
                  <Circle
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={R}
                    stroke={over ? OVER : there ? colors.accent2 : colors.accentText}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${C * pct} ${C}`}
                    transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                  />
                ) : null}
              </Svg>
              <View style={[styles.inner, on && styles.innerOn]}>
                <Text style={[styles.num, off && { color: colors.border }, d === today && styles.numToday, on && styles.numOn]}>{date.getDate()}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: 16 },
  day: { flex: 1, alignItems: 'center', gap: 6, minHeight: 64 },
  letter: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  circle: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  inner: { width: SIZE - 10, height: SIZE - 10, borderRadius: (SIZE - 10) / 2, alignItems: 'center', justifyContent: 'center' },
  innerOn: { backgroundColor: colors.text },
  num: { color: colors.muted, fontSize: 15, fontWeight: '600', ...num },
  numToday: { color: colors.text, fontWeight: '800' },
  numOn: { color: colors.bg, fontWeight: '800' },
});
