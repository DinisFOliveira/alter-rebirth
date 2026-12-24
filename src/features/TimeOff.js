import React from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { shiftDay } from './dates';
import { shortDate } from './plan';
import { coreFor } from './program';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { MAX_TIME_OFF, TIME_OFF, timeOffNow } from './wellbeing';

/** What being off means. In exams it names the few habits that still count, as they are on its first day or today. */
export function timeOffText(state, off, today) {
  if (off.why !== 'exams') return off.why === 'ill' ? 'Nothing can be lost. Get well first.' : 'Nothing can be lost. Habits still give XP.';
  const ids = coreFor(state, off.from > today ? off.from : today);
  const names = state.habits.filter((h) => ids.includes(h.id)).map((h) => h.name);
  if (!names.length) return 'Nothing can be lost.';
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `Only ${list} ${names.length > 1 ? 'decide' : 'decides'} the day.`;
}

/** A day, moved one at a time. `min` and `max` are the furthest it goes. */
function DayStepper({ label, day, today, min, max, onChange }) {
  const name = !day ? 'No end' : day === today ? 'Today' : shortDate(day);
  const button = (n, sign, word) => {
    const next = shiftDay(day || today, n);
    const off = next < min || next > max;
    return (
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onChange(next);
        }}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={`${label} one day ${word}`}
        style={styles.step}
      >
        <Text style={[styles.stepText, off && { color: colors.border }]}>{sign}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.stepper}>
      <Text style={styles.small}>{label}</Text>
      <View style={[styles.row, { alignSelf: 'stretch' }]}>
        {button(-1, '−', 'earlier')}
        <Text style={styles.day} accessibilityLabel={`${label} ${name}`}>
          {name}
        </Text>
        {button(1, '+', 'later')}
      </View>
    </View>
  );
}

/** Time off in Settings: say why and it starts today; from when and until when can be moved, and it ends by itself. */
export default function TimeOff({ today }) {
  const { state, setTimeOff, endTimeOff } = useStore();
  const off = timeOffNow(state, today);
  const begun = off && off.from < today;
  const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  const pick = ({ key, days }) => {
    if (off?.why === key) return;
    Haptics.selectionAsync().catch(() => {});
    ease();
    const from = off && !begun ? off.from : today;
    // Already in it, another reason keeps the end you chose.
    setTimeOff({ from, to: begun && off.to ? off.to : shiftDay(from, days - 1), why: key }, today);
  };
  return (
    <View>
      <Text style={styles.label}>🏖️ Time off</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Time off">
        {TIME_OFF.map((t) => {
          const on = off?.why === t.key;
          return (
            <Pressable key={t.key} onPress={() => pick(t)} accessibilityRole="radio" aria-checked={on} accessibilityLabel={t.name} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && { color: colors.text }]}>
                {t.icon} {t.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {off ? (
        <>
          <View style={[styles.row, { gap: 10, marginTop: 10 }]}>
            {begun ? null : (
              <DayStepper
                label="From"
                day={off.from}
                today={today}
                min={today}
                max={shiftDay(today, 365)}
                onChange={(from) => setTimeOff({ ...off, from, to: from > off.to ? from : off.to }, today)}
              />
            )}
            <DayStepper
              label="Until"
              day={off.to}
              today={today}
              min={begun ? today : off.from}
              max={shiftDay(begun ? today : off.from, MAX_TIME_OFF - 1)}
              onChange={(to) => setTimeOff({ ...off, to }, today)}
            />
          </View>
          <View style={[styles.row, { gap: 12, marginTop: 6 }]}>
            <Text style={[styles.small, { flex: 1 }]}>{timeOffText(state, off, today)}</Text>
            <Pressable
              onPress={() => {
                ease();
                endTimeOff(today);
              }}
              accessibilityRole="button"
              accessibilityLabel={off.from > today ? 'Cancel this time off' : 'End this time off now'}
              style={styles.end}
            >
              <Text style={styles.link}>{off.from > today ? 'Cancel' : 'End now'}</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  stepper: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 14, paddingTop: 8, alignItems: 'center' },
  step: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.accentText, fontSize: 24, fontWeight: '700' },
  day: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  end: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
}));
