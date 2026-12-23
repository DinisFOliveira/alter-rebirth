import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';
import { Card } from './components';
import { nowHHMM } from './clock';
import { dayKey } from './dates';
import { connectHealth, disconnectHealth, useHealth } from './health';
import { colors } from './theme';

/** Settings: connect the app to Apple Health. */
export default function HealthCard() {
  const { on, lastSync, error } = useHealth();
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

  const when = lastSync ? new Date(lastSync) : null;
  const status = when ? `Synced ${dayKey(when) === dayKey(new Date()) ? `at ${nowHHMM(when)}` : when.toLocaleDateString()}` : 'Syncing…';
  const problem = failed || (on ? error : null);
  return (
    <Card>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>❤️ Connect to Health</Text>
          {on && !problem ? <Text style={styles.small}>{status}</Text> : null}
        </View>
        {busy ? <ActivityIndicator color={colors.muted} /> : null}
        <Switch value={on} disabled={busy} onValueChange={toggle} trackColor={{ true: colors.accent }} accessibilityLabel="Connect to Health" />
      </View>
      <Text style={styles.small}>Reads weight, body fat, sleep, steps, water, Apple Watch workouts, mindfulness and daylight, and ticks the habits they complete. Saves your food, weigh-ins, workouts and mood.</Text>
      {problem ? <Text style={[styles.small, { color: colors.fire }]}>{problem}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
});
