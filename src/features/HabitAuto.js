import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo';
import { Button } from './components';
import GoalFirst from './GoalFirst';
import { useHealth } from './health';
import { goalOf, goalText, isAvoiding, kindOf } from './habitGoals';
import { minuteGoal } from './healthData';
import { HAS_SHORTCUTS } from './phone';
import { howItTicks, needsGoal } from './selfTicks';
import { NEW_SHORTCUTS, OPEN_LABEL, openShortcuts } from './shortcutsApp';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, pixelBold } from './theme';

// Expo Go and the browser don't have it, and there Shortcuts has no actions of ours either.
const installed = !!requireOptionalNativeModule('AlterShortcuts');

const TRIGGERS = 'NFC for a tag you touch, Alarm for when you stop it, Arrive for a place';
const stepsFor = (name) =>
  NEW_SHORTCUTS
    ? [
        'Tap New shortcut below. If it asks what it should do, tap Edit at the top.',
        `Tap Automation and pick what ticks it: ${TRIGGERS}.`,
        `In the search at the bottom type habit, tap Habit done, and pick ${name} in it.`,
        'Tap ⓘ, open Privacy and turn on Allow Running When Locked.',
      ]
    : [`In Shortcuts, open Automation and tap ＋. Pick what ticks it: ${TRIGGERS}.`, 'Choose Run Immediately, tap Next and then New Blank Automation.', `Add the action Habit done from Alter Rebirth and pick ${name}.`];

/** On a habit's page: what ticks it for you, or how to have something do it. */
export default function HabitAuto({ habit, onClose }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const { on } = useHealth();
  const kind = kindOf(habit);
  const mine = kind === 'sleep' ? `after a night of ${goalText(goalOf(state, habit))} or more` : howItTicks(habit.name);
  // Neither Apple Health nor Shortcuts exists on Android.
  const counted = HAS_SHORTCUTS && !mine && (kind || minuteGoal(habit));
  const how = mine || (counted ? 'when Apple Health counts it' : null);
  if (how) {
    return (
      <>
        <View style={styles.row} accessible>
          <Ionicons name="flash" size={18} color={colors.gold} />
          <Text style={styles.text}>
            Ticks itself {how}.{counted && !on ? ' Connect Apple Health in Settings.' : ''}
          </Text>
        </View>
        {needsGoal(habit.name) && !state.nutrition?.goal ? <GoalFirst onClose={onClose} /> : null}
      </>
    );
  }
  // "No fast food" has no place to stick a tag on.
  if (isAvoiding(habit) || !HAS_SHORTCUTS) return null;
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.6 }]}>
        <Ionicons name="flash-outline" size={18} color={colors.accentText} />
        <Text style={styles.toggleText}>Tick it without opening the app</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <>
          <Text style={styles.small}>An NFC tag costs cents. Stick it where you do this, touch it with the iPhone, and it’s ticked.</Text>
          {stepsFor(habit.name).map((text, i) => (
            <View key={text} style={styles.step}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.text}>{text}</Text>
            </View>
          ))}
          {installed ? (
            <Button label={OPEN_LABEL} outline color={colors.accentText} onPress={openShortcuts} style={{ marginTop: 14 }} />
          ) : (
            <Text style={styles.small}>This part needs the installed iPhone app.</Text>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: MIN_TAP },
  text: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP },
  toggleText: { flex: 1, color: colors.accentText, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  step: { flexDirection: 'row', gap: 12, marginTop: 14 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
}));
