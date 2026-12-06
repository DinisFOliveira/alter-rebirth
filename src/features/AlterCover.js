import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from './AlterAvatar';
import { STAGES, stageIndexFor } from './alter';
import { alterMood } from './insights';
import { useNow } from './now';
import { progression } from './progression';
import { dayKey, useStore } from './store';
import { colors, pixel, pixelBold } from './theme';

// On iOS the cover lives in a modal that appears a moment after it mounts; JS-driven animations
// don't depend on that timing, so only Android hands them to the native side.
const native = Platform.OS === 'android';
// Ease-out curves: quick to start, soft to land.
const SOFT = Easing.bezier(0.22, 1, 0.36, 1);
const LIFT = Easing.bezier(0.65, 0, 0.35, 1);

/**
 * The app's opening: your alter, big, over everything. The cover is solid from the first frame;
 * the alter fades in on it, breathes, and the cover slides
 * up out of the way when you tap anywhere or swipe up, leaving the Alter tab underneath.
 *
 * On iOS it sits in a full-screen modal of its own: Expo Go lays the app out short while it opens
 * (above its "Loading project…" bar), and a modal always gets the whole screen.
 */
export default function AlterCover({ onOpen }) {
  const { state } = useStore();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const now = useNow();
  const today = dayKey(now);
  const prog = progression(state, today);
  const stageIndex = stageIndexFor(prog.level);
  const stage = STAGES[stageIndex];
  const mood = alterMood(state, today, prog.todayPerfect, prog.missedYesterday);

  const [enter] = useState(() => new Animated.Value(0)); // the opening fade
  const [lift] = useState(() => new Animated.Value(0)); // finger drag, then the exit
  const [bob] = useState(() => new Animated.Value(0)); // the "swipe up" hint
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 900, easing: SOFT, useNativeDriver: native }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [enter, bob]);

  const open = () => {
    if (leaving) return;
    setLeaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    Animated.timing(lift, { toValue: -height, duration: 650, easing: LIFT, useNativeDriver: native }).start(() => onOpen());
  };

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      // The cover follows the finger up, and resists a little going down.
      onPanResponderMove: (_, g) => lift.setValue(g.dy < 0 ? g.dy : g.dy * 0.15),
      onPanResponderRelease: (_, g) => {
        if (g.dy < -80 || g.vy < -0.4) open();
        else Animated.spring(lift, { toValue: 0, friction: 9, tension: 50, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => Animated.spring(lift, { toValue: 0, friction: 9, tension: 50, useNativeDriver: native }).start(),
    })
  );

  const size = Math.min(width - 48, height * 0.5, 400);
  // Only lifting it fades the cover (so the tab shows through gently); the opening fades the content.
  const fade = lift.interpolate({ inputRange: [-height * 0.7, 0], outputRange: [0, 1], extrapolate: 'clamp' });
  const shrink = lift.interpolate({ inputRange: [-height, 0], outputRange: [0.9, 1], extrapolate: 'clamp' });
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const grow = enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  const hintY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const hintFade = bob.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  const cover = (
    <Animated.View style={[styles.cover, { opacity: fade, transform: [{ translateY: lift }] }]} {...pan.panHandlers}>
      <Pressable
        onPress={open}
        style={[styles.fill, { paddingTop: insets.top + 28, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
        accessibilityRole="button"
        accessibilityLabel={`${state.alterName}, ${stage.name}, level ${prog.level}`}
        accessibilityHint="Opens the app"
      >
        <Animated.View style={[styles.top, { opacity: enter, transform: [{ translateY: rise }] }]}>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
            {state.alterName}
          </Text>
          <Text style={[styles.stage, { color: stage.color }]}>
            {stage.name.toUpperCase()} · LEVEL {prog.level}
          </Text>
        </Animated.View>

        <Animated.View style={[styles.middle, { opacity: enter, transform: [{ scale: Animated.multiply(grow, shrink) }] }]}>
          <AlterAvatar stage={stageIndex} size={size} mood={mood.key} />
        </Animated.View>

        <Animated.View style={[styles.hint, { opacity: Animated.multiply(enter, hintFade), transform: [{ translateY: hintY }] }]}>
          <Ionicons name="chevron-up" size={22} color={colors.accentText} />
          <Text style={styles.hintText}>Swipe up</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
  if (Platform.OS !== 'ios') return cover;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={open}>
      {cover}
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 50 },
  fill: { flex: 1, alignItems: 'center', paddingHorizontal: 20 },
  top: { alignItems: 'center', alignSelf: 'stretch' },
  // The alter takes the space between the name and the hint, centred in it.
  middle: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 42, ...pixelBold },
  stage: { fontSize: 14, letterSpacing: 1.5, marginTop: 8, ...pixel },
  hint: { alignItems: 'center' },
  hintText: { color: colors.accentText, fontSize: 13, letterSpacing: 1, marginTop: 2, ...pixel },
});
