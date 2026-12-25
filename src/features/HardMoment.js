import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from './components';
import QuitHero from './QuitHero';
import QuitLight from './QuitLight';
import { InsteadPicker } from './QuitPlan';
import { WAVE_MS, homeTime, waveNow } from './quitRules';
import { ensurePermission } from './reminders';
import { SheetScroll, SheetTitle } from './sheets';
import { useStill } from './slowClock';
import { useStore } from './store';
import SupportSheet from './SupportSheet';
import { colors, MIN_TAP, numBold } from './theme';

const BREATHS = 6;
// What to do, for how long, and how big the light is at the end of it. Six rounds and the start make 75 seconds.
const PHASES = [
  { word: 'Breathe in', ms: 4000, to: 1 },
  { word: 'Hold', ms: 2000, to: 1 },
  { word: 'Breathe out', ms: 6000, to: 0 },
];
const SETTLE_MS = 3000;
const STEPS = BREATHS * PHASES.length;

/**
 * Help for a hard moment, in three steps: a minute of breathing with a light, then ten minutes of what you said you would
 * do instead (an urge fades by itself, and until then the hands need something), then the water goes calm. The ten minutes
 * go on with the app closed (prefs.wave). Nothing counts how often you come here, and once it is over nothing is kept.
 */
export default function HardMoment({ quit, look, color, now, onBack, onClose }) {
  const { state, setPref, updateQuit } = useStore();
  const { width: screen, height: tall } = useWindowDimensions();
  const [room, setRoom] = useState({ width: screen, height: tall * 0.86 });
  const [support, setSupport] = useState(false);
  const [step, setStep] = useState(() => (waveNow(state, quit.id, Date.now()) ? 'wave' : 'breathe')); // then 'now' and 'over'

  const start = (instead) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (instead) updateQuit(quit.id, { plan: { ...quit.plan, instead } });
    // It buzzes at the end, also with the app closed.
    ensurePermission().catch(() => {});
    setPref('wave', { id: quit.id, endsAt: Date.now() + WAVE_MS });
    setStep('wave');
  };
  const through = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setPref('wave', null);
    setStep('over');
  };

  const height = Math.max(440, room.height - MIN_TAP - 12);
  const { why } = state.prefs ?? {}; // your own words, for exactly this moment
  const talk = <Quiet label="Talk to someone instead" onPress={() => setSupport(true)} />;
  return (
    <SheetScroll
      header={
        <SheetTitle onClose={onClose} onBack={onBack}>
          {step === 'breathe' ? 'A minute for you' : step === 'wave' ? 'Ten minutes' : quit.name}
        </SheetTitle>
      }
      headerStyle={{ backgroundColor: colors.bg }}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w > 0 && h > 0) setRoom({ width: w, height: h });
      }}
    >
      {step === 'breathe' ? (
        <Breathing width={room.width} height={height} onDone={() => setStep('now')}>
          <Quiet label="Skip the breathing" onPress={() => setStep('now')} />
          {talk}
        </Breathing>
      ) : step === 'now' ? (
        <>
          <QuitHero quit={quit} look={look} color={color} rough page width={room.width} height={220} />
          <View style={styles.page}>
            <Text style={styles.word} accessibilityRole="header">
              {quit.plan?.instead ? 'Now, for ten minutes:' : 'What can you do for ten minutes?'}
            </Text>
            {quit.plan?.instead ? (
              <>
                <Text style={styles.plan}>{quit.plan.instead}</Text>
                <Button label="Start" color={colors.gold} onPress={() => start()} style={{ marginTop: 22 }} />
              </>
            ) : (
              <View style={{ marginTop: 18 }}>
                <InsteadPicker quit={quit} onPick={start} />
              </View>
            )}
            {why ? <Text style={styles.why}>“{why}”</Text> : null}
            <View style={{ marginTop: 14 }}>
              <Quiet label="Breathe once more" onPress={() => setStep('breathe')} />
              {talk}
            </View>
          </View>
        </>
      ) : step === 'wave' ? (
        <Wave quit={quit} look={look} color={color} width={room.width} height={height} onOver={through}>
          {talk}
        </Wave>
      ) : (
        <>
          <QuitHero quit={quit} look={look} color={color} bright page width={room.width} height={280} />
          <View style={styles.page}>
            <Text style={styles.word} accessibilityRole="header">
              You got through it
            </Text>
            <Text style={styles.line}>The water is calm again. The next boat gets home {homeTime(look, new Date(now))}.</Text>
            <Button label="Done" color={colors.gold} onPress={onClose} style={{ marginTop: 24 }} />
            <View style={{ marginTop: 10 }}>
              <Quiet label="Still there? Ten more minutes" onPress={() => start()} />
            </View>
          </View>
        </>
      )}
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
    </SheetScroll>
  );
}

const Quiet = ({ label, onPress }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.quiet, pressed && { opacity: 0.6 }]}>
    <Text style={styles.quietText}>{label}</Text>
  </Pressable>
);

/** The ten minutes: today's boat crosses the rough water while they pass, and what you do meanwhile is written over it. */
function Wave({ quit, look, color, width, height, onOver, children }) {
  const { state } = useStore();
  const [ms, setMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const wave = waveNow(state, quit.id, ms);
  const over = !wave || wave.share >= 1;
  useEffect(() => {
    if (over) onOver();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const left = Math.ceil((wave?.left ?? 0) / 1000);
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const sea = Math.min(300, height * 0.46);
  return (
    <View style={{ minHeight: height, backgroundColor: '#0D1130' }}>
      <View style={{ height: sea, overflow: 'hidden' }}>
        <QuitLight built={look.built} home={look.home} boat={wave?.share ?? 1} rough id={quit.id} color={color} width={width} height={sea} alive />
      </View>
      <View style={styles.page}>
        <Text style={styles.time} maxFontSizeMultiplier={1.2} accessibilityRole="timer" accessibilityLabel={`${clock} left`}>
          {clock}
        </Text>
        <Text style={styles.plan}>{quit.plan?.instead ?? 'Do something with your hands'}</Text>
        <Text style={styles.line}>Put the phone down. It buzzes when the ten minutes are over.</Text>
        <Button label="I’m through it" outline color={colors.gold} onPress={onOver} style={{ marginTop: 22 }} />
        <View style={{ marginTop: 8 }}>{children}</View>
      </View>
    </View>
  );
}

/** A light that grows and shrinks with your breath. With Reduce Motion on it brightens and dims instead of moving. */
function Breathing({ width, height, onDone, children }) {
  const [step, setStep] = useState(-1); // -1 while you settle, then one for each part of a breath
  const [light] = useState(() => new Animated.Value(0));
  const still = useStill();
  const phase = step >= 0 && step < STEPS ? PHASES[step % PHASES.length] : null;

  useEffect(() => {
    if (still === null) return undefined;
    if (step >= STEPS) {
      onDone();
      return undefined;
    }
    if (phase) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
      AccessibilityInfo.announceForAccessibility?.(phase.word);
      Animated.timing(light, { toValue: phase.to, duration: phase.ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
    }
    const t = setTimeout(() => setStep(step + 1), phase ? phase.ms : SETTLE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, still]);

  const size = Math.min(width - 60, height * 0.46, 320);
  const ring = (share, color, small) => (
    <Animated.View
      style={[
        styles.ring,
        { width: size * share, height: size * share, borderRadius: size, backgroundColor: color },
        still
          ? { opacity: light.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }
          : { transform: [{ scale: light.interpolate({ inputRange: [0, 1], outputRange: [small, 1] }) }] },
      ]}
    />
  );
  return (
    <View style={[styles.night, { height }]}>
      <View style={[styles.circle, { height: size, width: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {ring(1, '#FFC8681A', 0.5)}
        {ring(0.8, '#FFC86826', 0.48)}
        {ring(0.6, '#FFD98A4D', 0.46)}
        {ring(0.4, '#FFE7A3', 0.5)}
      </View>
      <Text style={styles.word} accessibilityLiveRegion="polite">
        {phase ? phase.word : 'Get comfortable'}
      </Text>
      <View style={styles.dots} accessible accessibilityLabel={`Breath ${Math.min(BREATHS, Math.max(1, Math.floor(step / PHASES.length) + 1))} of ${BREATHS}`}>
        {Array.from({ length: BREATHS }, (_, i) => (
          <View key={i} style={[styles.dot, step >= (i + 1) * PHASES.length && styles.dotDone, step >= 0 && Math.floor(step / PHASES.length) === i && styles.dotNow]} />
        ))}
      </View>
      <View>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  night: { backgroundColor: '#090C20', alignItems: 'center', justifyContent: 'center', gap: 24 },
  circle: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  word: { color: colors.text, fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 10, height: 10, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2C3470' },
  dotDone: { backgroundColor: '#FFE7A3' },
  dotNow: { backgroundColor: '#B79A5A' },
  quiet: { minHeight: MIN_TAP, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  quietText: { color: '#AEB6DD', fontSize: 15, fontWeight: '600' },
  page: { padding: 24, paddingBottom: 32 },
  time: { color: colors.text, fontSize: 64, lineHeight: 72, textAlign: 'center', ...numBold },
  plan: { color: '#FFE3A0', fontSize: 24, lineHeight: 30, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  line: { color: '#AEB6DD', fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  why: { color: colors.text, fontSize: 17, lineHeight: 24, fontWeight: '600', textAlign: 'center', marginTop: 20 },
});
