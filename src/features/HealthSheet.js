import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, PageSheet } from './components';
import { dayKey } from './dates';
import { connectHealth, disconnectHealth, healthAvailable, syncHealth, useHealth } from './health';
import { lastSaved, whenCame } from './healthData';
import { dayName } from './moneyUi';
import { useNow } from './now';
import { ANDROID, HEALTH } from './phone';
import { SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, pixel } from './theme';
import WatchTrain from './WatchTrain';
import Toggle from './Toggle';

// In Expo Go and in the browser there is no Health: with the made-up data the page still shows, with made-up readings.
const sample = __DEV__ ? require('./healthSample').healthSample : null;

/** What comes in, and what the app does with it. */
const READS = [
  ['sleep', 'Sleep', 'Fills in your nights'],
  ['steps', 'Steps', 'Ticks your steps habit'],
  ['workout', 'Workouts', 'Ticks gym or cardio, and goes into Exercise'],
  ['weight', 'Weight', 'Becomes your weigh-in'],
  ['water', 'Water', 'Adds to what you log here'],
  ['fat', 'Body fat', 'Goes into your plan'],
  ['mindful', 'Mindfulness', 'Ticks meditation'],
  ['daylight', 'Daylight', 'Ticks time outside'],
].filter(([kind]) => !ANDROID || !['mindful', 'daylight'].includes(kind)); // Health Connect has no place for these
/** What goes out: what you log here. Android's only reads. */
const WRITES = ANDROID ? [] : [
  ['food', 'Food', 'Calories, protein, carbs and fat of the day'],
  ['water', 'Water', 'What you log here'],
  ['weight', 'Weight', 'The weigh-ins you type'],
  ['workout', 'Workouts', 'The ones you finish here'],
  ['mood', 'Mood', 'From your review of the day'],
];

const IN_ANDROID = 34; // Android 14 has it built in
const STORE = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

const openHealth = async () => {
  if (!ANDROID) return Linking.openURL('x-apple-health://');
  // Part of the phone since Android 14, an app of its own before.
  return Linking.sendIntent('android.health.connect.action.HEALTH_HOME_SETTINGS').catch(() => Linking.sendIntent('androidx.health.ACTION_HEALTH_CONNECT_SETTINGS'));
};

/** Settings: one row that says what the connection does, and opens its page. Nothing where there is no Health. */
export default function HealthRow() {
  const { state } = useStore();
  const { on, error } = useHealth();
  const [open, setOpen] = useState(false);
  const demo = !!sample && !!state.demo && !healthAvailable();
  if (!demo && !healthAvailable()) return ANDROID && Platform.Version < IN_ANDROID ? <GetHealth /> : null;
  return (
    <>
      <Text style={styles.section}>{HEALTH.toUpperCase()}</Text>
      <Card>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Sync with Health, ${on ? 'on' : 'off'}`} style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]}>
          <Ionicons name="heart" size={22} color={colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Sync with Health</Text>
            <Text style={[styles.small, on && error && { color: colors.fire }]}>
              {on && error ? 'Something is wrong. Tap to see it.' : ANDROID ? 'Sleep, steps, weight, water and workouts come in' : 'Sleep, steps, weight and water in. Food, workouts and mood out.'}
            </Text>
          </View>
          <Text style={styles.value}>{on || demo ? 'On' : 'Off'}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </Card>
      <PageSheet visible={open} onClose={() => setOpen(false)}>
        <HealthPage demo={demo} onClose={() => setOpen(false)} />
      </PageSheet>
    </>
  );
}

/** On an older Android it is a free app of Google's, which brings together what the watch and the other apps measure. */
function GetHealth() {
  return (
    <>
      <Text style={styles.section}>{HEALTH.toUpperCase()}</Text>
      <Card>
        <Pressable onPress={() => Linking.openURL(STORE).catch(() => {})} accessibilityRole="link" style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]}>
          <Ionicons name="heart" size={22} color={colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Get {HEALTH}</Text>
            <Text style={styles.small}>Free, from Google. With it your steps, sleep and workouts come in by themselves.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </Card>
    </>
  );
}

/** The page: on or off, when it last looked, and each thing it reads and saves, so you can see that it works. */
function HealthPage({ demo, onClose }) {
  const { state, importHealth } = useStore();
  const real = useHealth();
  const now = useNow();
  const [fake, setFake] = useState(() => (demo ? sample(now) : null));
  const { on, lastSync, error, last, denied, sent, unread = [] } = fake || real;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(null);

  const work = async (job) => {
    setFailed(null);
    setBusy(true);
    try {
      await job();
    } catch (e) {
      setFailed(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };
  const toggle = (v) => (fake ? setFake({ ...fake, on: v }) : work(() => (v ? connectHealth() : disconnectHealth())));
  // Made-up data never goes to anybody's Health.
  const syncNow = () => (fake ? setFake({ ...fake, lastSync: now.getTime() }) : state.demo ? null : work(() => syncHealth(state, importHealth)));

  const problem = failed || (on ? error : null);
  const empty = on && lastSync && READS.some(([kind]) => !last[kind]);
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{HEALTH}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <Card>
        <View style={styles.row}>
          <Ionicons name="heart" size={22} color={colors.danger} />
          <Text style={[styles.label, { flex: 1 }]}>Sync with Health</Text>
          <Toggle value={on} disabled={busy} onValueChange={toggle} accessibilityLabel="Sync with Health" />
        </View>
        {on ? (
          <Pressable onPress={syncNow} disabled={busy} accessibilityRole="button" accessibilityLabel={`Sync now. ${lastSync ? `Last time ${whenCame(lastSync, now)}` : ''}`} style={({ pressed }) => [styles.row, styles.line, pressed && { opacity: 0.6 }]}>
            <Text style={[styles.label, styles.action]}>Sync now</Text>
            {busy ? <ActivityIndicator color={colors.muted} /> : <Text style={styles.when}>{lastSync ? whenCame(lastSync, now) : 'Reading…'}</Text>}
          </Pressable>
        ) : null}
        {problem ? <Text style={[styles.small, { color: colors.fire }]}>{problem}</Text> : null}
      </Card>
      <Text style={styles.note}>It syncs by itself every time you open the app. What it reads is sent to nobody.</Text>

      {ANDROID ? null : <WatchTrain />}

      <Text style={styles.section}>READS</Text>
      <Card>
        {READS.map(([kind, label, does], i) => {
          const came = on ? last[kind] : null;
          const bad = on && unread.includes(kind);
          return (
            <Kind key={kind} first={!i} label={label} does={does} value={came?.text} when={bad ? 'Could not be read' : came ? whenCame(came.at, now) : on && lastSync ? 'Nothing yet' : null} bad={bad} />
          );
        })}
      </Card>

      {WRITES.length ? (
        <>
          <Text style={styles.section}>WRITES</Text>
          <Card>
            {WRITES.map(([kind, label, does], i) => {
              const day = on ? lastSaved(sent[kind]) : null;
              const no = on && denied.includes(kind);
              return <Kind key={kind} first={!i} label={label} does={does} when={no ? 'Not allowed' : day ? dayName(day, dayKey(now)) : null} bad={no} />;
            })}
          </Card>
        </>
      ) : null}

      <Card>
        <Pressable onPress={() => openHealth().catch(() => {})} accessibilityRole="link" style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]}>
          <Text style={[styles.label, { flex: 1 }]}>Open {ANDROID ? HEALTH : 'Health'}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </Card>
      <Text style={styles.note}>
        {empty || (on && denied.length) ? 'Something missing? ' : ''}
        {ANDROID
          ? 'The app of your watch, or Google Fit, has to share it with Health Connect. There you also choose what comes here.'
          : `You choose what it may read and save in Health: your picture › Apps › Alter Rebirth.${on && lastSync && !last.workout ? ' For the workouts of your watch, turn on Workouts and Active Energy there.' : ''}`}
      </Text>
    </SheetScroll>
  );
}

/** One thing it reads or saves: what it does, the newest value and when. */
function Kind({ first, label, does, value = null, when, bad = false }) {
  return (
    <View style={[styles.kind, !first && styles.line]} accessible accessibilityLabel={[label, does, value, when].filter(Boolean).join(', ')}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.does}>{does}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {value ? <Text style={styles.value}>{value}</Text> : null}
        {when ? <Text style={[styles.when, bad && { color: colors.fire }]}>{when}</Text> : null}
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  body: { padding: 20, paddingBottom: 48 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 4 },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 12, paddingVertical: 8 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  action: { flex: 1, color: colors.accentText },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  does: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  value: { color: colors.text, fontSize: 15, fontWeight: '600', ...num },
  when: { color: colors.muted, fontSize: 13, lineHeight: 18, ...num },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: -4, marginBottom: 14, paddingHorizontal: 4 },
}));
