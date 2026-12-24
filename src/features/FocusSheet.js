import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { wornStage } from './alter';
import { Button } from './components';
import { dayKey } from './dates';
import { focusText, figureOf, nextFigure, skyOf, timerShare, withLeft } from './focusRules';
import FocusScene from './FocusScene';
import FocusWeek from './FocusWeek';
import { FOCUS_PRESETS, FOCUS_RANGE, breakMinutes, focusMinutes, focusTimeOn } from './life';
import { useNow } from './now';
import { focusXp } from './progression';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, numBold } from './theme';

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The time while a timer runs, once a second and right on the second. Without one there is nothing to count. */
function useTick(endsAt) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return undefined;
    let next;
    const tick = () => {
      const now = Date.now();
      setNowMs(now);
      const left = endsAt - now;
      if (left > 0) next = setTimeout(tick, (left % 1000) + 20);
    };
    next = setTimeout(tick, 0);
    return () => clearTimeout(next);
  }, [endsAt]);
  return nowMs;
}

/**
 * A focus timer (25 minutes unless you pick another length), then a break. Each block draws a figure of stars while it
 * runs, and gives XP when it is finished. Below: the week's sky with everything drawn so far.
 */
export default function FocusSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <FocusBody onClose={onClose} />
    </PageSheet>
  );
}

const HEADER = MIN_TAP + 12;

export function FocusBody({ onClose }) {
  const { state, startTimer, stopTimer, finishTimer, setPref } = useStore();
  const { width: screen, height: tall } = useWindowDimensions();
  const scroll = useRef(null);
  const [room, setRoom] = useState({ width: screen, height: tall * 0.86 }); // what the sheet has to show
  const focusMin = focusMinutes(state);
  const breakMin = breakMinutes(focusMin);
  const timer = state.timer;
  const nowMs = useTick(timer?.endsAt);
  const left = timer ? timer.endsAt - nowMs : 0;
  const focus = timer?.mode === 'focus';
  const today = dayKey(useNow());
  const blocks = state.focus?.[today] || 0;
  const xp = focusXp(state, today);
  // A block finished since the last start: say so, and offer the break first.
  const [before, setBefore] = useState({ blocks, xp });
  const [early, setEarly] = useState(false); // the last one was left early, with something drawn
  const finished = !timer && blocks > before.blocks;

  const setLength = (m) => {
    Haptics.selectionAsync().catch(() => {});
    setPref('focusMin', Math.max(FOCUS_RANGE.min, Math.min(FOCUS_RANGE.max, m)));
  };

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
    setBefore({ blocks, xp });
    setEarly(false);
    scroll.current?.scrollTo?.({ y: 0, animated: false });
    startTimer(mode, mode === 'focus' ? focusMin : breakMin);
  };
  const stop = () => {
    setEarly(focus && !!withLeft(state, timer, Date.now()).focusLeft);
    stopTimer();
  };

  // A break, or the moment after a block, shows the last figure it finished.
  const sky = skyOf(state, today);
  const last = sky.map((p) => p.share).lastIndexOf(1);
  const figure = focus ? nextFigure(state, dayKey(new Date(timer.endsAt))) : last >= 0 ? figureOf(today, last) : null;
  // In steps of a thousandth, so the drawing changes every few seconds and not with every tick.
  const share = focus ? Math.floor(timerShare(timer, nowMs) * 1000) / 1000 : 1;
  const scene = !!timer || finished;
  // Shorter once it's done, so the week peeks in below; the drawing keeps its size and place.
  const height = Math.max(480, room.height - HEADER);
  const shown = timer ? height : height - 70;
  const hours = finished ? state.prefs?.focusParty : null;

  return (
    <SheetScroll
      ref={scroll}
      header={<SheetTitle onClose={onClose}>Focus</SheetTitle>}
      headerStyle={{ backgroundColor: colors.bg }}
      scrollEnabled={!timer}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w > 0 && h > 0) setRoom({ width: w, height: h });
      }}
    >
      {scene ? (
        <View style={{ height: shown, overflow: 'hidden' }}>
          <FocusScene key={figure?.name || 'none'} figure={figure} share={share} running={!!timer} width={room.width} height={height} stage={wornStage(state, state.seenStage || 0)} />
          <View style={styles.under}>
            {timer ? (
              <>
                <Text style={[styles.time, { fontSize: Math.min(76, height * 0.108) }]} maxFontSizeMultiplier={1.2} accessibilityRole="timer" accessibilityLabel={`${clock(left)} left${focus ? `, ${Math.floor(share * 100)}% drawn` : ' of the break'}`}>
                  {clock(left)}
                </Text>
                <Text style={styles.hint}>{focus ? 'Phone face down, one task only. It keeps counting if you leave the app.' : 'Stand up, drink water, look out of a window.'}</Text>
                <Button label={focus ? 'Stop here' : 'Skip the break'} outline color="#AEB6DD" onPress={stop} style={styles.btn} />
              </>
            ) : (
              <>
                <Text style={styles.name} accessibilityRole="header" accessibilityLiveRegion="polite">
                  {figure?.name}
                </Text>
                <Text style={styles.hint}>
                  {hours ? `${hours} hours of focus. That moon is full.` : `${focusText(focusTimeOn(state, today))} today${xp > before.xp ? ` · +${xp - before.xp} XP` : ''}`}
                </Text>
                <Button label={`Take a ${breakMin} min break`} color={colors.accent2} onPress={() => start('break')} style={styles.btn} />
                <Button label={`Another ${focusMin} min`} outline color="#AEB6DD" onPress={() => start('focus')} style={{ marginTop: 10 }} />
              </>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.pick}>
          {/* − and + change the length by 5 minutes, the chips jump to common ones. */}
          <View style={styles.stepRow}>
            <Step icon="remove" label={`Shorter, ${FOCUS_RANGE.step} minutes less`} off={focusMin <= FOCUS_RANGE.min} onPress={() => setLength(focusMin - FOCUS_RANGE.step)} />
            <Text style={styles.length} maxFontSizeMultiplier={1.2} accessibilityLabel={`Focus length: ${focusMin} minutes`}>
              {focusMin}
              <Text style={styles.unit}> min</Text>
            </Text>
            <Step icon="add" label={`Longer, ${FOCUS_RANGE.step} minutes more`} off={focusMin >= FOCUS_RANGE.max} onPress={() => setLength(focusMin + FOCUS_RANGE.step)} />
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
          <Button label="Start focus" onPress={() => start('focus')} style={{ marginTop: 20 }} />
          {blocks > 0 ? <Button label={`${breakMin} min break`} outline color={colors.accent2} onPress={() => start('break')} style={{ marginTop: 10 }} /> : null}
          {early ? <Text style={styles.early}>What you drew stays in your sky.</Text> : null}
        </View>
      )}
      {timer ? null : (
        <View style={styles.week}>
          <FocusWeek today={today} />
        </View>
      )}
    </SheetScroll>
  );
}

function Step({ icon, label, off, onPress }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} style={[styles.stepBtn, off && { opacity: 0.3 }]}>
      <Ionicons name={icon} size={26} color={colors.text} />
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  under: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 34 },
  time: { textAlign: 'center', color: colors.text, ...numBold },
  name: { textAlign: 'center', color: colors.text, fontSize: 28, fontWeight: '800' },
  hint: { color: '#AEB6DD', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  btn: { marginTop: 20 },
  pick: { paddingHorizontal: 20, paddingTop: 22 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  length: { color: colors.text, fontSize: 60, minWidth: 170, textAlign: 'center', ...numBold },
  unit: { color: colors.muted, fontSize: 20 },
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
  presets: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 },
  preset: { minWidth: MIN_TAP, minHeight: MIN_TAP, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  presetOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  presetText: { color: colors.muted, fontSize: 15, ...numBold },
  early: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 14 },
  week: { padding: 20, paddingBottom: 40 },
}));
