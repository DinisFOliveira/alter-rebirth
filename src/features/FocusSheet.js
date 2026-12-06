import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from './components';
import { BREAK_MIN, FOCUS_MIN } from './life';
import { FOCUS_XP } from './progression';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixelBold } from './theme';

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A 25/5 focus timer, only when you want it. Each finished block gives XP. */
export default function FocusSheet({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <FocusBody onClose={onClose} /> : null}
    </Modal>
  );
}

function FocusBody({ onClose }) {
  const { state, startTimer, stopTimer, finishTimer } = useStore();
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
    startTimer(mode, mode === 'focus' ? FOCUS_MIN : BREAK_MIN);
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
        <Text style={styles.time} accessibilityLiveRegion="polite" accessibilityLabel={timer ? `${clock(left)} left` : `${FOCUS_MIN} minutes`}>
          {timer ? clock(left) : `${FOCUS_MIN}:00`}
        </Text>
        {timer ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(100, (1 - left / total) * 100)}%`, backgroundColor: focus ? colors.accent : colors.accent2 }]} />
          </View>
        ) : null}
        <Text style={styles.hint}>
          {timer
            ? focus
              ? 'Phone face down. One task only. You can leave the app: it keeps counting and tells you when it ends.'
              : 'Stand up, drink water, look out of a window.'
            : `${FOCUS_MIN} minutes on one thing, then ${BREAK_MIN} off. Each finished block gives +${FOCUS_XP} XP.`}
        </Text>

        {timer ? (
          <Button label={focus ? 'Stop (this block won’t count)' : 'Skip the break'} outline color={colors.muted} onPress={stopTimer} style={styles.btn} />
        ) : (
          <>
            <Button label={`Start ${FOCUS_MIN} min focus`} onPress={() => start('focus')} style={styles.btn} />
            {blocks > 0 ? <Button label={`${BREAK_MIN} min break`} outline color={colors.accent2} onPress={() => start('break')} style={{ marginTop: 10 }} /> : null}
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
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 16 },
  btn: { marginTop: 24 },
  count: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 18 },
});
