import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ANDROID } from './phone';

// The iPhone's own Liquid Glass (iOS 26). Anywhere it isn't there (older iOS, the web) the bar is
// frosted glass instead (a blur of what is behind it).
let GlassView = null;
if (Platform.OS === 'ios') {
  try {
    const glass = require('expo-glass-effect');
    if (glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable()) GlassView = glass.GlassView;
  } catch {
    GlassView = null;
  }
}
// Shows in the Expo terminal which of the two the phone got.
if (__DEV__) console.log(`[TabBar] ${GlassView ? 'Liquid Glass' : 'frosted blur'}`);

const SIDE = 24; // space from the screen's sides
const PAD = 5; // inside the capsule, around the tabs
const HEIGHT = 60;
const ICON = '#F4F4F8';
const SMALL = 0.83; // the bar's size while a page is scrolled down, like Instagram's

/** How far from the screen's bottom the bar's top edge is, for things that float just above it. */
export const tabBarTop = (insetBottom) => (ANDROID ? insetBottom + 8 : Math.max(insetBottom - 14, 12)) + HEIGHT;

const tick = () => Haptics.selectionAsync().catch(() => {});
const spring = (value, toValue, speed = 22, bounciness = 5) => Animated.spring(value, { toValue, speed, bounciness, useNativeDriver: false });

/**
 * The tab bar, like Instagram on iOS 26: a glass capsule of icons floating over the pages, the open
 * tab in a soft bubble. Hold the bar and the bubble swells into a lens that follows the finger
 * along it (a tick at each tab); let go to open that tab. `mini` (0 to 1) shrinks it while a page is
 * scrolled down.
 */
export default function TabBar({ tabs, active, onChange, mini }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const n = tabs.length;
  const tabW = width > 0 ? (width - PAD * 2) / n : 0;
  const at = Math.max(0, tabs.findIndex((t) => t.key === active));

  // The bubble's left edge inside the capsule, and how held the bar is (0 at rest, 1 held).
  const [pos] = useState(() => new Animated.Value(PAD));
  const [press] = useState(() => new Animated.Value(0));

  // The latest values, for the gesture (which is made once).
  const live = useRef({ tabW: 0, w: 0, s: 1, n, at, onChange, tabs, over: -1, held: false });
  useLayoutEffect(() => {
    Object.assign(live.current, { tabW, w: width, n, at, onChange, tabs });
  });
  // How shrunk the bar is right now, so a touch on the small bar still finds the right tab.
  useEffect(() => {
    if (!mini) return;
    const id = mini.addListener(({ value }) => {
      live.current.s = 1 + (SMALL - 1) * value;
    });
    return () => mini.removeListener(id);
  }, [mini]);

  // The bubble goes to the open tab, however it was opened: a swipe of the pages, a tap, a link.
  const placed = useRef(false);
  useEffect(() => {
    if (!(tabW > 0) || live.current.held) return;
    const x = PAD + tabW * at;
    if (!placed.current) {
      placed.current = true;
      pos.setValue(x);
      return;
    }
    spring(pos, x).start();
  }, [at, tabW, pos]);

  // The handlers read `live` only when the bar is touched, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const under = (pageX) => {
      const L = live.current;
      // The capsule starts SIDE from the screen's edge and shrinks about its middle.
      const mid = SIDE + L.w / 2;
      const x = (pageX - mid) / L.s + L.w / 2 - PAD;
      const i = Math.min(L.n - 1, Math.max(0, Math.floor(x / Math.max(L.tabW, 1))));
      // The lens is centred on the finger, kept inside the capsule.
      const bx = Math.min(PAD + L.tabW * (L.n - 1), Math.max(PAD, x + PAD - L.tabW / 2));
      return { i, bx };
    };
    const follow = (e) => {
      const L = live.current;
      const { i, bx } = under(e.nativeEvent.pageX);
      if (i !== L.over) {
        if (L.over !== -1) tick();
        L.over = i;
      }
      // A stiff spring, so the lens keeps up with the finger without jumping.
      spring(pos, bx, 60, 0).start();
    };
    const settle = (i) => {
      const L = live.current;
      L.held = false;
      spring(press, 0, 26, 4).start();
      spring(pos, PAD + L.tabW * i).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        live.current.held = true;
        live.current.over = -1;
        follow(e);
        spring(press, 1, 30, 8).start();
      },
      onPanResponderMove: follow,
      onPanResponderRelease: (e) => {
        const L = live.current;
        const { i } = under(e.nativeEvent.pageX);
        settle(i);
        const k = L.tabs[i]?.key;
        if (k) L.onChange(k);
      },
      onPanResponderTerminate: () => settle(live.current.at),
    });
  });

  // Held, the bar grows a little and the bubble swells past its edges, lighter, like the iPhone's lens.
  const grow = (to) => press.interpolate({ inputRange: [0, 1], outputRange: [1, to] });
  const shade = (from, to) => press.interpolate({ inputRange: [0, 1], outputRange: [from, to], extrapolate: 'clamp' });
  const bubble = {
    width: tabW,
    backgroundColor: shade('rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.26)'),
    borderColor: shade('rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.4)'),
    transform: [{ translateX: pos }, { scaleX: grow(1.2) }, { scaleY: grow(1.3) }],
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarTop(insets.bottom) - HEIGHT }]}>
      <Animated.View
        onLayout={(e) => {
          // Hidden behind a sheet it can measure 0 wide: the first tap after closing it would then open the last tab.
          const w = e.nativeEvent.layout.width;
          if (w > 0) setWidth(w);
        }}
        style={[styles.capsule, { transform: [{ scale: mini ? Animated.multiply(grow(1.03), mini.interpolate({ inputRange: [0, 1], outputRange: [1, SMALL] })) : grow(1.03) }] }]}
        accessibilityRole="tablist"
        {...pan.panHandlers}
      >
        {/* The glass is a layer behind the tabs, so what is under the bar shows through it. */}
        {GlassView ? (
          <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme="dark" style={styles.glass} />
        ) : (
          <View pointerEvents="none" style={styles.frost}>
            {ANDROID ? null : <BlurView tint="dark" intensity={50} style={StyleSheet.absoluteFill} />}
          </View>
        )}
        {/* The outline, like Instagram's: a fine bright edge over a soft glow just inside it. */}
        <View pointerEvents="none" style={styles.glow} />
        <View pointerEvents="none" style={styles.edge} />
        {tabW > 0 ? <Animated.View pointerEvents="none" style={[styles.bubble, bubble]} /> : null}
        {tabs.map((t, i) => {
          const on = i === at;
          return (
            <View
              key={t.key}
              accessible
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityLabel={`${t.label}, tab ${i + 1} of ${n}`}
              onAccessibilityTap={() => onChange(t.key)}
              // The same double tap, as Android tells it.
              accessibilityActions={ANDROID ? ACTIVATE : undefined}
              onAccessibilityAction={ANDROID ? () => onChange(t.key) : undefined}
              style={styles.tab}
            >
              <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={25} color={ICON} />
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

const ACTIVATE = [{ name: 'activate' }];

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: SIDE, right: SIDE },
  capsule: { flexDirection: 'row', height: HEIGHT, padding: PAD },
  glass: { ...StyleSheet.absoluteFill, borderRadius: HEIGHT / 2 },
  // The blur needs overflow hidden for its round ends; a little tint, like glass. Android doesn't blur: there what is
  // behind would be read through the icons, so the bar is almost solid.
  frost: { ...StyleSheet.absoluteFill, borderRadius: HEIGHT / 2, overflow: 'hidden', backgroundColor: ANDROID ? 'rgba(27, 27, 37, 0.96)' : 'rgba(40, 40, 52, 0.35)' },
  glow: { ...StyleSheet.absoluteFill, borderRadius: HEIGHT / 2, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.18)' },
  edge: { ...StyleSheet.absoluteFill, borderRadius: HEIGHT / 2, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255, 255, 255, 0.25)' },
  bubble: { position: 'absolute', top: PAD, left: 0, bottom: PAD, borderRadius: (HEIGHT - PAD * 2) / 2, borderWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
