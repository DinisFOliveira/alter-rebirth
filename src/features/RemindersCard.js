import React, { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Card } from './components';
import { askToNotify } from './askToNotify';
import { HEALTH } from './phone';
import { REMINDERS, shiftTime, supported, timeOf } from './reminders';
import { habitOfReminder } from './habitReminders';
import QuietSheet from './QuietSheet';
import { EXTRA_REMINDERS, PUSHY, isSupport } from './remindersConfig';
import { useHealth } from './health';
import { NIGHT_SCREEN, scheduleGuess, usualSleep, withSchedule } from './sleep';
import HoldStep from './HoldStep';
import { TimeStepper } from './SleepCard';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num } from './theme';

function Stepper({ label, onPress, a11y }) {
  return (
    <HoldStep onStep={onPress} accessibilityLabel={a11y} style={({ pressed }) => [styles.step, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={styles.stepText}>{label}</Text>
    </HoldStep>
  );
}

/** Daily reminders for the plan: weigh-in, gym, food, review and bedtime. */
export default function RemindersCard() {
  const { state, setReminders } = useStore();
  const settings = state.reminders;
  const [choosing, setChoosing] = useState(false);
  const { on: health } = useHealth();
  const nightOn = !settings.nightOff && !!settings.schedule;

  // The app reschedules the reminders whenever the settings change (see index.tsx).
  const apply = (next) => setReminders(next);

  const toggleAll = async (on) => {
    if (on) {
      if (!(await askToNotify())) return;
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
          {supported ? null : <Text style={styles.muted}>Only on the phone</Text>}
        </View>
        <Switch
          value={!!settings.on}
          onValueChange={toggleAll}
          disabled={!supported}
          trackColor={{ true: colors.accent }}
          accessibilityLabel="Daily reminders"
        />
      </View>

      {NIGHT_SCREEN ? (
      <View style={[styles.item, { marginTop: 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Night mode</Text>
          <Text style={styles.muted}>A calm screen from your bedtime until an hour before you get up</Text>
        </View>
        <Switch
          value={nightOn}
          onValueChange={(v) =>
            apply(v ? withSchedule(settings, settings.schedule || scheduleGuess(state), settings.scheduleFrom === 'health') : { ...settings, nightOff: true })
          }
          trackColor={{ true: colors.accent }}
          accessibilityLabel="Night mode"
        />
      </View>
      ) : null}
      {NIGHT_SCREEN && nightOn ? (
        <View style={styles.sleep}>
          <TimeStepper label="Bedtime" value={settings.schedule.bed} onChange={(bed) => apply(withSchedule(settings, { ...settings.schedule, bed }))} />
          <TimeStepper label="Wake up" value={settings.schedule.wake} onChange={(wake) => apply(withSchedule(settings, { ...settings.schedule, wake }))} />
        </View>
      ) : null}
      {NIGHT_SCREEN && nightOn && health ? (
        <View style={[styles.item, { marginBottom: 6 }]}>
          <Switch
            value={settings.scheduleFrom === 'health'}
            onValueChange={(v) => apply(withSchedule(settings, (v && usualSleep(state)) || settings.schedule, v))}
            trackColor={{ true: colors.accent }}
            accessibilityLabel={`Follow my nights in ${HEALTH}`}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Follow {HEALTH}</Text>
            <Text style={styles.muted}>
              {settings.scheduleFrom === 'health' && !usualSleep(state)
                ? 'Needs 4 nights in the last two weeks. Until then it uses these times.'
                : 'Your usual times, from the nights of the last two weeks'}
            </Text>
          </View>
        </View>
      ) : null}

      {settings.on ? (
        <View style={{ marginTop: 6 }}>
          {/* The ones a habit of yours took over are on its own page. */}
          {[...REMINDERS, ...EXTRA_REMINDERS].filter((r) => !(isSupport(state) && PUSHY.includes(r.key)) && !habitOfReminder(state, r.key) && (r.key !== 'race' || state.board)).map((r) => {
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
                {r.key === 'habits' && enabled && state.program?.coreIds?.length ? (
                  <Pressable onPress={() => setChoosing(true)} accessibilityRole="button" style={({ pressed }) => [styles.choose, pressed && { opacity: 0.6 }]}>
                    <Text style={styles.chooseText}>Choose</Text>
                  </Pressable>
                ) : null}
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
      <QuietSheet visible={choosing} onClose={() => setChoosing(false)} />
    </Card>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 6 },
  sleep: { flexDirection: 'row', gap: 10, paddingBottom: 12 },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  label: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  time: { flexDirection: 'row', alignItems: 'center' },
  choose: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 8 },
  chooseText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  timeText: { color: colors.text, fontSize: 15, fontWeight: '700', ...num, minWidth: 48, textAlign: 'center' },
  step: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.accentText, fontSize: 22, fontWeight: '700' },
}));
