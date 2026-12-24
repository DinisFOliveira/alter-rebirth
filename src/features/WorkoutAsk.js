import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey, parseDay, shiftDay } from './dates';
import { JOINTS } from './exercises';
import { missedWorkout } from './missed';
import { timeOf } from './reminders';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { showToast } from './toast';
import { hurtToAsk } from './workoutToday';

const weekday = (d) => parseDay(d).toLocaleDateString('en-GB', { weekday: 'long' });

/** One question over the workouts, answered with one tap: does it still hurt, or which day for the workout you missed. */
export default function WorkoutAsk({ now }) {
  const { state, stillHurts, endHurt, setMakeup } = useStore();
  const { training, reminders } = state;
  const today = dayKey(now);
  const joint = hurtToAsk(training, today);
  if (joint) {
    const where = JOINTS[joint].label.toLowerCase();
    return (
      <Ask
        text={`Two weeks without loading your ${where}. Is it gone?`}
        answers={[
          ["It's gone", () => {
            endHurt(joint);
            showToast('Good. Your exercises are back, lighter at first');
          }],
          ['Still hurts', () => {
            stillHurts(joint);
            Alert.alert('Time to see a physio', `What loads your ${where} stays out until you say it's fine.`);
          }],
        ]}
      />
    );
  }

  const ask = missedWorkout(state, today);
  if (!ask) return null;
  const { missed, since, days } = ask;
  const tomorrow = shiftDay(today, 1);
  const choose = (d) => {
    const before = training.makeup ?? null;
    const time = reminders?.on && !reminders.off?.train ? timeOf(reminders, 'train') : null;
    setMakeup(d);
    showToast(`${d === today ? 'Today' : d === tomorrow ? 'Tomorrow' : weekday(d)} it is${time ? ` · reminder at ${time}` : ''}`, { label: 'Undo', onPress: () => setMakeup(before) });
  };
  const what = missed ? `${missed === shiftDay(today, -1) ? 'Yesterday' : weekday(missed)} was a training day.` : `Your last workout was ${since} days ago.`;
  return <Ask text={`${what} ${missed ? 'Which day instead?' : "When's the next?"}`} answers={days.map((d) => [d === today ? 'Today' : d === tomorrow ? 'Tomorrow' : weekday(d), () => choose(d)])} />;
}

function Ask({ text, answers }) {
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{text}</Text>
      <View style={styles.answers}>
        {answers.map(([label, onPress]) => (
          <Pressable key={label} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.answer, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={styles.answerText}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  box: { backgroundColor: colors.card, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi, padding: 14, marginBottom: 14 },
  text: { color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  answers: { flexDirection: 'row', gap: 8, marginTop: 10 },
  answer: { flex: 1, minHeight: MIN_TAP, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  answerText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
}));
