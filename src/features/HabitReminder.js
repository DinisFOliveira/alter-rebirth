import React, { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { askToNotify } from './askToNotify';
import { Segments } from './components';
import { dayKey, shiftDay } from './dates';
import { dayTitle } from './dayLine';
import { firstTime, wayOf, wayText } from './habitReminders';
import { useNow } from './now';
import { pauseOn } from './pauses';
import { supported } from './reminders';
import { autoNote } from './remindersConfig';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num } from './theme';
import Wheel from './Wheel';

const WAYS = [['off', 'Off'], ['auto', 'Automatic'], ['time', 'At a time']];
const two = (n) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

/** When a habit reminds you of itself (see habitReminders.js). A tap opens the choice under it. */
export function ReminderRow({ habit }) {
  const { state, setPref } = useStore();
  const [open, setOpen] = useState(false);
  const way = wayOf(state, habit);
  const kind = WAYS.some(([key]) => key === way) ? way : 'time';
  const set = (next) => setPref('nudges', { ...state.prefs?.nudges, [habit.id]: next });
  const choose = async (next) => {
    if (next === kind) return;
    if (next !== 'off' && supported && !(await askToNotify().catch(() => true))) return;
    ease();
    set(next === 'time' ? firstTime(state, habit) : next);
  };
  const [hour, minute] = kind === 'time' ? way.split(':').map(Number) : [];
  return (
    <View>
      <Pressable
        onPress={() => {
          ease();
          setOpen(!open);
        }}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Reminder, ${wayText(way)}`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <Text style={[styles.text, { flex: 1 }]}>Reminder</Text>
        <Text style={[styles.text, styles.value]}>{wayText(way)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <View style={styles.choice}>
          <Segments options={WAYS} value={kind} onChange={choose} />
          {kind === 'auto' ? <Text style={styles.note}>{autoNote(state, habit)}</Text> : null}
          {kind === 'time' ? (
            <View style={styles.wheels}>
              <View style={{ flex: 1 }}>
                <Wheel values={HOURS} value={hour} textOf={two} onChange={(h) => set(`${two(h)}:${two(minute)}`)} label="Hour" />
              </View>
              <View style={{ flex: 1 }}>
                <Wheel values={MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)} value={minute} textOf={two} onChange={(m) => set(`${two(hour)}:${two(m)}`)} label="Minutes" />
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Turning a habit off for a week, or bringing it back. */
export function PauseRow({ habit }) {
  const { state, pauseHabit, resumeHabit } = useStore();
  const pause = pauseOn(state, habit.id, dayKey(useNow()));
  const press = (fn) => () => {
    Haptics.selectionAsync().catch(() => {});
    ease();
    fn(habit.id);
  };
  if (!pause) {
    return (
      <Pressable onPress={press(pauseHabit)} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
        <Text style={[styles.text, { flex: 1 }]}>Turn off for a week</Text>
        <Ionicons name="pause-circle-outline" size={20} color={colors.muted} />
      </Pressable>
    );
  }
  return (
    <View style={styles.off}>
      <Text style={styles.text}>Off. Back on {dayTitle(shiftDay(pause.to, 1))}</Text>
      <Text style={styles.note}>Until then it does not count, and its streak waits.</Text>
      <View style={styles.buttons}>
        <Pressable onPress={press(resumeHabit)} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.main, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>Turn it on</Text>
        </Pressable>
        <Pressable onPress={press(pauseHabit)} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}>
          <Text style={styles.buttonText}>One more week</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  text: { color: colors.text, fontSize: 17, fontWeight: '600' },
  value: { color: colors.accentText, ...num },
  choice: { paddingTop: 4, paddingBottom: 12, gap: 10 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  wheels: { flexDirection: 'row', gap: 8 },
  off: { marginVertical: 8, padding: 14, gap: 6, borderRadius: 16, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 6 },
  button: { flex: 1, minHeight: MIN_TAP, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  main: { backgroundColor: colors.accent, borderColor: colors.accent },
  buttonText: { color: colors.text, fontSize: 15, fontWeight: '700' },
}));
