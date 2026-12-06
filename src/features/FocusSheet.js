import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Button } from './components';
import { FOCUS_PRESETS, FOCUS_RANGE, breakMinutes, focusMinutes } from './life';
import { FOCUS_XP } from './progression';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixelBold } from './theme';

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A focus timer (25 minutes unless you pick another length), then a break. Each finished block gives XP. */
export default function FocusSheet({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <FocusBody onClose={onClose} /> : null}
    </Modal>
  );
}

function FocusBody({ onClose }) {
  const { state, startTimer, stopTimer, finishTimer, setPref } = useStore();
  const focusMin = focusMinutes(state);
  const breakMin = breakMinutes(focusMin);
  const setLength = (m) => {
    Haptics.selectionAsync().catch(() => {});
    setPref('focusMin', Math.max(FOCUS_RANGE.min, Math.min(FOCUS_RANGE.max, m)));
  };
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const timer = state.timer;
  const left = timer ? timer.endsAt - nowMs : 0;
  const focus = timer?.mode === 'focus';
  const today = dayKey(new Date(nowMs));
  const blocks = state.focus?.[today] || 0;
  const total = timer ? timer.endsAt - timer.startedAt : 1;
  // A block that runs out while the sheet is open counts straight away.
  const over = !!timer && left <= 0;
  useEffect(() => {
    if (!over) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    finishTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const start = (mode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    startTimer(mode, mode === 'focus' ? focusMin : breakMin);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.side} />
        <Text style={styles.headerTitle} accessibilityRole="header">
          Focus
        </Text>
        <Pressable onPress={onClose} style={[styles.side, { alignItems: 'flex-end' }]} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.done}>Done</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text style={[styles.mode, { color: focus ? colors.accentText : colors.accent2 }]}>
          {timer ? (focus ? 'FOCUS' : 'BREAK') : 'READY'}
        </Text>
        {timer ? (
          <Text style={styles.time} accessibilityLiveRegion="polite" accessibilityLabel={`${clock(left)} left`}>
            {clock(left)}
          </Text>
        ) : (
          // Not running: − and + change the length by 5 minutes, the chips jump to common ones.
          <>
            <View style={styles.stepRow}>
              <Pressable
                onPress={() => setLength(focusMin - FOCUS_RANGE.step)}
                disabled={focusMin <= FOCUS_RANGE.min}
                accessibilityRole="button"
                accessibilityLabel={`Shorter, ${FOCUS_RANGE.step} minutes less`}
                style={[styles.stepBtn, focusMin <= FOCUS_RANGE.min && { opacity: 0.3 }]}
              >
                <Ionicons name="remove" size={26} color={colors.text} />
              </Pressable>
              <Text style={[styles.time, styles.timeStep]} accessibilityLabel={`Focus length: ${focusMin} minutes`}>
                {focusMin}:00
              </Text>
              <Pressable
                onPress={() => setLength(focusMin + FOCUS_RANGE.step)}
                disabled={focusMin >= FOCUS_RANGE.max}
                accessibilityRole="button"
                accessibilityLabel={`Longer, ${FOCUS_RANGE.step} minutes more`}
                style={[styles.stepBtn, focusMin >= FOCUS_RANGE.max && { opacity: 0.3 }]}
              >
                <Ionicons name="add" size={26} color={colors.text} />
              </Pressable>
            </View>
            <View style={styles.presets} accessibilityRole="radiogroup" accessibilityLabel="Focus length">
              {FOCUS_PRESETS.map((m) => {
                const on = m === focusMin;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setLength(m)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${m} minutes`}
                    style={[styles.preset, on && styles.presetOn]}
                  >
                    <Text style={[styles.presetText, on && { color: colors.text }]}>{m}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        {timer ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(100, (1 - left / total) * 100)}%`, backgroundColor: focus ? colors.accent : colors.accent2 }]} />
          </View>
        ) : null}
        {timer ? (
          <Text style={styles.hint}>
            {focus
              ? 'Phone face down. One task only. You can leave the app: it keeps counting and tells you when it ends.'
              : 'Stand up, drink water, look out of a window.'}
          </Text>
        ) : null}

        {timer ? (
          <Button label={focus ? 'Stop (this block won’t count)' : 'Skip the break'} outline color={colors.muted} onPress={stopTimer} style={styles.btn} />
        ) : (
          <>
            <Button label={`Start ${focusMin} min focus`} onPress={() => start('focus')} style={styles.btn} />
            {blocks > 0 ? <Button label={`${breakMin} min break`} outline color={colors.accent2} onPress={() => start('break')} style={{ marginTop: 10 }} /> : null}
          </>
        )}

        <Text style={styles.count}>
          {blocks ? `Today: ${blocks} block${blocks === 1 ? '' : 's'} · +${blocks * FOCUS_XP} XP` : 'No blocks yet today'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  side: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  done: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  body: { padding: 24, alignItems: 'stretch', marginTop: 30 },
  mode: { textAlign: 'center', fontSize: 14, fontWeight: '800', letterSpacing: 2 },
  time: { textAlign: 'center', color: colors.text, fontSize: 72, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 6, ...pixelBold },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.cardAlt, overflow: 'hidden', marginTop: 12 },
  fill: { height: 8, borderRadius: 4 },
  // Smaller while picking, so "120:00" fits between the buttons.
  timeStep: { fontSize: 56, marginTop: 0 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 6 },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presets: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 18 },
  preset: { minWidth: MIN_TAP, minHeight: MIN_TAP, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  presetOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  presetText: { color: colors.muted, fontSize: 15, ...pixelBold },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 16 },
  btn: { marginTop: 24 },
  count: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 18 },
});
