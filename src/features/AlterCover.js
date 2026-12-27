import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from './AlterAvatar';
import AlterFire from './AlterFire';
import Scenery from './Scenery';
import { Feet } from './ShadowWall';
import { stages, stageIndexFor, wornStage } from './alter';
import { useStill } from './alterLife';
import { fireOf, starOf } from './fire';
import { moodNow } from './insights';
import { useNow } from './now';
import { progression } from './progression';
import { dayKey, useStore } from './store';
import { accentStyles, colors, pixel, pixelBold } from './theme';

const WAKES = [4, 13]; // the hours in which the first look of the day finds it still asleep
const WAKE_MS = 1700;

// Ease-out curves: quick to start, soft to land.
const SOFT = Easing.bezier(0.22, 1, 0.36, 1);
const LIFT = Easing.bezier(0.65, 0, 0.35, 1);
// The cover's animations stay on the JS side: they are short, and the cover's views never wait
// on the native animation module.
const JS = { useNativeDriver: false };

/**
 * The app's opening: your alter, big, over everything. The cover is solid from the first frame;
 * the alter fades in on it, breathes, and the cover slides up out of the way when you tap anywhere
 * or swipe up, leaving the Alter tab underneath. The first time in a morning it still sleeps, and wakes up with you. It says nothing: what your coach asks waits on Today.
 *
 * It stays mounted for the app's whole life and only hides (`shown` false): on iOS, taking its
 * alter off the screen could leave a frozen copy of it behind. It is sized to the whole screen
 * rather than to the app, because Expo Go can lay the app out short while it opens.
 */
export default function AlterCover({ shown, onOpen }) {
  const { state, setPref } = useStore();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const width = win.width;
  const height = Math.max(win.height, Dimensions.get('screen').height);
  const now = useNow();
  const today = dayKey(now);
  const prog = progression(state, today);
  const stageIndex = wornStage(state, stageIndexFor(prog.level));
  const stage = stages()[stageIndex];
  const still = useStill();
  const moodKey = moodNow(state, now, prog).key;
  const night = moodKey === 'asleep';
  const waking = !still && !night && now.getHours() >= WAKES[0] && now.getHours() < WAKES[1] && state.prefs?.wokeOn !== today;
  const asleep = night || waking;

  const [enter] = useState(() => new Animated.Value(0)); // the opening fade
  const [lift] = useState(() => new Animated.Value(0)); // finger drag, then the exit
  const [bob] = useState(() => new Animated.Value(0)); // the "swipe up" hint
  // Read by the gesture handlers, which are made once.
  const leaving = useRef(false);
  const live = useRef({ height, onOpen, setPref });
  useEffect(() => {
    live.current = { height, onOpen, setPref };
  });

  useEffect(() => {
    if (!shown || !waking) return undefined;
    const id = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
      live.current.setPref('wokeOn', today);
    }, WAKE_MS);
    return () => clearTimeout(id);
  }, [shown, waking, today]);

  // Each time the cover is shown: back in place, then the alter fades in and the hint bobs.
  useEffect(() => {
    if (!shown) return;
    leaving.current = false;
    lift.setValue(0);
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 900, easing: SOFT, ...JS }).start();
  }, [shown, enter, lift]);
  useEffect(() => {
    if (!shown || still) {
      bob.setValue(1);
      return undefined;
    }
    bob.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), ...JS }),
        Animated.timing(bob, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), ...JS }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shown, still, bob]);

  const [open] = useState(() => () => {
    if (leaving.current) return;
    leaving.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    Animated.timing(lift, { toValue: -live.current.height, duration: 650, easing: LIFT, ...JS }).start(() => live.current.onOpen());
  });

  // The refs are only read inside the gesture callbacks, never while rendering.
  /* eslint-disable react-hooks/refs */
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !leaving.current && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      // The cover follows the finger up, and resists a little going down.
      onPanResponderMove: (_, g) => lift.setValue(g.dy < 0 ? g.dy : g.dy * 0.15),
      onPanResponderRelease: (_, g) => {
        if (g.dy < -80 || g.vy < -0.4) open();
        else Animated.spring(lift, { toValue: 0, friction: 9, tension: 50, ...JS }).start();
      },
      onPanResponderTerminate: () => Animated.spring(lift, { toValue: 0, friction: 9, tension: 50, ...JS }).start(),
    })
  );
  /* eslint-enable react-hooks/refs */

  const size = Math.min(width - 48, height * 0.5, 400);
  // Where the alter ends: it is in the middle of what the name and the hint leave.
  const above = insets.top + 116;
  const below = Math.max(insets.bottom, 16) + 48;
  const floor = ((above + height - below) / 2 + size * 0.46) / height;
  // Only lifting it fades the cover (so the tab shows through gently); the opening fades the content.
  const fade = lift.interpolate({ inputRange: [-height * 0.7, 0], outputRange: [0, 1], extrapolate: 'clamp' });
  const shrink = lift.interpolate({ inputRange: [-height, 0], outputRange: [0.9, 1], extrapolate: 'clamp' });
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const grow = enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  const hintY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const hintFade = bob.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <Animated.View
      style={[styles.cover, { width, height, opacity: shown ? fade : 0, transform: [{ translateY: shown ? lift : -height }] }]}
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown}
      accessibilityViewIsModal={shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      {...pan.panHandlers}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Scenery streak={prog.streak} width={width} height={height} tag="cover" asleep={night} wall={stage} floor={floor} />
      </View>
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
          <View style={{ width: size, height: size }}>
            <AlterFire size={size} {...fireOf(state, today, asleep)} colors={stage} animated={shown} tag="cover" />
            <AlterAvatar stage={stageIndex} size={size} mood={asleep ? 'asleep' : moodKey} star={starOf(state, today)} animated={shown} tag="cover" />
            <Feet colors={stage} size={size} width={width} tag="cover" />
          </View>
        </Animated.View>

        <Animated.View style={[styles.hint, { opacity: Animated.multiply(enter, hintFade), transform: [{ translateY: hintY }] }]}>
          <Ionicons name="chevron-up" size={22} color={colors.accentText} />
          <Text style={styles.hintText}>Swipe up</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = accentStyles(() => ({
  // Pinned to the top-left and given the screen's size by hand (see above), over everything.
  cover: { position: 'absolute', top: 0, left: 0, backgroundColor: colors.bg, zIndex: 50 },
  fill: { flex: 1, alignItems: 'center', paddingHorizontal: 20 },
  top: { alignItems: 'center', alignSelf: 'stretch' },
  // The alter takes the space between the name and the hint, centred in it.
  middle: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 42, ...pixelBold },
  stage: { fontSize: 14, letterSpacing: 1.5, marginTop: 8, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 13, overflow: 'hidden', backgroundColor: 'rgba(8, 8, 16, 0.72)', ...pixel },
  hint: { alignItems: 'center' },
  hintText: { color: colors.accentText, fontSize: 13, letterSpacing: 1, marginTop: 2, ...pixel },
}));
