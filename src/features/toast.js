import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabBarTop } from './TabBar';
import { accentStyles, colors, MIN_TAP } from './theme';

/**
 * One short message above the tab bar, on any tab: showToast('Logged', { label: 'Undo', onPress }). Only what you gained is
 * in gold. While a win is being said (showWin) it waits, and one with a button comes back after it.
 */
let toast = null;
let next = null;
let seq = 0;
const listeners = new Set();
const set = (next) => {
  toast = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** @param {string} text @param {{ label: string, onPress: () => void } | null} [action] */
export function showToast(text, action = null) {
  seq += 1;
  const item = { id: seq, text, action };
  if (toast?.win) next = item;
  else set(item);
}

/** How long a win stays: long enough to read it. */
export const winMs = (text) => Math.max(3200, text.length * 70);

/** What you just won, while the confetti falls (Party.js). */
export function showWin(text) {
  if (toast?.action) next = toast;
  seq += 1;
  set({ id: seq, text, action: null, win: true });
}

function end(item) {
  if (toast !== item) return;
  const then = next;
  next = null;
  set(then);
}

/** Rendered once, in app/index.tsx. */
export default function ToastHost() {
  const now = useSyncExternalStore(subscribe, () => toast, () => null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!now) return undefined;
    // One with a button stays long enough to reach it, a longer one long enough to read it.
    const t = setTimeout(() => end(now), now.win ? winMs(now.text) : now.action ? 6000 : Math.max(2400, now.text.length * 70));
    return () => clearTimeout(t);
  }, [now]);
  if (!now) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarTop(insets.bottom) + 10 }]}>
      <View style={styles.toast} pointerEvents={now.action ? 'auto' : 'none'} accessibilityLiveRegion="polite">
        <Text style={[styles.text, (now.win || now.text.startsWith('+')) && { color: colors.gold }]} numberOfLines={2}>
          {now.text}
        </Text>
        {now.action ? (
          <Pressable
            onPress={() => {
              end(now);
              now.action.onPress();
            }}
            accessibilityRole="button"
            style={styles.action}
          >
            <Text style={styles.actionText}>{now.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 45 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: MIN_TAP, paddingLeft: 16, paddingRight: 16, borderRadius: 22, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  text: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1, paddingVertical: 8 },
  action: { minHeight: MIN_TAP, minWidth: MIN_TAP, paddingHorizontal: 8, marginRight: -8, justifyContent: 'center', alignItems: 'center' },
  actionText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
}));
