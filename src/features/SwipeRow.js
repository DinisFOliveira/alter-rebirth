import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { colors } from './theme';

const ACTION_WIDTH = 76;
// No actions on the left: a drag to the right is left to the tab pages.
const NO_DRAG = Number.MAX_SAFE_INTEGER;

/**
 * Mail-style swipe actions for a list row, like Macros: swipe left to show them.
 * actions: [{ label, icon (Ionicons), destructive?, onPress }], the first one outermost.
 */
export default function SwipeRow({ actions, bg = colors.bg, children }) {
  if (!actions?.length) return children;
  return (
    <ReanimatedSwipeable
      friction={1.6}
      rightThreshold={ACTION_WIDTH / 2}
      dragOffsetFromLeftEdge={NO_DRAG}
      overshootRight={false}
      onSwipeableWillOpen={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})}
      renderRightActions={(progress, _translation, methods) => <Actions actions={actions} progress={progress} close={methods.close} />}
    >
      <View style={{ backgroundColor: bg }}>{children}</View>
    </ReanimatedSwipeable>
  );
}

/** The buttons under the row. Out of sight until it moves: their red showed as a thin line around it. */
function Actions({ actions, progress, close }) {
  const shown = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }));
  return (
    <Animated.View style={[styles.actions, shown]}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={() => {
            close();
            a.onPress();
          }}
          style={[styles.action, { backgroundColor: a.destructive ? colors.danger : '#5B5B70' }]}
        >
          <Ionicons name={a.icon} size={20} color="#fff" />
          <Text style={styles.label}>{a.label}</Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}

/** A swipe can't be made with VoiceOver: the row offers the same actions from the rotor. */
export function swipeA11y(actions) {
  if (!actions?.length) return {};
  return {
    accessibilityActions: actions.map((a) => ({ name: a.label, label: a.label })),
    onAccessibilityAction: (ev) => actions.find((a) => a.label === ev.nativeEvent.actionName)?.onPress(),
  };
}

const UNDO_WINDOW = 4800;

/**
 * Deleting a food turns its row into an Undo for a few seconds before it really goes, like Macros.
 * Leaving the screen or the app deletes what is waiting, so a delete is never lost.
 * remove(day, id) does the real delete.
 */
export function useDeferredDelete(remove) {
  const [pending, setPending] = useState(() => new Set());
  const timers = useRef(new Map());
  const removeRef = useRef(remove);
  useEffect(() => {
    removeRef.current = remove;
  });

  const drop = useCallback((id) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t.timer);
    timers.current.delete(id);
    setPending((cur) => {
      if (!cur.has(id)) return cur;
      const next = new Set(cur);
      next.delete(id);
      return next;
    });
    return t;
  }, []);

  const commit = useCallback(
    (id) => {
      const t = drop(id);
      if (t) removeRef.current(t.day, id);
    },
    [drop]
  );

  const schedule = useCallback(
    (day, id) => {
      if (timers.current.has(id)) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setPending((cur) => new Set(cur).add(id));
      timers.current.set(id, { day, timer: setTimeout(() => commit(id), UNDO_WINDOW) });
    },
    [commit]
  );

  const undo = useCallback(
    (id) => {
      drop(id);
      Haptics.selectionAsync().catch(() => {});
    },
    [drop]
  );

  const flushRef = useRef(() => {});
  useEffect(() => {
    flushRef.current = () => [...timers.current.keys()].forEach(commit);
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flushRef.current();
    });
    return () => {
      sub.remove();
      flushRef.current();
    };
  }, []);

  return { pending, schedule, undo };
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row' },
  action: { width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
