import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from './components';
import { GuidePicker } from './CoachCard';
import { alterCalled } from './guide';
import { QUICK_DAYS, QUICK_GOALS } from './quickPlan';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

/** Three questions and the app is set up: a few habits, a workout program and how your alter treats you. */
export default function QuickStart({ visible, onClose }) {
  const { state, quickStart } = useStore();
  const [goal, setGoal] = useState(null);
  const [days, setDays] = useState(null);
  const [guide, setGuide] = useState(null);
  const ready = goal && days != null && guide;
  const pick = (set) => (value) => {
    Haptics.selectionAsync().catch(() => {});
    set(value);
  };
  const start = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
    quickStart({ goal, days, guide });
  };
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <SheetScroll header={<SheetTitle onClose={onClose}>Three questions</SheetTitle>} contentStyle={styles.body}>
        <Text style={styles.ask}>What do you want most?</Text>
        <Chips options={QUICK_GOALS.map(({ key, label }) => [key, label])} value={goal} onPick={pick(setGoal)} wide />
        <Text style={styles.ask}>How many workouts a week can you really do?</Text>
        <Chips options={QUICK_DAYS.map((n) => [n, String(n)])} value={days} onPick={pick(setDays)} />
        <Text style={styles.ask}>How should {alterCalled(state)} treat you?</Text>
        <GuidePicker value={guide} onPick={setGuide} />
        <Button label="Start" onPress={start} disabled={!ready} style={{ marginTop: 26 }} />
        <Text style={styles.note}>You can change all of it later.</Text>
      </SheetScroll>
    </PageSheet>
  );
}

function Chips({ options, value, onPick, wide }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          onPress={() => onPick(key)}
          accessibilityRole="radio"
          aria-checked={value === key}
          accessibilityLabel={label}
          style={({ pressed }) => [styles.chip, wide ? styles.wide : styles.narrow, value === key && styles.on, pressed && { opacity: 0.7 }]}
        >
          <Text style={[styles.chipText, value === key && { color: '#FFFFFF' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = accentStyles(() => ({
  body: { padding: 20, paddingTop: 4 },
  ask: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 22, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TAP, minWidth: MIN_TAP + 6, borderRadius: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  wide: { width: '100%', alignItems: 'flex-start' },
  narrow: { flex: 1, minWidth: MIN_TAP, paddingHorizontal: 4 }, // six fit on one line of every iPhone
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 12 },
}));
