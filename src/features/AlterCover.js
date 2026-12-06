import React, { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from './AlterAvatar';
import { colors, pixel, pixelBold } from './theme';

/**
 * The alter, big, over the whole Alter tab each time you open it.
 * Tap anywhere or swipe up and it slides away to show the tab underneath.
 */
export default function AlterCover({ name, stage, stageIndex, level, mood, onOpen }) {
  const { width, height } = useWindowDimensions();
  const [lift] = useState(() => new Animated.Value(0)); // finger drag, then the exit
  const [bob] = useState(() => new Animated.Value(0)); // the "swipe up" hint

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  const open = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(lift, { toValue: -height, duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      onOpen();
      lift.setValue(0);
    });
  };

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => lift.setValue(Math.min(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy < -70 || g.vy < -0.5) open();
        else Animated.spring(lift, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => Animated.spring(lift, { toValue: 0, useNativeDriver: true }).start(),
    })
  );

  const size = Math.min(width - 40, height * 0.5, 380);
  const fade = lift.interpolate({ inputRange: [-height * 0.6, 0], outputRange: [0, 1], extrapolate: 'clamp' });
  const hintY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });

  return (
    <Animated.View style={[styles.cover, { opacity: fade, transform: [{ translateY: lift }] }]} {...pan.panHandlers}>
      <Pressable
        onPress={open}
        style={styles.fill}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${stage.name}, level ${level}. ${mood.text}`}
        accessibilityHint="Opens your alter's details"
      >
        <View style={styles.top}>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
            {name}
          </Text>
          <Text style={[styles.stage, { color: stage.color }]}>
            {stage.name.toUpperCase()} · LEVEL {level}
          </Text>
        </View>

        <AlterAvatar stage={stageIndex} size={size} mood={mood.key} />

        <Text style={styles.mood}>
          {mood.emoji} {mood.text}
        </Text>

        <Animated.View style={[styles.hint, { transform: [{ translateY: hintY }] }]}>
          <Ionicons name="chevron-up" size={22} color={colors.accentText} />
          <Text style={styles.hintText}>Swipe up</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 5 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: 28, paddingBottom: 22, paddingHorizontal: 20 },
  top: { alignItems: 'center', alignSelf: 'stretch' },
  name: { color: colors.text, fontSize: 40, ...pixelBold },
  stage: { fontSize: 14, letterSpacing: 1.5, marginTop: 6, ...pixel },
  mood: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  hint: { alignItems: 'center' },
  hintText: { color: colors.accentText, fontSize: 13, letterSpacing: 1, marginTop: 2, ...pixel },
});
