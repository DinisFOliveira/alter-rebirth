import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, Title } from '../components';
import { colors } from '../theme';
import { JOURNAL_XP, dayKey, useStore } from '../store';

export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
export const MOOD_LABELS = ['very low', 'low', 'okay', 'good', 'great'];
const PROMPTS = [
  'What went well today?',
  'What is one thing you are grateful for?',
  'What would make tomorrow great?',
  'What did you learn today?',
  'What challenged you today, and how did you handle it?',
];

export default function JournalScreen() {
  const { state, saveJournal } = useStore();
  const today = dayKey();
  const existing = state.journal[today];
  const [mood, setMood] = useState(existing?.mood ?? 0);
  const [text, setText] = useState(existing?.text ?? '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return undefined;
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saved]);

  const prompt = PROMPTS[new Date().getDate() % PROMPTS.length];
  const earned = !!existing?.text?.trim();

  const onSave = () => {
    Keyboard.dismiss();
    saveJournal(today, { mood, text });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaved(true);
  };

  const past = Object.entries(state.journal)
    .filter(([k, e]) => k !== today && (e.text?.trim() || e.mood))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, 14);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Title sub="Reflect for a minute every day">Journal</Title>

      <Card>
        <Text style={styles.label}>How do you feel today?</Text>
        <View style={styles.moodRow} accessibilityRole="radiogroup" accessibilityLabel="How do you feel today?">
          {MOODS.map((m, i) => (
            <Pressable
              key={m}
              onPress={() => setMood(i + 1)}
              accessibilityRole="radio"
              accessibilityLabel={`Mood: ${MOOD_LABELS[i]}`}
              aria-selected={mood === i + 1}
              style={[styles.mood, mood === i + 1 && styles.moodOn]}
            >
              <Text style={{ fontSize: 30 }} maxFontSizeMultiplier={1.2}>
                {m}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 18 }]}>{prompt}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write freely..."
          placeholderTextColor={colors.muted}
          accessibilityLabel={prompt}
          multiline
          style={styles.input}
        />
        <Button label={saved ? 'Saved ✓' : 'Save entry'} color={saved ? colors.accent2 : colors.accent} onPress={onSave} />
        <Text style={styles.xp}>{earned ? `+${JOURNAL_XP} XP earned today` : `Write something to earn +${JOURNAL_XP} XP`}</Text>
      </Card>

      {past.length ? <Text style={styles.section}>Past entries</Text> : null}
      {past.map(([k, e]) => (
        <Card key={k}>
          <View style={styles.rowBetween}>
            <Text style={styles.date}>
              {new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </Text>
            <Text style={{ fontSize: 22 }} accessibilityLabel={e.mood ? `Mood: ${MOOD_LABELS[e.mood - 1]}` : undefined}>
              {e.mood ? MOODS[e.mood - 1] : ''}
            </Text>
          </View>
          {e.text?.trim() ? <Text style={styles.entry}>{e.text.trim()}</Text> : null}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 12 },
  moodRow: { flexDirection: 'row', justifyContent: 'space-between' },
  mood: { padding: 8, borderRadius: 16, backgroundColor: colors.cardAlt, opacity: 0.6 },
  moodOn: { backgroundColor: colors.accent, opacity: 1 },
  input: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    minHeight: 140,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  xp: { color: colors.muted, textAlign: 'center', marginTop: 10, fontSize: 13 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 10 },
  date: { color: colors.text, fontWeight: '700' },
  entry: { color: colors.muted, marginTop: 8, lineHeight: 21 },
});
