import React, { useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { requireOptionalNativeModule } from 'expo';
import { Button, Card } from './components';
import { ensurePermission } from './reminders';
import { MIN_TAP, accentStyles, colors, pixelBold } from './theme';

// Expo Go and the browser don't have it, and there Shortcuts has no actions of ours either.
const installed = !!requireOptionalNativeModule('AlterShortcuts');

// Since iOS 27 an automation is part of a shortcut.
const STEPS =
  parseInt(String(Platform.Version), 10) < 27
    ? [
        'In Shortcuts, open Automation and tap ＋. Choose Apple Watch Workout.',
        'Pick Traditional Strength Training, only when it starts, and Run Immediately.',
        'Add the action Workout started from Alter Rebirth.',
      ]
    : [
        'In Shortcuts, make a new shortcut. Tap Automation, then Apple Watch Workout.',
        'Pick Traditional Strength Training, only when it starts.',
        'Add the action Workout started from Alter Rebirth.',
        'In the shortcut’s settings, open Privacy and turn on Allow Running When Locked.',
      ];

/** Training with Apple's Workout app on the watch and the weights here: what happens by itself, and how to set up the rest. */
export default function WatchTrain() {
  const [open, setOpen] = useState(false);
  const toggle = () => {
    // The start comes as a notification that opens the workout.
    if (!open && installed) ensurePermission().catch(() => {});
    setOpen(!open);
  };
  return (
    <Card>
      <View style={styles.head}>
        <Ionicons name="watch-outline" size={22} color={colors.accentText} />
        <Text style={styles.label}>Train with your Apple Watch</Text>
      </View>
      <Text style={styles.small}>
        Start Strength Training on the watch and type your weights here. When you end it, the time, calories and heart rate come in, and the
        workout finishes once every set is ticked.
      </Text>
      <Pressable onPress={toggle} accessibilityRole="button" aria-expanded={open} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.6 }]}>
        <Text style={styles.toggleText}>Open it here when it starts</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <>
          <Text style={styles.small}>Set it up once, in about a minute. The next workout of your program opens, and a tap on the notification takes you there.</Text>
          {STEPS.map((text, i) => (
            <View key={text} style={styles.step}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{text}</Text>
            </View>
          ))}
          <Text style={styles.small}>Shortcuts misses one now and then. Then tap Start here: the watch’s numbers come in all the same.</Text>
          {installed ? (
            <Button label="Open Shortcuts" outline color={colors.accentText} onPress={() => Linking.openURL('shortcuts://').catch(() => {})} style={{ marginTop: 14 }} />
          ) : (
            <Text style={styles.small}>This part needs the installed iPhone app.</Text>
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: MIN_TAP, marginTop: 6, marginBottom: -6 },
  toggleText: { flex: 1, color: colors.accentText, fontSize: 15, fontWeight: '600' },
  step: { flexDirection: 'row', gap: 12, marginTop: 14 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
}));
