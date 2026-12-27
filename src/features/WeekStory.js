import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './components';
import { shareDrawing } from './shareDrawing';
import { useFullScreen } from './sheets';
import WeekCard, { CARD_H, CARD_W } from './WeekCard';
import WeekPage, { Arrive, Backdrop } from './WeekPages';
import YearCard from './YearCard';
import YearPage, { YearBackdrop } from './YearPages';
import { accentStyles, colors, MIN_TAP, num, pixel } from './theme';

const native = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.22, 1, 0.36, 1);

// How each kind of story looks.
const WEEK = { Back: Backdrop, Page: WeekPage, Card: WeekCard, next: () => 'NEXT WEEK', share: (s, p) => ({ name: `week-${s.to}`, message: `My week, ${s.range}: ${[...p.lines, `${p.big} XP`].join(', ')}. Level ${p.level}, ${p.rank}.` }) };
const YEAR = { Back: YearBackdrop, Page: YearPage, Card: YearCard, next: (s) => `IN ${s.year + 1}`, share: (s, p) => ({ name: `year-${s.year}`, message: `My ${s.year}: ${p.lines.join(', ')}. Level ${p.level}, ${p.rank}.` }) };
const lookOf = (story) => (story.year ? YEAR : WEEK);

/**
 * Your week (weekStats.js) or your whole year (yearStats.js), full screen, one page at a time. Tap the right side to go on, the
 * left side to go back; swipe down, or tap the cross, to close. `story` null keeps it shut. `onEnd` runs on its last page.
 */
export default function WeekStory({ story, onClose, onEnd }) {
  // Its last page stays while it fades away, and it always opens on the first one: `n` counts the times it did.
  const [shown, setShown] = useState({ story: null, open: false, n: 0 });
  if (!!story !== shown.open) setShown({ story: story ?? shown.story, open: !!story, n: shown.n + (story ? 1 : 0) });
  const [still, setStill] = useState(null); // Reduce Motion; null until the phone says
  useFullScreen(!!story);
  useEffect(() => {
    if (!story) return undefined;
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((v) => on && setStill(!!v));
    return () => {
      on = false;
    };
  }, [story]);
  return (
    <Modal visible={!!story} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {shown.story && still !== null ? <Pages key={shown.n} story={shown.story} still={still} onClose={onClose} onEnd={onEnd} /> : <View style={styles.wait} />}
    </Modal>
  );
}

function Pages({ story, still, onClose, onEnd }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [{ at, was }, setPage] = useState({ at: 0, was: null });
  const [drag] = useState(() => new Animated.Value(0));
  const count = story.pages.length;

  const go = (by) => {
    const next = Math.max(0, Math.min(count - 1, at + by));
    if (next === at) return;
    Haptics.selectionAsync().catch(() => {});
    setPage({ at: next, was: at });
    if (next === count - 1) onEnd?.();
  };

  // Read by the gesture handlers, which are made once.
  const live = useRef({ go, onClose, height });
  useEffect(() => {
    live.current = { go, onClose, height };
  });
  // The refs are only read inside the gesture callbacks, never while rendering.
  /* eslint-disable react-hooks/refs */
  const [pan] = useState(() => {
    const back = () => Animated.spring(drag, { toValue: 0, friction: 9, tension: 60, useNativeDriver: native }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 10 || Math.abs(g.dx) > 14,
      onPanResponderMove: (_, g) => drag.setValue(g.dy > Math.abs(g.dx) ? g.dy : 0),
      onPanResponderRelease: (_, g) => {
        const sideways = Math.abs(g.dx) > Math.abs(g.dy);
        if (!sideways && (g.dy > 120 || (g.dy > 30 && g.vy > 0.6))) {
          Animated.timing(drag, { toValue: live.current.height, duration: 240, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => live.current.onClose());
          return;
        }
        back();
        if (sideways && Math.abs(g.dx) > 40) live.current.go(g.dx < 0 ? 1 : -1);
      },
      onPanResponderTerminate: back,
    });
  });
  /* eslint-enable react-hooks/refs */

  return (
    <Animated.View
      style={[
        styles.fill,
        {
          // Rounded like the screen: seen only while it is dragged down. Older iPhones have square corners.
          borderRadius: insets.top > 30 ? 40 : 0,
          transform: [
            { translateY: drag.interpolate({ inputRange: [0, height], outputRange: [0, height], extrapolate: 'clamp' }) },
            { scale: drag.interpolate({ inputRange: [0, height], outputRange: [1, 0.86], extrapolate: 'clamp' }) },
          ],
        },
      ]}
      accessibilityViewIsModal
      onAccessibilityEscape={onClose}
      {...pan.panHandlers}
    >
      {/* The page before stays under the new one while it comes in. */}
      {[was, at]
        .filter((i) => i !== null)
        .map((i) => (
          <StoryPage key={i} story={story} index={i} on={i === at} still={still} width={width} height={height} insets={insets} onGo={go} onClose={onClose} />
        ))}
      <Bars count={count} at={at} top={insets.top} kicker={story.kicker} range={story.range} onClose={onClose} />
    </Animated.View>
  );
}

/** One page with its background, and what a tap on it does. */
export function StoryPage({ story, index, on = true, still, width, height, insets, onGo, onClose }) {
  const page = story.pages[index];
  const { Back, Page } = lookOf(story);
  const [fade] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (!on || still) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 280, easing: SOFT, useNativeDriver: native }).start();
  }, [fade, on, still]);
  // Each light that comes on is felt.
  useEffect(() => {
    if (!on || still || page.key !== 'lights') return undefined;
    const timers = page.lights.map((l, i) => (l.kind === 'perfect' ? setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 760 + i * 170) : null));
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [on, still, page]);
  const top = insets.top + 76;
  const bottom = Math.max(insets.bottom, 16) + 16;
  const tap = (e) => {
    // pageX: where on the screen, whatever part of the page was under the finger.
    const x = e.nativeEvent.pageX;
    onGo?.(x < width * 0.3 ? -1 : 1);
  };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents={on ? 'auto' : 'none'} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Back page={page} stage={story.pages[story.pages.length - 1].stage} width={width} height={height} />
      </View>
      <Pressable
        onPress={tap}
        style={StyleSheet.absoluteFill}
        accessibilityLabel={`${page.say}. Page ${index + 1} of ${story.pages.length}`}
        accessibilityRole="adjustable"
        accessibilityHint="Swipe up for the next page"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onGo?.(e.nativeEvent.actionName === 'decrement' ? -1 : 1)}
      />
      {page.key === 'end' ? (
        <End page={page} story={story} width={width} height={height} top={top} bottom={bottom} still={still} onClose={onClose} />
      ) : (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Page page={page} story={story} width={width} height={height} top={top} bottom={bottom} still={still} />
        </View>
      )}
    </Animated.View>
  );
}

/** Where you are in the story, the days it is about, and the way out. */
export function Bars({ count, at, top, kicker = 'YOUR WEEK', range, onClose }) {
  return (
    <View style={[styles.top, { paddingTop: top + 10 }]} pointerEvents="box-none">
      <View style={styles.bars} pointerEvents="none">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.barPart, i <= at && styles.barOn]} />
        ))}
      </View>
      <View style={styles.topRow} pointerEvents="box-none">
        <Text style={styles.kicker} pointerEvents="none" numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {kicker}
        </Text>
        <Text style={styles.range} pointerEvents="none" numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {range}
        </Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

/** The last page: the week or the year in a picture to share, and one thing for the next. */
function End({ page, story, width, height, top, bottom, still, onClose }) {
  const svg = useRef(null);
  const wide = Math.min(width - 72, ((height - top - bottom - 276) * CARD_W) / CARD_H, 330);
  const { Card, next, share: words } = lookOf(story);
  const share = () => shareDrawing(svg.current, { ...words(story, page), width: CARD_W * 4, height: CARD_H * 4 });
  const { focus } = page;
  return (
    <View style={[styles.end, { paddingTop: top, paddingBottom: bottom }]} pointerEvents="box-none">
      <View style={styles.picture} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Arrive at={0} still={still}>
          <Text style={styles.endTitle} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
            {page.title}
          </Text>
        </Arrive>
        <Arrive at={150} from="pop" ms={700} still={still}>
          <Card story={story} width={wide} svgRef={svg} />
        </Arrive>
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Arrive at={700} still={still} style={styles.focus}>
          <View style={styles.focusIcon}>
            <Ionicons name={focus.icon} size={24} color={colors.accentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.focusKicker} maxFontSizeMultiplier={1.2}>
              {next(story)}
            </Text>
            <Text style={styles.focusTitle} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {focus.title}
            </Text>
            <Text style={styles.focusWhy} numberOfLines={3} maxFontSizeMultiplier={1.2}>
              {focus.why}
            </Text>
          </View>
        </Arrive>
      </View>
      <Arrive at={900} still={still} style={styles.buttons}>
        <Button label="Share" outline color={colors.accentText} onPress={share} style={{ flex: 1 }} />
        <Button label="Let's go" onPress={onClose} style={{ flex: 1 }} />
      </Arrive>
    </View>
  );
}

const styles = accentStyles(() => ({
  wait: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  bars: { flexDirection: 'row', gap: 5 },
  barPart: { flex: 1, height: 3.5, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  barOn: { backgroundColor: '#FFFFFF' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, marginTop: 4, paddingLeft: 6 },
  kicker: { color: '#FFFFFF', fontSize: 14, letterSpacing: 1.2, ...pixel },
  range: { flex: 1, color: 'rgba(255, 255, 255, 0.72)', fontSize: 14, ...num },
  close: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  end: { flex: 1, paddingHorizontal: 24 },
  picture: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  endTitle: { color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '800', textAlign: 'center' },
  focus: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.07)', minHeight: 112 },
  focusIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  focusKicker: { color: colors.accentText, fontSize: 12, letterSpacing: 1.2, ...pixel },
  focusTitle: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, fontWeight: '800', marginTop: 2 },
  focusWhy: { color: 'rgba(255, 255, 255, 0.75)', fontSize: 14, lineHeight: 19, marginTop: 2, ...num },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 14 },
}));
