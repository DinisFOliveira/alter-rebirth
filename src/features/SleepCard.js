import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card } from './components';
import { fmtDuration, minutesBetween, shiftTime } from './clock';
import { dayKey } from './dates';
import { guessSleep, lateNight, nightStart, sleepMinutes, sleepVerdict } from './sleep';
import { useNow } from './now';
import { useStore } from './store';
import { colors, MIN_TAP, pixelBold } from './theme';

const TONE = { good: colors.accent2, ok: colors.fire, low: colors.danger };

function TimeStepper({ label, value, onChange }) {
  const step = (m) => onChange(shiftTime(value, m));
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepRow}>
        <Pressable onPress={() => step(-15)} accessibilityRole="button" accessibilityLabel={`${label} 15 minutes earlier`} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>−</Text>
        </Pressable>
        <Text style={styles.stepValue} accessibilityLabel={`${label} ${value}`}>
          {value}
        </Text>
        <Pressable onPress={() => step(15)} accessibilityRole="button" accessibilityLabel={`${label} 15 minutes later`} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Morning card on Today: log last night in one tap (the times are guessed), then a short summary.
 * Shown from 04:00 to 14:00.
 */
export default function SleepCard({ onMinimumDay }) {
  const { state, logSleep } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const saved = state.sleep?.[today];
  const [edit, setEdit] = useState(null); // { bed, wake } once you touch the steppers
  const [changing, setChanging] = useState(false);
  const [hidden, setHidden] = useState(false);

  const hour = now.getHours();
  if (hidden || hour < 4 || hour >= 14) return null;

  const late = lateNight(state, today);
  const target = nightStart(state);
  const lateNote = late ? (
    <View style={styles.late}>
      <Text style={styles.lateText}>
        You were still up at {late}. No guilt: just make today simpler. Water, food, an early night
        {onMinimumDay ? ', and if it feels heavy, take the minimum day.' : '.'}
      </Text>
      {onMinimumDay ? (
        <Pressable onPress={onMinimumDay} accessibilityRole="button" style={styles.lateLink}>
          <Text style={styles.link}>🌧️ Switch to the minimum day</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  if (saved && !changing) {
    const mins = sleepMinutes(saved);
    const verdict = sleepVerdict(mins, target);
    return (
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>😴 Last night</Text>
          <Pressable
            onPress={() => {
              setEdit(saved);
              setChanging(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Change last night's sleep"
            style={styles.change}
          >
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>
        <Text style={styles.big}>
          {fmtDuration(mins)}
          <Text style={styles.range}>
            {'  '}
            {saved.bed} → {saved.wake}
          </Text>
        </Text>
        <Text style={[styles.verdict, { borderLeftColor: TONE[verdict.tone] }]}>{verdict.text}</Text>
        {lateNote}
      </Card>
    );
  }

  const values = edit || guessSleep(state, today, now);
  const mins = minutesBetween(values.bed, values.wake);
  const set = (key) => (v) => setEdit({ ...values, [key]: v });
  const save = () => {
    logSleep(today, values);
    setEdit(null);
    setChanging(false);
  };

  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={styles.title}>😴 How did you sleep?</Text>
        {!changing ? (
          <Pressable onPress={() => setHidden(true)} accessibilityRole="button" accessibilityLabel="Hide for now" style={styles.change}>
            <Text style={[styles.link, { color: colors.muted }]}>Later</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.steppers}>
        <TimeStepper label="In bed" value={values.bed} onChange={set('bed')} />
        <TimeStepper label="Woke up" value={values.wake} onChange={set('wake')} />
      </View>
      <Text style={styles.total}>
        {fmtDuration(mins)} of sleep{mins >= 7 * 60 ? ' ✓' : ''}
      </Text>
      <Button label="Save" onPress={save} style={{ marginTop: 10 }} />
      {lateNote}
    </Card>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  change: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  big: { color: colors.text, fontSize: 28, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'], ...pixelBold },
  range: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  verdict: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 10, borderLeftWidth: 3, paddingLeft: 10 },
  steppers: { flexDirection: 'row', gap: 12, marginTop: 8 },
  stepper: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 14, paddingVertical: 8, alignItems: 'center' },
  stepLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  stepRow: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: colors.accentText, fontSize: 24, fontWeight: '700' },
  stepValue: { color: colors.text, fontSize: 20, fontWeight: '800', minWidth: 60, textAlign: 'center', fontVariant: ['tabular-nums'] },
  total: { color: colors.text, fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 10 },
  late: { marginTop: 12, backgroundColor: '#1A1E2E', borderRadius: 12, padding: 12 },
  lateText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  lateLink: { minHeight: MIN_TAP, justifyContent: 'center' },
});
