import React, { useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from './components';
import { fmtDuration, minutesBetween, shiftTime } from './clock';
import { dayKey } from './dates';
import HoldStep from './HoldStep';
import { bedtimeOffer, bedtimePath, guessSleep, lateNight, nightStart, sleepMinutes, sleepVerdict, towardsBedtime } from './sleep';
import { useNow } from './now';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';
import { isVacation } from './wellbeing';

const TONE = { good: colors.accent2, ok: colors.fire, low: colors.danger };

export function TimeStepper({ label, value, onChange }) {
  const step = (m) => onChange(shiftTime(value, m));
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepRow}>
        <HoldStep onStep={() => step(-15)} accessibilityLabel={`${label} 15 minutes earlier`} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>−</Text>
        </HoldStep>
        <Text style={styles.stepValue} accessibilityLabel={`${label} ${value}`}>
          {value}
        </Text>
        <HoldStep onStep={() => step(15)} accessibilityLabel={`${label} 15 minutes later`} style={styles.stepBtn}>
          <Text style={styles.stepBtnText}>+</Text>
        </HoldStep>
      </View>
    </View>
  );
}

/**
 * Morning card on Today: log last night in one tap (the times are guessed), then a short summary.
 * Shown from 04:00 to 14:00. The app can stay open for days: each morning starts with a new card, so "Later" and times
 * changed without saving end with their own day.
 */
export default function SleepCard({ onMinimumDay }) {
  const now = useNow();
  const today = dayKey(now);
  return <Morning key={today} now={now} today={today} onMinimumDay={onMinimumDay} />;
}

function Morning({ now, today, onMinimumDay }) {
  const { state, logSleep, setPref } = useStore();
  const saved = state.sleep?.[today];
  // Read once, it makes room for the habits: from the next time you open the app it is one line. A tap opens it again.
  const read = state.prefs?.nightRead === today;
  const [open, setOpen] = useState(false);
  const toRead = !!saved && !read;
  useEffect(() => {
    if (!toRead) return undefined;
    const sub = AppState.addEventListener('change', (s) => s === 'background' && setPref('nightRead', today));
    return () => sub.remove();
  }, [toRead, today, setPref]);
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
        {onMinimumDay ? ', and if it feels heavy, call it a rough day.' : '.'}
      </Text>
      {onMinimumDay ? (
        <Pressable onPress={onMinimumDay} accessibilityRole="button" style={styles.lateLink}>
          <Text style={styles.link}>🌧️ Call it a rough day</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  if (saved && !changing && read && !open && !late) {
    const mins = sleepMinutes(saved);
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Last night: ${fmtDuration(mins)}. See more`} style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
        <Text style={styles.title}>😴 {fmtDuration(mins)}</Text>
        <Text style={[styles.range, { flex: 1 }]}>
          {saved.bed} → {saved.wake}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
    );
  }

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
        <Bedtime now={now} />
        {lateNote}
      </Card>
    );
  }

  const values = edit || guessSleep(state, today, now);
  const mins = minutesBetween(values.bed, values.wake);
  const set = (key) => (v) => setEdit({ ...values, [key]: v });
  const save = () => {
    logSleep(today, { bed: values.bed, wake: values.wake });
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

/** One line on the way to an earlier bedtime, or the offer to go there slowly when yours is far off. */
function Bedtime({ now }) {
  const { state, setReminders } = useStore();
  const today = dayKey(now);
  // Late nights on holiday say nothing about your usual ones.
  const offer = isVacation(state, today) ? null : bedtimeOffer(state, now);
  const { schedule } = state.reminders;
  if (offer) {
    return (
      <View style={styles.late}>
        <Text style={styles.lateText}>
          🌙 You aim for {schedule.bed} but go to bed around {offer.from}. Get there 15 min at a time?
        </Text>
        <View style={styles.offer}>
          <Pressable onPress={() => setReminders(towardsBedtime(state, { bed: offer.goal, wake: schedule.wake }, now))} accessibilityRole="button" style={styles.lateLink}>
            <Text style={styles.link}>Yes, from {offer.from}</Text>
          </Pressable>
          <Pressable onPress={() => setReminders({ ...state.reminders, schedule: { ...schedule, fixed: true } })} accessibilityRole="button" style={styles.lateLink}>
            <Text style={[styles.link, { color: colors.muted }]}>Keep {schedule.bed}</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  const path = bedtimePath(state, today);
  if (!path) return null;
  const { bed, next, goal, left, moved } = path;
  const text =
    bed === goal
      ? `From tonight it's ${bed}, the bedtime you wanted.`
      : moved
        ? `From tonight bedtime is ${bed}, on the way to ${goal}.`
        : `${left} more good ${left === 1 ? 'night' : 'nights'} and bedtime is ${next}. Goal ${goal}.`;
  return <Text style={styles.path}>🌙 {text}</Text>;
}

const styles = accentStyles(() => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 18, marginBottom: 14, backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  change: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  big: { color: colors.text, fontSize: 28, fontWeight: '800', marginTop: 2, ...numBold },
  range: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  verdict: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 10, borderLeftWidth: 3, paddingLeft: 10 },
  steppers: { flexDirection: 'row', gap: 12, marginTop: 8 },
  stepper: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 14, paddingVertical: 8, alignItems: 'center' },
  stepLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  stepRow: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: colors.accentText, fontSize: 24, fontWeight: '700' },
  stepValue: { color: colors.text, fontSize: 20, fontWeight: '800', minWidth: 60, textAlign: 'center', ...num },
  total: { color: colors.text, fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 10 },
  late: { marginTop: 12, backgroundColor: '#1A1E2E', borderRadius: 12, padding: 12 },
  lateText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  path: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 10 },
  offer: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  lateLink: { minHeight: MIN_TAP, justifyContent: 'center' },
}));
