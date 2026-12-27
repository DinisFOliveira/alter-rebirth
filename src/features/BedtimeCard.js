import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card } from './components';
import { connectHealth, healthAvailable } from './health';
import { ANDROID, HEALTH } from './phone';
import { NIGHT_SCREEN, realBedtime, scheduleGuess, towardsBedtime, withSchedule } from './sleep';
import { TimeStepper } from './SleepCard';
import { useStore } from './store';
import { colors } from './theme';

/** Is the question still open? */
export const asksBedtime = ({ reminders, prefs }) => NIGHT_SCREEN && !reminders.schedule && !reminders.nightOff && !prefs?.bedtimeAsked;

/** Asks once, on Today, when you sleep: the night screen follows it. Later it is changed in Reminders. */
export default function BedtimeCard() {
  const { state, setReminders, setPref } = useStore();
  const [edit, setEdit] = useState(null);
  const [failed, setFailed] = useState(null);

  const times = edit || scheduleGuess(state);
  // iOS asks for permission itself; the times then follow your nights (see importHealth).
  const fromHealth = async () => {
    setFailed(null);
    try {
      await connectHealth();
      setReminders(withSchedule(state.reminders, times, true));
    } catch (e) {
      setFailed(String(e?.message || e));
    }
  };
  const real = realBedtime(state, times.bed);
  return (
    <Card>
      <Text style={styles.title}>🌙 When do you want to sleep?</Text>
      <Text style={styles.text}>
        At bedtime the app turns into a calm screen that sends you to sleep.{' '}
        {healthAvailable()
          ? `Connect ${HEALTH} and it learns your usual times from your nights, or set them yourself.`
          : ANDROID
            ? null
            : 'Use the same times as in Health › Sleep.'}
      </Text>
      {healthAvailable() ? <Button label="❤️ Use my nights from Health" onPress={fromHealth} style={{ marginTop: 12 }} /> : null}
      {failed ? <Text style={[styles.text, { color: colors.fire }]}>{failed}</Text> : null}
      <View style={styles.steppers}>
        <TimeStepper label="Bedtime" value={times.bed} onChange={(bed) => setEdit({ ...times, bed })} />
        <TimeStepper label="Wake up" value={times.wake} onChange={(wake) => setEdit({ ...times, wake })} />
      </View>
      {real ? <Text style={styles.text}>It starts at {real}, your usual, and comes 15 min earlier after every 3 good nights.</Text> : null}
      <View style={styles.row}>
        <Button label="No thanks" outline color={colors.muted} onPress={() => setPref('bedtimeAsked', true)} style={{ flex: 1 }} />
        <Button label="Save" outline={healthAvailable()} onPress={() => setReminders(towardsBedtime(state, times))} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  text: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  steppers: { flexDirection: 'row', gap: 12, marginTop: 12 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
