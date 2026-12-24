import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Card } from './components';
import { connectHealth, disconnectHealth, useHealth } from './health';
import { whenCame } from './healthData';
import { useNow } from './now';
import { accentStyles, colors, MIN_TAP, num } from './theme';

const KINDS = [
  ['sleep', 'Sleep'],
  ['steps', 'Steps'],
  ['workout', 'Workouts'],
  ['weight', 'Weight'],
  ['water', 'Water'],
  ['fat', 'Body fat'],
  ['mindful', 'Mindfulness'],
  ['daylight', 'Daylight'],
];
const SAVED = { food: 'food', water: 'water', weight: 'weigh-ins', workout: 'workouts', mood: 'mood' };

/** "body fat, mindfulness and daylight" */
const list = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]);

/** Settings: connect the app to Apple Health, and what has come in, so you can see that it works. */
export default function HealthCard() {
  const { on, lastSync, error, last, denied } = useHealth();
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(null);

  const toggle = async (v) => {
    setFailed(null);
    setBusy(true);
    try {
      await (v ? connectHealth() : disconnectHealth());
    } catch (e) {
      setFailed(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const problem = failed || (on ? error : null);
  const came = KINDS.filter(([kind]) => last[kind]);
  const missing = KINDS.filter(([kind]) => !last[kind]).map(([, label]) => label.toLowerCase());
  return (
    <Card>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>❤️ Connect to Health</Text>
          {on && !problem ? <Text style={styles.small}>{lastSync ? `Checked ${whenCame(lastSync, now)}` : 'Reading…'}</Text> : null}
        </View>
        {busy ? <ActivityIndicator color={colors.muted} /> : null}
        <Switch value={on} disabled={busy} onValueChange={toggle} trackColor={{ true: colors.accent }} accessibilityLabel="Connect to Health" />
      </View>
      {problem ? <Text style={[styles.small, { color: colors.fire }]}>{problem}</Text> : null}
      {on ? null : (
        <Text style={styles.small}>Your nights, steps, workouts, weight and water come in by themselves and tick their habits. What you log here is saved there.</Text>
      )}
      {on && lastSync ? (
        <>
          <View style={styles.list}>
            {came.map(([kind, label]) => (
              <View key={kind} style={styles.kind} accessible accessibilityLabel={`${label}: ${last[kind].text}, ${whenCame(last[kind].at, now)}`}>
                <Text style={styles.name}>{label}</Text>
                <Text style={styles.value}>{last[kind].text}</Text>
                <Text style={styles.when}>{whenCame(last[kind].at, now)}</Text>
              </View>
            ))}
          </View>
          {missing.length ? <Text style={styles.small}>Nothing yet: {list(missing)}.</Text> : null}
          {denied.length ? <Text style={styles.small}>Health is not taking your {list(denied.map((kind) => SAVED[kind]))}.</Text> : null}
          {missing.length || denied.length ? (
            <Pressable onPress={() => Linking.openURL('x-apple-health://').catch(() => {})} accessibilityRole="link" style={styles.link}>
              <Text style={styles.linkText}>Allowed? In Health: your picture › Apps</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  list: { marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 6 },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  name: { flex: 1, color: colors.text, fontSize: 14 },
  value: { color: colors.text, fontSize: 14, fontWeight: '600', ...num },
  when: { width: 74, textAlign: 'right', color: colors.muted, fontSize: 13, ...num },
  link: { minHeight: MIN_TAP, justifyContent: 'center' },
  linkText: { color: colors.accentText, fontSize: 13, lineHeight: 18, fontWeight: '600' },
}));
