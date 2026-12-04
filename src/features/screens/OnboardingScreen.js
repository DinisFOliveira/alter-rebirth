import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from '../AlterAvatar';
import { STATS } from '../alter';
import { Button } from '../components';
import { HARD_MODE_LIVES, HARD_MODE_PENALTY, PHASES, PROGRAM_DAYS } from '../program';
import { useStore } from '../store';
import { colors } from '../theme';

// Focus areas and the habits each one suggests: [name, emoji, stat].
const AREAS = [
  { key: 'fitness', label: 'Fitness', emoji: '💪', habits: [['Workout 30 min', '💪', 'body'], ['Walk 10,000 steps', '🚶', 'body'], ['Stretch 5 min', '🤸', 'body']] },
  { key: 'sleep', label: 'Sleep', emoji: '😴', habits: [['In bed by 11 pm', '😴', 'body'], ['No screens 1h before bed', '📵', 'discipline'], ['Morning sunlight', '☀️', 'spirit']] },
  { key: 'water', label: 'Hydration', emoji: '💧', habits: [['Drink 2L of water', '💧', 'body']] },
  { key: 'food', label: 'Nutrition', emoji: '🥗', habits: [['Eat a healthy meal', '🥗', 'body'], ['No junk food', '🚫', 'discipline'], ['Take vitamins', '💊', 'body']] },
  { key: 'learn', label: 'Learning', emoji: '📚', habits: [['Read 10 pages', '📚', 'mind'], ['Learn a language 30 min', '🗣️', 'mind']] },
  { key: 'mindset', label: 'Mindset', emoji: '🧘', habits: [['Meditate 10 min', '🧘', 'spirit'], ['Write 3 things you are grateful for', '🙏', 'spirit']] },
  { key: 'screen', label: 'Screen time', emoji: '📵', habits: [['No phone first hour', '📵', 'discipline'], ['Social media under 30 min', '⏳', 'discipline']] },
  { key: 'focus', label: 'Productivity', emoji: '✍️', habits: [['Do my #1 priority', '⭐', 'discipline'], ['Plan tomorrow tonight', '📋', 'mind'], ['1 hour of deep work', '🎯', 'mind']] },
  { key: 'care', label: 'Self-care', emoji: '🚿', habits: [['Cold shower', '🚿', 'discipline'], ['Brush & floss your teeth', '🪥', 'body'], ['Morning skincare', '🧴', 'discipline'], ['Make your bed', '🧹', 'discipline']] },
];

const STEPS = 5;

function Dots({ step }) {
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step + 1} of ${STEPS}`}
    >
      {Array.from({ length: STEPS }, (_, i) => (
        <View key={i} style={[styles.dot, i <= step && styles.dotOn]} />
      ))}
    </View>
  );
}

export default function OnboardingScreen() {
  const { completeOnboarding } = useStore();
  const [step, setStep] = useState(0);
  const [areas, setAreas] = useState([]);
  const [picked, setPicked] = useState([]); // habit names
  const [name, setName] = useState('');
  const [hardMode, setHardMode] = useState(false);

  const tap = () => Haptics.selectionAsync().catch(() => {});

  const suggested = AREAS.filter((a) => areas.includes(a.key)).flatMap((a) => a.habits);

  const toggleArea = (key) => {
    tap();
    setAreas((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  };
  const toggleHabit = (habitName) => {
    tap();
    setPicked((list) => (list.includes(habitName) ? list.filter((n) => n !== habitName) : [...list, habitName]));
  };

  const goHabits = () => {
    // Pre-select the first habit of each chosen area.
    const firsts = AREAS.filter((a) => areas.includes(a.key)).map((a) => a.habits[0][0]);
    setPicked((list) => (list.length ? list.filter((n) => suggested.some(([s]) => s === n)) : firsts));
    setStep(2);
  };

  const finish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    completeOnboarding({
      alterName: name.trim().slice(0, 24) || 'Your Alter',
      hardMode,
      habits: suggested.filter(([n]) => picked.includes(n)).map(([n, emoji, stat]) => ({ name: n, emoji, stat })),
    });
  };

  let body;
  let footer;

  if (step === 0) {
    body = (
      <View style={styles.center}>
        <AlterAvatar stage={0} size={230} />
        <Text style={styles.brand}>Alter Rebirth</Text>
        <Text style={styles.lead}>In {PROGRAM_DAYS} days, you can become someone new.</Text>
        <View style={styles.bullets}>
          {[
            ['flask', `Research suggests new habits take about ${PROGRAM_DAYS} days to become automatic.`],
            ['body', 'You get an alter ego that grows stronger with every habit you complete.'],
            ['trending-up', 'Level up, train your attributes and watch your alter evolve.'],
          ].map(([icon, text]) => (
            <View key={icon} style={styles.bullet}>
              <Ionicons name={icon} size={20} color={colors.accentText} />
              <Text style={styles.bulletText}>{text}</Text>
            </View>
          ))}
        </View>
      </View>
    );
    footer = <Button label="Begin" onPress={() => setStep(1)} />;
  } else if (step === 1) {
    body = (
      <>
        <Text style={styles.h1}>What do you want to change?</Text>
        <Text style={styles.sub}>Pick every area you want to work on. We will build your plan from them.</Text>
        <View style={styles.grid}>
          {AREAS.map((a) => {
            const on = areas.includes(a.key);
            return (
              <Pressable
                key={a.key}
                onPress={() => toggleArea(a.key)}
                accessibilityRole="checkbox"
                accessibilityLabel={a.label}
                aria-checked={on}
                style={[styles.area, on && styles.areaOn]}
              >
                <Text style={{ fontSize: 28 }}>{a.emoji}</Text>
                <Text style={[styles.areaLabel, on && { color: '#fff' }]}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </>
    );
    footer = areas.length ? (
      <Button label="Continue" onPress={goHabits} />
    ) : (
      <Button label="Pick at least one" disabled />
    );
  } else if (step === 2) {
    body = (
      <>
        <Text style={styles.h1}>Choose your core habits</Text>
        <Text style={styles.sub}>
          These are your daily missions for the next {PROGRAM_DAYS} days. A day only counts when all of them are done, so 3 to 5 is the sweet spot.
        </Text>
        {suggested.map(([habitName, emoji, stat]) => {
          const on = picked.includes(habitName);
          return (
            <Pressable
              key={habitName}
              onPress={() => toggleHabit(habitName)}
              accessibilityRole="checkbox"
              accessibilityLabel={`${habitName}, trains ${STATS[stat].label}`}
              aria-checked={on}
              style={[styles.habit, on && styles.habitOn]}
            >
              <Text style={{ fontSize: 24 }}>{emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.habitName}>{habitName}</Text>
                <Text style={[styles.habitStat, { color: STATS[stat].color }]}>
                  {STATS[stat].icon} {STATS[stat].label}
                </Text>
              </View>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? colors.accent2 : colors.muted} />
            </Pressable>
          );
        })}
        <Text style={styles.count}>{picked.length} selected</Text>
      </>
    );
    footer = picked.length ? (
      <Button label="Continue" onPress={() => setStep(3)} />
    ) : (
      <Button label="Pick at least one" disabled />
    );
  } else if (step === 3) {
    body = (
      <>
        <View style={styles.center}>
          <AlterAvatar stage={1} size={170} />
        </View>
        <Text style={styles.h1}>Name your alter ego</Text>
        <Text style={styles.sub}>This is the person you are becoming. Give them a name.</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Phoenix"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Alter ego name"
          maxLength={24}
          returnKeyType="done"
        />
        <View style={[styles.hard, hardMode && styles.hardOn]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hardTitle}>🔥 Hard Mode</Text>
            <Text style={styles.hardText}>
              Miss a day and lose {HARD_MODE_PENALTY} XP. Miss {HARD_MODE_LIVES} days and your run fails, so you start again from day 1.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Hard Mode"
            value={hardMode}
            onValueChange={(v) => {
              tap();
              setHardMode(v);
            }}
            trackColor={{ true: colors.danger, false: colors.cardAlt }}
          />
        </View>
      </>
    );
    footer = <Button label="Continue" onPress={() => setStep(4)} />;
  } else {
    body = (
      <>
        <View style={styles.center}>
          <AlterAvatar stage={0} size={190} />
          <Text style={styles.h1Center}>Your {PROGRAM_DAYS}-Day Rebirth begins today</Text>
          <Text style={[styles.sub, { textAlign: 'center' }]}>
            {name.trim() || 'Your Alter'} · {picked.length} core habit{picked.length === 1 ? '' : 's'}
            {hardMode ? ' · Hard Mode' : ''}
          </Text>
        </View>
        {PHASES.map((ph) => (
          <View key={ph.name} style={styles.phase}>
            <View style={[styles.phaseBar, { backgroundColor: ph.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.phaseName}>
                <Text style={{ color: ph.color }}>{ph.name}</Text>  ·  Days {ph.from}–{ph.to}
              </Text>
              <Text style={styles.phaseDesc}>{ph.desc}</Text>
            </View>
          </View>
        ))}
      </>
    );
    footer = <Button label="Start Day 1" onPress={finish} />;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        {step > 0 ? (
          <Pressable
            onPress={() => setStep(step - 1)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
        ) : (
          <View style={{ width: 26 }} />
        )}
        <Dots step={step} />
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {body}
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 5, borderRadius: 3, backgroundColor: colors.cardAlt },
  dotOn: { backgroundColor: colors.accent },
  body: { padding: 22, paddingBottom: 30 },
  footer: { paddingHorizontal: 22, paddingBottom: 26, paddingTop: 8 },
  center: { alignItems: 'center' },
  brand: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.5, marginTop: 6 },
  lead: { color: colors.muted, fontSize: 17, marginTop: 6, textAlign: 'center' },
  bullets: { marginTop: 26, gap: 16, alignSelf: 'stretch' },
  bullet: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bulletText: { color: colors.text, fontSize: 15, lineHeight: 21, flex: 1 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginTop: 10 },
  h1Center: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 8, marginBottom: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  area: {
    width: '31%',
    aspectRatio: 1,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  areaOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  areaLabel: { color: colors.text, fontSize: 13, fontWeight: '700' },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  habitOn: { borderColor: colors.accent2 },
  habitName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  habitStat: { fontSize: 12, fontWeight: '700', marginTop: 3 },
  count: { color: colors.muted, textAlign: 'center', marginTop: 6 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 14,
    padding: 16,
    fontSize: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  hardOn: { borderColor: colors.danger },
  hardTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  hardText: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  phase: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 14, marginTop: 10 },
  phaseBar: { width: 4, borderRadius: 2 },
  phaseName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  phaseDesc: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 3 },
});
