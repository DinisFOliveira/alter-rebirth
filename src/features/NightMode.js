import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './components';
import { addDays, dayKey } from './dates';
import { inRange, nowHHMM } from './clock';
import { LATE_FROM, LATE_TO, inNight } from './sleep';
import SupportSheet from './SupportSheet';
import { useStore } from './store';
import { colors } from './theme';

const MINUTE = 60 * 1000;
const SNOOZE_MIN = 10;

/** The day you'll wake up on: today after midnight, tomorrow before it. */
const wakeDayOf = (d) => (d.getHours() < 12 ? dayKey(d) : dayKey(addDays(d, 1)));

/** A clock that ticks every minute and when the app comes back to the front. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, MINUTE);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return now;
}

/**
 * After the wind-down time, the app turns into a calm "time to sleep" screen.
 * It also notes (silently) when the app is used between 01:00 and 05:00, for the morning sleep log.
 */
export default function NightMode() {
  const { state, noteLateNight, tapBedtime } = useStore();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [support, setSupport] = useState(false);
  const hhmm = nowHHMM(now);
  const late = inRange(hhmm, LATE_FROM, LATE_TO);

  // Being on the phone in the small hours is remembered, so the morning guess is honest.
  useEffect(() => {
    if (late) noteLateNight(dayKey(now), hhmm);
  }, [late, now, hhmm, noteLateNight]);

  const off = !!state.reminders?.nightOff;
  const show = !off && inNight(state, hhmm) && now.getTime() >= snoozedUntil;
  if (!show) return <SupportSheet visible={support} onClose={() => setSupport(false)} />;

  const goingToSleep = () => {
    tapBedtime(wakeDayOf(now), hhmm);
    setSnoozedUntil(now.getTime() + 30 * MINUTE);
  };

  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={styles.moon}>🌙</Text>
        <Text style={styles.time} accessibilityRole="header">
          {hhmm}
        </Text>
        <Text style={styles.title}>Time to put the phone down</Text>
        <Text style={styles.text}>
          {late
            ? "It's late. Nothing in here will be better than sleep right now. Tomorrow can start lighter."
            : 'Sleep is when the training and the food turn into muscle. Bed now keeps tomorrow strong.'}
        </Text>
      </View>
      <Button label="😴 Going to sleep" onPress={goingToSleep} accessibilityHint="Saves your bedtime for the morning sleep log" />
      <Button
        label={`${SNOOZE_MIN} more minutes`}
        outline
        color={colors.muted}
        onPress={() => setSnoozedUntil(now.getTime() + SNOOZE_MIN * MINUTE)}
        style={{ marginTop: 10 }}
      />
      <Pressable onPress={() => setSupport(true)} accessibilityRole="button" style={styles.link}>
        <Text style={styles.linkText}>{"Can't sleep because things are heavy? Talk to someone"}</Text>
      </Pressable>
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#05050A', paddingHorizontal: 28, zIndex: 50 },
  moon: { fontSize: 56, textAlign: 'center' },
  time: { color: colors.text, fontSize: 48, fontWeight: '200', textAlign: 'center', marginTop: 8, fontVariant: ['tabular-nums'] },
  title: { color: colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  link: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  linkText: { color: colors.accentText, fontSize: 14, textAlign: 'center' },
});
