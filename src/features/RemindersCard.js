import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Card } from './components';
import { REMINDERS, ensurePermission, shiftTime, supported, syncReminders, timeOf } from './reminders';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

function Stepper({ label, onPress, a11y }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.step, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

/** Daily reminders for the plan: weigh-in, gym, food, review and bedtime. */
export default function RemindersCard() {
  const { state, setReminders } = useStore();
  const settings = state.reminders;

  const apply = (next) => {
    setReminders(next);
    syncReminders(next, state).catch(() => {});
  };

  const toggleAll = async (on) => {
    if (on) {
      const ok = await ensurePermission();
      if (!ok) {
        Alert.alert('Notifications are off', 'Allow notifications for Expo Go in Settings to get reminders.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
    }
    apply({ ...settings, on });
  };

  const setOne = (key, enabled) => {
    const off = { ...settings.off };
    if (enabled) delete off[key];
    else off[key] = true;
    apply({ ...settings, off });
  };

  const move = (key, minutes) =>
    apply({ ...settings, times: { ...settings.times, [key]: shiftTime(timeOf(settings, key), minutes) } });

  return (
    <Card>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Reminders</Text>
          <Text style={styles.muted}>
            {supported ? 'A nudge at the right moment, every day.' : 'Reminders work on the iPhone, not in the browser.'}
          </Text>
        </View>
        <Switch
          value={!!settings.on}
          onValueChange={toggleAll}
          disabled={!supported}
          trackColor={{ true: colors.accent }}
          accessibilityLabel="Daily reminders"
        />
      </View>

      {settings.on ? (
        <View style={{ marginTop: 6 }}>
          {[...REMINDERS, { key: 'inbody', label: 'InBody day (9:00)' }].map((r) => {
            const enabled = !settings.off?.[r.key];
            const time = r.time ? timeOf(settings, r.key) : null;
            return (
              <View key={r.key} style={styles.item}>
                <Switch
                  value={enabled}
                  onValueChange={(v) => setOne(r.key, v)}
                  trackColor={{ true: colors.accent }}
                  accessibilityLabel={`${r.label} reminder`}
                />
                <Text style={[styles.label, !enabled && { color: colors.muted }]}>{r.label}</Text>
                {time && enabled ? (
                  <View style={styles.time}>
                    <Stepper label="−" a11y={`${r.label} 15 minutes earlier`} onPress={() => move(r.key, -15)} />
                    <Text style={styles.timeText} accessibilityLabel={`at ${time}`}>
                      {time}
                    </Text>
                    <Stepper label="+" a11y={`${r.label} 15 minutes later`} onPress={() => move(r.key, 15)} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 6 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  time: { flexDirection: 'row', alignItems: 'center' },
  timeText: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'center' },
  step: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.accentText, fontSize: 22, fontWeight: '700' },
});
