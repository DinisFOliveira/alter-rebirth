import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { Button, Card, ProgressBar } from './components';
import { dayKey } from './dates';
import { useNow } from './now';
import { ensurePermission } from './reminders';
import { LIMITS, ago, screenStatus } from './screenTime';
import { NEW_SHORTCUTS, OPEN_LABEL, openShortcuts } from './shortcutsApp';
import { useStore } from './store';
import { MIN_TAP, accentStyles, colors, numBold, pixelBold } from './theme';

// Expo Go and the browser don't have it, and there Shortcuts has no actions of ours either.
const installed = !!requireOptionalNativeModule('AlterShortcuts');

// An automation says which app it was since iOS 27; before, each app needs one of its own.
const STEPS =
  !NEW_SHORTCUTS
    ? [
        'In Shortcuts, open Automation and tap ＋. Choose App, pick one app, then Is Opened and Run Immediately.',
        'Add the action App opened from Alter Rebirth and type the name of the app in it. Do this for each app.',
        'Make one last automation with all of them: Is Closed, Run Immediately, and the action App closed.',
        'Open one of them for a moment and come back: it shows up here.',
      ]
    : [
        'Tap New shortcut below. If it asks what it should do, tap Edit at the top.',
        'Tap Automation, then App. Pick your apps and leave only Is Opened on.',
        'In the search at the bottom type app opened, and tap the one from Alter Rebirth. In its App field tap Select Variable, and the blue one under your automation.',
        'Make a second shortcut in the same way with Is Closed and the action App closed.',
        'Open one of them for a moment and come back: it shows up here.',
      ];

/** Minutes in the apps you want less of, against your limit, and how to make the iPhone count them (see screenTime.js). */
export default function ScreenTimeCard({ style }) {
  const { state, setScreenLimit } = useStore();
  const now = useNow();
  const { limit, used, over, apps, on, silent } = screenStatus(state, dayKey(now));
  const [open, setOpen] = useState(false);
  const showSetup = open || !on;
  const tint = over ? colors.fire : colors.accentText;

  const pick = (min) => {
    Haptics.selectionAsync().catch(() => {});
    setScreenLimit(min);
    // The warning at the limit is a notification.
    ensurePermission().catch(() => {});
  };

  return (
    <Card style={style}>
      <View style={styles.row}>
        <Text style={styles.title}>📱 Scrolling</Text>
        {on ? (
          <Text style={[styles.figure, { color: tint }]} accessibilityLabel={`${used} of ${limit} minutes today`}>
            {used}
            <Text style={styles.of}> / {limit} min</Text>
          </Text>
        ) : null}
      </View>
      {on ? (
        <>
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={used / limit} color={over ? colors.fire : colors.accent} />
          </View>
          {apps.map((app) => (
            <View key={app.name} style={styles.app} accessible>
              <Text style={styles.name} numberOfLines={1}>
                {app.name}
              </Text>
              <Text style={styles.ago}>{app.heard ? ago(app.heard, now.getTime()) : ''}</Text>
              <Text style={styles.min}>{app.min} min</Text>
            </View>
          ))}
          {silent ? <Text style={styles.small}>Nothing for days. If that was you, well done. If not, open one of them to check it still counts.</Text> : null}
        </>
      ) : (
        <Text style={styles.small}>Your iPhone can tell the app when you open TikTok, Instagram and the like, and warn you at your limit. Set it up once, in about 3 minutes.</Text>
      )}
      {installed ? null : <Text style={styles.small}>{state.demo ? 'Made-up minutes: counting needs the installed iPhone app.' : 'Counting needs the installed iPhone app.'}</Text>}
      {on ? (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open} style={styles.toggle}>
          <Text style={styles.toggleText}>{open ? 'Close' : 'Limit and apps'}</Text>
        </Pressable>
      ) : null}
      {showSetup ? (
        <>
          <Text style={styles.label}>Minutes a day, all together</Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Minutes a day">
            {LIMITS.map((min) => (
              <Pressable key={min} onPress={() => pick(min)} accessibilityRole="radio" aria-checked={limit === min} accessibilityLabel={`${min} minutes`} style={[styles.chip, limit === min && styles.chipOn]}>
                <Text style={[styles.chipText, limit === min && { color: colors.text }]}>{min}</Text>
              </Pressable>
            ))}
          </View>
          {STEPS.map((text, i) => (
            <View key={text} style={styles.step}>
              <View style={styles.num}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{text}</Text>
            </View>
          ))}
          <Text style={styles.small}>Want a harder stop? After App opened add If, and inside it Open App, Alter Rebirth. Past the limit you land here, now and then and not every time.</Text>
          {installed ? (
            <Button label={OPEN_LABEL} outline color={colors.accentText} onPress={openShortcuts} style={{ marginTop: 14 }} />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  figure: { fontSize: 24, ...numBold },
  of: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  app: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 10 },
  name: { flex: 1, color: colors.text, fontSize: 15 },
  ago: { color: colors.muted, fontSize: 13 },
  min: { minWidth: 58, textAlign: 'right', color: colors.text, fontSize: 15, ...numBold },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 12 },
  toggle: { minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 6, marginBottom: -10 },
  toggleText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: 15, ...numBold },
  step: { flexDirection: 'row', gap: 12, marginTop: 14 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
}));
