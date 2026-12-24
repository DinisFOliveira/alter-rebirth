import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import AlterAvatar from './AlterAvatar';
import { stages } from './alter';
import { alterStyle } from './alterStyle';
import { Button } from './components';
import { accentsOf, colors, pixel, pixelBold } from './theme';

const native = Platform.OS !== 'web';
const POP = Easing.bezier(0.34, 1.56, 0.64, 1);

// The sequence, in ms: the figure appears, trembles (with the phone), then the reveal.
const APPEAR = 700;
const SHAKE_FROM = 800;
const SHAKES = 12;
const SHAKE_MS = 160;
const REVEAL_AT = SHAKE_FROM + SHAKES * SHAKE_MS;

/**
 * Full-screen celebration when the alter reaches a new level.
 * The first time an alter is unlocked it shows up as a black silhouette, trembles while the phone
 * buzzes harder and harder, then a flash reveals it with its description and a push to keep going.
 * Then it asks whether to equip it or keep the one you are `wearing`: `onClose(true)` or `onClose(false)`.
 * An alter unlocked before (reached again after a relapse) plays the same, without the silhouette.
 */
export default function EvolutionModal({ stage, wearing, name, visible, firstTime = true, onClose }) {
  const s = stages()[stage];
  if (!s) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose(true)}>
      {visible ? <Evolution s={s} stage={stage} wearing={wearing} name={name} firstTime={firstTime} onClose={onClose} /> : null}
    </Modal>
  );
}

const buzz = (style) => Haptics.impactAsync(style).catch(() => {});

function Evolution({ s, stage, wearing, name, firstTime, onClose }) {
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const accents = accentsOf(alterStyle());
  const [a] = useState(() => ({
    appear: new Animated.Value(0),
    shake: new Animated.Value(0),
    flash: new Animated.Value(0),
    pop: new Animated.Value(0.7),
    text: new Animated.Value(0),
  }));

  useEffect(() => {
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));

    Animated.timing(a.appear, { toValue: 1, duration: APPEAR, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();

    // Tremble, building up: light taps, then medium, then heavy.
    later(SHAKE_FROM, () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(a.shake, { toValue: 1, duration: SHAKE_MS / 4, useNativeDriver: native }),
          Animated.timing(a.shake, { toValue: -1, duration: SHAKE_MS / 2, useNativeDriver: native }),
          Animated.timing(a.shake, { toValue: 0, duration: SHAKE_MS / 4, useNativeDriver: native }),
        ]),
        { iterations: SHAKES }
      ).start();
    });
    for (let i = 0; i < SHAKES; i += 1) {
      const style =
        i < SHAKES / 3
          ? Haptics.ImpactFeedbackStyle.Light
          : i < (SHAKES * 2) / 3
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Heavy;
      later(SHAKE_FROM + i * SHAKE_MS, () => buzz(style));
    }

    // The reveal: a white flash, the alter pops in its colours.
    later(REVEAL_AT, () => {
      setRevealed(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Animated.parallel([
        Animated.sequence([
          Animated.timing(a.flash, { toValue: 1, duration: 110, useNativeDriver: native }),
          Animated.timing(a.flash, { toValue: 0, duration: 750, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        ]),
        Animated.timing(a.pop, { toValue: 1, duration: 700, easing: POP, useNativeDriver: native }),
      ]).start();
    });
    later(REVEAL_AT + 650, () => {
      setDone(true);
      Animated.timing(a.text, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    });
    return () => timers.forEach(clearTimeout);
  }, [a]);

  const x = a.shake.interpolate({ inputRange: [-1, 1], outputRange: [-9, 9] });
  const tilt = a.shake.interpolate({ inputRange: [-1, 1], outputRange: ['-2deg', '2deg'] });
  const rise = a.text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Text style={styles.kicker} accessibilityLiveRegion="polite">
        {!revealed ? 'SOMETHING IS CHANGING…' : firstTime ? 'NEW ALTER UNLOCKED' : 'EVOLVED AGAIN'}
      </Text>

      <Animated.View style={[styles.stage, { opacity: a.appear, transform: [{ translateX: x }, { rotate: tilt }, { scale: revealed ? a.pop : 1 }] }]}>
        {/* A soft light behind the figure: the black silhouette stands out, and it trembles even when there is none. */}
        <View style={[styles.halo, { backgroundColor: revealed ? `${s.color}26` : 'rgba(255,255,255,0.12)' }]} />
        {revealed ? (
          <AlterAvatar stage={stage} size={260} />
        ) : firstTime ? (
          <AlterAvatar stage={stage} size={260} animated={false} locked />
        ) : (
          // Seen before: no silhouette, just the light gathering where it will appear.
          <View style={{ width: 260, height: 260 }} />
        )}
      </Animated.View>

      <Animated.View style={[styles.info, { opacity: a.text, transform: [{ translateY: rise }] }]} pointerEvents={done ? 'auto' : 'none'}>
        <Text style={styles.title}>{name} evolved!</Text>
        <Text style={[styles.stageName, { color: s.color }]}>{s.name}</Text>
        <Text style={styles.level}>LEVEL {s.minLevel}</Text>
        <Text style={styles.desc}>{s.desc}</Text>
        {s.motivation ? <Text style={styles.motivation}>{s.motivation}</Text> : null}
        {accents[stage] !== accents[wearing] ? <Text style={[styles.newColor, { color: s.color }]}>🎨 Equip it and the app takes its colour</Text> : null}
        <Button label={wearing === stage ? 'Continue' : `Equip ${s.name}`} color={s.color} onPress={() => onClose(true)} style={{ alignSelf: 'stretch', marginTop: 24 }} />
        {wearing === stage ? null : <Button outline label={`Keep ${stages()[wearing].name}`} color={colors.muted} onPress={() => onClose(false)} style={{ alignSelf: 'stretch', marginTop: 10 }} />}
      </Animated.View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, { opacity: a.flash }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,5,10,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  kicker: { color: 'rgba(255,255,255,0.6)', letterSpacing: 3, fontSize: 13, ...pixel },
  stage: { width: 280, height: 280, alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  // Wider than the wings, or a black alter would be lost in the dark.
  halo: { position: 'absolute', width: 296, height: 296, borderRadius: 148 },
  info: { alignSelf: 'stretch', alignItems: 'center' },
  title: { color: '#fff', fontSize: 26, textAlign: 'center', ...pixelBold },
  stageName: { fontSize: 30, marginTop: 6, ...pixelBold },
  level: { color: colors.muted, fontSize: 12, letterSpacing: 2, marginTop: 2, ...pixel },
  desc: { color: 'rgba(255,255,255,0.75)', textAlign: 'center', fontSize: 16, lineHeight: 22, marginTop: 12 },
  motivation: { color: colors.text, textAlign: 'center', fontSize: 15, lineHeight: 21, fontWeight: '700', marginTop: 10 },
  newColor: { fontSize: 14, fontWeight: '600', textAlign: 'center', marginTop: 14 },
  flash: { backgroundColor: '#FFFFFF' },
});
