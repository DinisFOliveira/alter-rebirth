import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from './theme';

// The iPhone's own Liquid Glass (iOS 26). Anywhere it isn't there (older iOS, the web, an Expo Go
// without it) the bar is a dark see-through capsule instead.
let GlassView = null;
if (Platform.OS === 'ios') {
  try {
    const glass = require('expo-glass-effect');
    if (glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable()) GlassView = glass.GlassView;
  } catch {
    GlassView = null;
  }
}

const SIDE = 20; // space from the screen's sides
const PAD = 4; // inside the capsule, around the tabs
const HEIGHT = 64;
const IDLE = '#C8C8D2'; // the tabs that are not open: near white, like the iPhone's own bar

const tick = () => Haptics.selectionAsync().catch(() => {});

/**
 * The tab bar, like Macros and iOS 26: a capsule floating over the pages, the open tab in a bubble.
 * Slide a finger along it and the bubble follows (a tick at each tab); let go to open that tab.
 * Between drags the bubble follows the pages as they are swiped.
 */
export default function TabBar({ tabs, active, onChange, scrollX, pageWidth }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const tabW = width > 0 ? (width - PAD * 2) / tabs.length : 0;
  const n = tabs.length;

  // Where the bubble is: following the pages, or the finger while it slides along the bar.
  const [drag] = useState(() => ({ x: new Animated.Value(0), mix: new Animated.Value(0), scale: new Animated.Value(1) }));
  const w = Math.max(pageWidth, 1);
  const fromPages = scrollX.interpolate({ inputRange: [0, w * (n - 1)], outputRange: [PAD, PAD + tabW * (n - 1)], extrapolate: 'clamp' });
  const bubbleX = Animated.add(Animated.multiply(fromPages, Animated.subtract(1, drag.mix)), Animated.multiply(drag.x, drag.mix));

  // The latest values, for the gesture (which is made once).
  const live = useRef({ tabW: 0, n, left: 0, onChange, tabs, at: 0, pageW: w, over: -1, settle: null, target: null, slotted: false, paged: false });
  useLayoutEffect(() => {
    Object.assign(live.current, { tabW, n, onChange, tabs, at: tabs.findIndex((t) => t.key === active), pageW: w });
  });
  // After a drag the bubble waits in its slot until the pages have got there too, then follows them again.
  useEffect(() => {
    const settle = () => {
      const L = live.current;
      if (L.target == null || !L.slotted || !L.paged) return;
      L.target = null;
      clearTimeout(L.settle);
      drag.mix.setValue(0);
    };
    live.current.trySettle = settle;
    const id = scrollX.addListener(({ value }) => {
      const L = live.current;
      if (L.target != null && Math.abs(value - L.target * L.pageW) < 2) {
        L.paged = true;
        settle();
      }
    });
    return () => scrollX.removeListener(id);
  }, [scrollX, drag]);
  const bar = useRef(null);

  // The handlers read `live` only when the bar is touched, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const at = (pageX) => {
      const L = live.current;
      const x = pageX - L.left - PAD;
      const i = Math.min(L.n - 1, Math.max(0, Math.floor(x / Math.max(L.tabW, 1))));
      // The bubble sits under the finger, kept inside the capsule.
      const bx = Math.min(PAD + L.tabW * (L.n - 1), Math.max(PAD, x + PAD - L.tabW / 2));
      return { i, bx };
    };
    const follow = (e) => {
      const L = live.current;
      const { i, bx } = at(e.nativeEvent.pageX);
      drag.x.setValue(bx);
      if (i !== L.over) {
        if (L.over !== -1) tick();
        L.over = i;
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        clearTimeout(live.current.settle);
        live.current.over = -1;
        follow(e);
        drag.mix.setValue(1);
        Animated.spring(drag.scale, { toValue: 1.12, useNativeDriver: false, speed: 40, bounciness: 6 }).start();
      },
      onPanResponderMove: follow,
      onPanResponderRelease: (e) => {
        const L = live.current;
        const { i } = at(e.nativeEvent.pageX);
        const k = L.tabs[i]?.key;
        // Into its slot, then back to following the pages once they have caught up.
        Object.assign(L, { target: i, slotted: false, paged: i === L.at });
        Animated.parallel([
          Animated.spring(drag.x, { toValue: PAD + L.tabW * i, useNativeDriver: false, speed: 24, bounciness: 4 }),
          Animated.spring(drag.scale, { toValue: 1, useNativeDriver: false, speed: 24, bounciness: 4 }),
        ]).start(() => {
          L.slotted = true;
          L.trySettle?.();
        });
        // In case the pages never say they got there.
        L.settle = setTimeout(() => {
          L.target = null;
          drag.mix.setValue(0);
        }, 1500);
        if (k) L.onChange(k);
      },
      onPanResponderTerminate: () => {
        live.current.target = null;
        Animated.spring(drag.scale, { toValue: 1, useNativeDriver: false }).start();
        drag.mix.setValue(0);
      },
    });
  });

  const Capsule = GlassView ?? View;
  const capsuleProps = GlassView ? { glassEffectStyle: 'regular', colorScheme: 'dark' } : {};

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom - 12, 12) }]}>
      <Capsule
        {...capsuleProps}
        ref={bar}
        onLayout={(e) => {
          setWidth(e.nativeEvent.layout.width);
          bar.current?.measureInWindow?.((x) => {
            if (typeof x === 'number') live.current.left = x;
          });
        }}
        style={[styles.capsule, !GlassView && styles.capsulePlain]}
        accessibilityRole="tablist"
        {...pan.panHandlers}
      >
        {tabW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.bubble, { width: tabW, transform: [{ translateX: bubbleX }, { scale: drag.scale }] }]}
          />
        ) : null}
        {tabs.map((t, i) => {
          const on = t.key === active;
          return (
            <View
              key={t.key}
              accessible
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityLabel={`${t.label}, tab ${i + 1} of ${n}`}
              onAccessibilityTap={() => onChange(t.key)}
              style={styles.tab}
            >
              <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={23} color={on ? colors.text : IDLE} />
              <Text style={[styles.label, on && styles.labelOn]} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                {t.label}
              </Text>
            </View>
          );
        })}
      </Capsule>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: SIDE, right: SIDE },
  capsule: { flexDirection: 'row', height: HEIGHT, borderRadius: HEIGHT / 2, padding: PAD, overflow: 'hidden' },
  capsulePlain: {
    backgroundColor: 'rgba(28, 28, 38, 0.94)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  bubble: { position: 'absolute', top: PAD, left: 0, bottom: PAD, borderRadius: (HEIGHT - PAD * 2) / 2, backgroundColor: 'rgba(255, 255, 255, 0.13)' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { color: IDLE, fontSize: 10, fontWeight: '600' },
  labelOn: { color: colors.text },
});
