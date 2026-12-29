import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AlterAvatar from './AlterAvatar';
import { SpeechBubble, useAlterTalk } from './AlterTalk';
import { stageIndexFor, wornStage } from './alter';
import { Button } from './components';
import { addDays, dayKey } from './dates';
import { inRange, nowHHMM } from './clock';
import { LATE_FROM, LATE_TO, NIGHT_SCREEN, inNight, isUp } from './sleep';
import SupportSheet from './SupportSheet';
import { useNow } from './now';
import { progression } from './progression';
import { useStore } from './store';
import { accentStyles, colors, num } from './theme';

const MINUTE = 60 * 1000;
const SNOOZE_MIN = 10;

/** The day you'll wake up on: today after midnight, tomorrow before it. */
const wakeDayOf = (d) => (d.getHours() < 12 ? dayKey(d) : dayKey(addDays(d, 1)));

/**
 * Between the bedtime you gave and the morning, the app turns into a calm "time to sleep" screen.
 * It also notes (silently) when the app is used between 01:00 and 05:00, for the morning sleep log.
 */
export default function NightMode() {
  const { state, noteLateNight, tapBedtime } = useStore();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const now = useNow();
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [support, setSupport] = useState(false);
  const hhmm = nowHHMM(now);
  const late = inRange(hhmm, LATE_FROM, LATE_TO);
  const { level } = progression(state, dayKey(now));
  const { said, talk } = useAlterTalk(state, now, level);
  const alterSize = Math.min(220, height * 0.27);

  // Being on the phone in the small hours is remembered, so the morning guess is honest.
  useEffect(() => {
    if (late) noteLateNight(dayKey(now), hhmm);
  }, [late, now, hhmm, noteLateNight]);

  const off = !!state.reminders?.nightOff;
  const show = NIGHT_SCREEN && !off && inNight(state, hhmm) && !isUp(state, dayKey(now), hhmm) && now.getTime() >= snoozedUntil;
  if (!show) return <SupportSheet visible={support} onClose={() => setSupport(false)} />;

  const goingToSleep = () => {
    tapBedtime(wakeDayOf(now), hhmm);
    setSnoozedUntil(now.getTime() + 30 * MINUTE);
  };

  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {/* Your alter is in bed already. Tap it and it sends you there too. */}
        <View style={styles.alter}>
          <AlterAvatar stage={wornStage(state, stageIndexFor(level))} size={alterSize} mood="asleep" tag="night" label={`${state.alterName}, asleep`} onTouch={talk} />
          <SpeechBubble said={said} bottom={alterSize * 0.86} />
        </View>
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

const styles = accentStyles(() => ({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#05050A', paddingHorizontal: 28, zIndex: 50 },
  alter: { alignItems: 'center' },
  time: { color: colors.text, fontSize: 48, fontWeight: '200', textAlign: 'center', marginTop: 8, ...num },
  title: { color: colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  link: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  linkText: { color: colors.accentText, fontSize: 14, textAlign: 'center' },
}));
