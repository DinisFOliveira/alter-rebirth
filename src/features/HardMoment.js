import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from './components';
import QuitHero from './QuitHero';
import { daysText } from './quitRules';
import { SheetScroll, SheetTitle } from './sheets';
import { useStill } from './slowClock';
import { useStore } from './store';
import SupportSheet from './SupportSheet';
import { colors, MIN_TAP } from './theme';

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
 * Help for a hard moment: a light that grows and shrinks with your breath, then how far you've come. Opening it is
 * not kept anywhere. With Reduce Motion on the light brightens and dims instead of moving.
 */
export default function HardMoment({ quit, look, onBack, onClose }) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [room, setRoom] = useState({ width: screen, height: tall * 0.86 });
  const [support, setSupport] = useState(false);
  const [step, setStep] = useState(-1); // -1 while you settle, then one for each part of a breath
  const [light] = useState(() => new Animated.Value(0));
  const { state } = useStore();
  const { why } = state.prefs ?? {}; // your own words, for exactly this moment
  const still = useStill();
  const done = step >= STEPS;
  const phase = step >= 0 && !done ? PHASES[step % PHASES.length] : null;

  useEffect(() => {
    if (still === null || done) return undefined;
    if (phase) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
      AccessibilityInfo.announceForAccessibility?.(phase.word);
      Animated.timing(light, { toValue: phase.to, duration: phase.ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start();
    }
    const t = setTimeout(() => setStep(step + 1), phase ? phase.ms : SETTLE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, still]);

  const again = () => {
    light.setValue(0);
    setStep(-1);
  };
  const height = Math.max(440, room.height - MIN_TAP - 12);
  const size = Math.min(room.width - 60, height * 0.46, 320);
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
    <SheetScroll
      header={
        <SheetTitle onClose={onClose} onBack={onBack}>
          {done ? quit.name : 'A minute for you'}
        </SheetTitle>
      }
      headerStyle={{ backgroundColor: colors.bg }}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w > 0 && h > 0) setRoom({ width: w, height: h });
      }}
    >
      {done ? (
        <>
          <QuitHero quit={quit} look={look} width={room.width} height={280} alive showName={false} />
          <View style={styles.end}>
            <Text style={styles.word} accessibilityRole="header">
              You stayed with it
            </Text>
            <Text style={styles.line}>{look.total >= 86400000 ? `${daysText(look.total)} clean in all, and this minute too.` : why ? 'Your own words:' : 'Every great light starts as a small one.'}</Text>
            {why ? <Text style={styles.why}>“{why}”</Text> : null}
            <Button label="Once more" color={colors.gold} onPress={again} style={{ marginTop: 26 }} />
            <Button label="Talk to someone" outline color={colors.accentText} onPress={() => setSupport(true)} style={{ marginTop: 10 }} />
          </View>
        </>
      ) : (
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
          <View style={styles.dots} accessible accessibilityLabel={`Breath ${Math.max(1, Math.floor(step / PHASES.length) + 1)} of ${BREATHS}`}>
            {Array.from({ length: BREATHS }, (_, i) => (
              <View key={i} style={[styles.dot, step >= (i + 1) * PHASES.length && styles.dotDone, step >= 0 && Math.floor(step / PHASES.length) === i && styles.dotNow]} />
            ))}
          </View>
          <Pressable onPress={() => setSupport(true)} accessibilityRole="button" style={({ pressed }) => [styles.talk, pressed && { opacity: 0.6 }]}>
            <Text style={styles.talkText}>Talk to someone instead</Text>
          </Pressable>
        </View>
      )}
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
    </SheetScroll>
  );
}

const styles = StyleSheet.create({
  night: { backgroundColor: '#090C20', alignItems: 'center', justifyContent: 'center', gap: 26 },
  circle: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  word: { color: colors.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 10, height: 10, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2C3470' },
  dotDone: { backgroundColor: '#FFE7A3' },
  dotNow: { backgroundColor: '#B79A5A' },
  talk: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 16 },
  talkText: { color: '#AEB6DD', fontSize: 15, fontWeight: '600' },
  end: { padding: 24, paddingBottom: 40 },
  line: { color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 6 },
  why: { color: colors.text, fontSize: 18, lineHeight: 26, fontWeight: '600', textAlign: 'center', marginTop: 14 },
});
