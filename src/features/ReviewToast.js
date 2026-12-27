import React, { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { REVIEW_XP } from './review';
import { tabBarTop } from './TabBar';
import { accentStyles, colors, pixel } from './theme';

const native = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.22, 1, 0.36, 1);
/** How long the reminder stays before it slides away by itself. */
const SHOW_MS = 7000;

/**
 * A soft banner that rises above the tab bar after the opening alter, when the day isn't reviewed.
 * Down there it never covers a screen's title or the buttons next to it.
 * Tap it to open the review; swipe it down, tap ✕ or wait and it leaves. Missing a review costs nothing.
 */
export default function ReviewToast({ yesterday = false, first = false, onReview, onClose }) {
  const insets = useSafeAreaInsets();
  // "Reviewed" says nothing until you have done one.
  const title = yesterday ? "You didn't review yesterday" : first ? 'How was today?' : "Today isn't reviewed yet";
  const [slide] = useState(() => new Animated.Value(0));
  const [leaving, setLeaving] = useState(false);

  const hide = (then) => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(slide, { toValue: 0, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => {
      onClose();
      then?.();
    });
  };

  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 650, delay: 250, easing: SOFT, useNativeDriver: native }).start();
    const t = setTimeout(() => hide(), SHOW_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6,
      onPanResponderRelease: (_, g) => {
        if (g.dy > 20) hide();
      },
    })
  );

  const y = slide.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  return (
    <Animated.View style={[styles.wrap, { bottom: tabBarTop(insets.bottom) + 10, opacity: slide, transform: [{ translateY: y }] }]} {...pan.panHandlers}>
      <View style={styles.toast}>
        <Pressable
          onPress={() => hide(onReview)}
          style={styles.main}
          accessibilityRole="button"
          accessibilityLabel={`${title}. Open the review, plus ${REVIEW_XP} XP`}
        >
          <Text style={styles.icon}>🌙</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.sub}>Tap to review · +{REVIEW_XP} XP</Text>
          </View>
        </Pressable>
        <Pressable onPress={() => hide()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dismiss" style={styles.close}>
          <Ionicons name="close" size={18} color={colors.muted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = accentStyles(() => ({
  // Absolute children ignore the safe area's padding, so the bottom inset is added by hand.
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 40 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 14 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
    borderRadius: 18,
    backgroundColor: '#1C1830',
    borderWidth: 1,
    borderColor: colors.accentText,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  icon: { fontSize: 24 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  sub: { color: colors.accentText, fontSize: 12, marginTop: 2, letterSpacing: 0.5, ...pixel },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
}));
