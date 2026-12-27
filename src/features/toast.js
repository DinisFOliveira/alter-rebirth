import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePartyOn } from './Party';
import { tabBarTop } from './TabBar';
import { accentStyles, colors, MIN_TAP } from './theme';

/**
 * One short message above the tab bar, on any tab: showToast('Logged', { label: 'Undo', onPress }). Only what you gained is
 * in gold. It never shares the screen with a party: it waits for its end.
 */
let toast = null;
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
  set({ id: seq, text, action });
}

/** Rendered once, in app/index.tsx. */
export default function ToastHost() {
  const now = useSyncExternalStore(subscribe, () => toast, () => null);
  const insets = useSafeAreaInsets();
  const party = usePartyOn();
  useEffect(() => {
    if (!now || party) return undefined;
    // One with a button stays long enough to reach it, a longer one long enough to read it.
    const t = setTimeout(() => toast === now && set(null), now.action ? 6000 : Math.max(2400, now.text.length * 70));
    return () => clearTimeout(t);
  }, [now, party]);
  if (!now || party) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarTop(insets.bottom) + 10 }]}>
      <View style={styles.toast} pointerEvents={now.action ? 'auto' : 'none'} accessibilityLiveRegion="polite">
        <Text style={[styles.text, now.text.startsWith('+') && { color: colors.gold }]} numberOfLines={2}>
          {now.text}
        </Text>
        {now.action ? (
          <Pressable
            onPress={() => {
              set(null);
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
