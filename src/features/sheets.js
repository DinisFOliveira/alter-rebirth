import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRouter } from 'expo-router';
import { useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import KeyboardRoom from './KeyboardRoom';
import { TabContext } from './nav';
import { accentStyles, colors, MIN_TAP } from './theme';

/**
 * Sheets are real iOS sheets (expo-router's sheet/[id] screen, a native form sheet), like Macros.
 * <PageSheet> keeps its old shape (visible / onClose / children): while visible it opens a sheet
 * screen and hands its children over to it, so they keep the state of the component that owns them.
 */

/** id -> { children, color, onClose, closing } */
const sheets = new Map();
/** id -> the sheet screen's navigation, once it is on screen */
const screens = new Map();
const listeners = new Set();
let seq = 0;

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function update(id, patch) {
  const s = sheets.get(id);
  if (!s) return;
  sheets.set(id, { ...s, ...patch });
  emit();
}

/**
 * `half` opens it at about half the screen (or that share of it, like 0.8), pulled up to full height when needed.
 * On the iPhone a sheet's ScrollView is stretched over the whole sheet from its top edge
 * (react-native-screens), so a header must go inside it: use <SheetScroll header={...}>.
 */
export function PageSheet({ visible, onClose, color = colors.bg, half = false, children: inside }) {
  const router = useRouter();
  // The sheet's screen is outside the tabs: carry openTab over, so its buttons can use it too.
  const openTab = useContext(TabContext);
  const children = <TabContext.Provider value={openTab}>{inside}</TabContext.Provider>;
  const open = useRef(/** @type {string | null} */ (null));
  // Opening and closing follow `visible`.
  useLayoutEffect(() => {
    if (!visible) return undefined;
    seq += 1;
    const id = `s${seq}`;
    open.current = id;
    sheets.set(id, { children, color, onClose, closing: false });
    emit();
    router.push({ pathname: '/sheet/[id]', params: half ? { id, half: String(half === true ? 0.55 : half) } : { id } });
    return () => {
      open.current = null;
      // Closed from here (Done on the web, Cancel, a save): take the sheet down. Its content stays while it slides away.
      update(id, { closing: true });
      screens.get(id)?.goBack();
      setTimeout(() => {
        sheets.delete(id);
        emit();
      }, 1000);
    };
    // Only `visible` opens or closes it; the content is handed over below on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Every render hands the sheet its latest content.
  useLayoutEffect(() => {
    if (open.current) update(open.current, { children, color, onClose });
  });
  return null;
}

/**
 * Is a sheet open, or still sliding away? On the iPhone nothing else can come up over the app
 * meanwhile, so a full-screen moment (the evolution) waits for this to be false.
 */
export function useSheetOpen() {
  return useSyncExternalStore(subscribe, () => sheets.size > 0, () => false);
}

/** For a full-screen moment of its own (the week's story): while it is up it counts as a sheet, so nothing else comes over it. */
export function useFullScreen(on) {
  useEffect(() => {
    if (!on) return undefined;
    seq += 1;
    const id = `f${seq}`;
    sheets.set(id, {});
    emit();
    return () => {
      setTimeout(() => {
        sheets.delete(id);
        emit();
      }, 600);
    };
  }, [on]);
}

/** Inside a sheet: while `on`, swiping down (or Android's back) doesn't close it, so half-finished changes aren't lost by accident. It needs its own way out. */
export function useSheetLock(on) {
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !on });
    const back = on && Platform.OS === 'android' ? BackHandler.addEventListener('hardwareBackPress', () => true) : null;
    return () => {
      back?.remove();
      navigation.setOptions({ gestureEnabled: true });
    };
  }, [on, navigation]);
}

/** Inside a sheet, on a second step: Android's back goes one step back like the arrow, instead of closing the sheet with what you filled in. */
export function useBackStep(onBack) {
  const navigation = useNavigation();
  useEffect(() => {
    if (!onBack || Platform.OS !== 'android') return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) return false; // another sheet came up over this one
      onBack();
      return true;
    });
    return () => back.remove();
  }, [onBack, navigation]);
}

/** The content of the sheet screen sheet/[id]. */
export function SheetScreen({ id }) {
  const navigation = useNavigation();
  const sheet = useSyncExternalStore(subscribe, () => sheets.get(id));
  useEffect(() => {
    // Left over after a reload, or closed before it got on screen.
    const s = sheets.get(id);
    if (!s || s.closing) {
      navigation.goBack();
      return undefined;
    }
    screens.set(id, navigation);
    // Swiping it down with the keyboard open: leave the field first, while it can still save what you typed.
    const stop = navigation.addListener('transitionStart', (e) => {
      if (e.data?.closing) Keyboard.dismiss();
    });
    return () => {
      stop();
      screens.delete(id);
      // Swiped down: tell the owner it closed.
      const now = sheets.get(id);
      if (now && !now.closing) {
        update(id, { closing: true });
        now.onClose?.();
      }
    };
  }, [id, navigation]);
  return (
    // On the iPhone the sheet's top edge is where you drag it, which can swallow a tap on Cancel or Save: start a little lower.
    // Sliding away it takes no more taps: a double tap on Save would save twice.
    <View pointerEvents={sheet?.closing ? 'none' : 'auto'} style={{ flex: 1, backgroundColor: sheet?.color ?? colors.bg, paddingTop: Platform.OS === 'ios' ? 10 : 0 }}>
      {sheet?.children ?? null}
    </View>
  );
}

/**
 * A sheet's scrolling content with its header pinned on top, inside the ScrollView (see PageSheet).
 * `headerStyle` needs a background so the list scrolls under it.
 */
export function SheetScroll({ header, headerStyle, contentStyle, children, ...rest }) {
  const scroll = useRef(null);
  // The wrapping View matters on the iPhone: a ScrollView that is the sheet's first content draws nothing.
  // It must stay a real view: a plain View is flattened away on native, so `collapsable={false}`.
  return (
    <View style={{ flex: 1 }} collapsable={false}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        stickyHeaderIndices={[0]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        // Android: dragging the list moves the list, and the sheet only from its top.
        nestedScrollEnabled
        {...rest}
      >
        <View style={headerStyle}>{header}</View>
        <View style={contentStyle}>{children}</View>
        <KeyboardRoom scroll={scroll} />
      </ScrollView>
    </View>
  );
}

/**
 * The title on top of a sheet. There is no Done button: swiping the sheet down closes it. The browser
 * can't swipe, so only there it gets one. Nothing to save goes up here either: a sheet's top edge is for dragging,
 * and it swallows taps. `color` is the sheet's own background. `onBack` puts an arrow on the left, for a second step.
 */
export function SheetTitle({ children, onClose, onBack, color = colors.bg, style }) {
  useBackStep(onBack);
  return (
    <View style={[titleStyles.header, { backgroundColor: color }]}>
      <Text style={[titleStyles.title, style]} numberOfLines={1} accessibilityRole="header">
        {children}
      </Text>
      {onBack ? (
        <Pressable onPress={onBack} style={titleStyles.back} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.accentText} />
        </Pressable>
      ) : null}
      {Platform.OS === 'web' ? (
        <Pressable onPress={onClose} style={titleStyles.done} accessibilityRole="button">
          <Text style={titleStyles.doneText}>Done</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const titleStyles = accentStyles(() => ({
  header: {
    minHeight: MIN_TAP + 12,
    justifyContent: 'center',
    paddingHorizontal: 70,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  back: { position: 'absolute', left: 4, top: 0, bottom: 0, width: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  done: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  doneText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
}));
