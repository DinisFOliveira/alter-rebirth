import React, { useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { PromptModal } from './components';
import { offersFor, pullOf } from './quitRules';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

/** Answers to pick from, one tap each. `on` is the one picked last time. */
export function Chips({ items, on, onPick }) {
  return (
    <View style={styles.chips}>
      {items.map(({ key, label, quiet }) => (
        <Pressable
          key={key}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onPick(key);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: key === on }}
          style={({ pressed }) => [styles.chip, quiet && styles.quiet, key === on && styles.chipOn, pressed && { opacity: 0.7 }]}
        >
          <Text style={[styles.chipText, quiet && { color: colors.muted }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** What you do instead: a few ideas that fit what you are quitting, or your own words. */
export function InsteadPicker({ quit, onPick }) {
  const { state } = useStore();
  const [own, setOwn] = useState(false);
  const mine = quit.plan?.instead;
  const { instead } = offersFor(state, quit.name);
  const items = [...(mine && !instead.includes(mine) ? [mine] : []), ...instead];
  return (
    <>
      <Chips items={[...items.map((label) => ({ key: label, label })), { key: '', label: 'Something else', quiet: true }]} on={mine} onPick={(key) => (key ? onPick(key) : setOwn(true))} />
      <PromptModal visible={own} title="What do you do instead?" placeholder="e.g. Play one song on the guitar" submitLabel="Save" onSubmit={(text) => onPick(text.slice(0, 60))} onClose={() => setOwn(false)} />
    </>
  );
}

/**
 * The plan for when it pulls: two taps, when and what instead, and from then on one line. It is what the hard moment, Today
 * and the reminder say. `slip`: a run has just ended, so it asks what was going on, and the plan changes with the answer.
 */
export default function QuitPlan({ quit, now, slip, onDone }) {
  const { state, updateQuit } = useStore();
  const [step, setStep] = useState(slip || !quit.plan ? 'pull' : null);
  const [pull, setPull] = useState(quit.plan?.pull);
  const go = (next) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStep(next);
  };
  const plan = pullOf(quit);
  if (!step && quit.plan) {
    return (
      <Pressable onPress={() => go('pull')} accessibilityRole="button" accessibilityLabel={`My plan. ${plan?.label ?? 'When it pulls'}: ${quit.plan.instead}`} accessibilityHint="Changes the plan" style={({ pressed }) => [styles.card, styles.row, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.when}>{plan?.label ?? 'When it pulls'}</Text>
          <Text style={styles.instead}>{quit.plan.instead}</Text>
        </View>
        <Ionicons name="pencil" size={16} color={colors.muted} />
      </Pressable>
    );
  }
  if (step === 'instead') {
    return (
      <View style={styles.card}>
        <Text style={styles.ask}>{slip ? 'What will you do next time?' : 'And what do you do instead?'}</Text>
        <InsteadPicker
          quit={quit}
          onPick={(instead) => {
            updateQuit(quit.id, { plan: { pull, instead } });
            go(null);
            onDone?.();
          }}
        />
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.ask}>{slip ? 'What was going on?' : 'When is it hardest?'}</Text>
      <Chips
        items={[...offersFor(state, quit.name, slip ? now : null).pulls, ...(slip || quit.plan ? [{ key: '', label: slip ? 'Skip' : 'Keep my plan', quiet: true }] : [])]}
        on={quit.plan?.pull}
        onPick={(key) => {
          if (key) {
            setPull(key);
            go('instead');
            return;
          }
          go(quit.plan ? null : 'pull');
          onDone?.();
        }}
      />
    </View>
  );
}

const styles = accentStyles(() => ({
  card: { marginTop: 18, padding: 14, gap: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi },
  row: { flexDirection: 'row', alignItems: 'center' },
  when: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  instead: { color: colors.text, fontSize: 18, lineHeight: 24, fontWeight: '700', marginTop: 2 },
  ask: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 13, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  chipOn: { borderColor: colors.accentText, backgroundColor: colors.accentSoft },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  chipText: { color: colors.text, fontSize: 15, fontWeight: '600' },
}));
