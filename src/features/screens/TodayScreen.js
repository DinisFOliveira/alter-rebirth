import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, ProgressBar, PromptModal, Title } from '../components';
import { colors } from '../theme';
import { computeXp, dayKey, habitStreak, levelInfo, useStore } from '../store';
import { STATS, STAT_KEYS } from '../alter';
import { PROGRAM_DAYS, programStatus } from '../program';

const HABIT_EMOJIS = ['💪', '📚', '🧘', '💧', '🏃', '🥗', '😴', '📵', '✍️', '🧹', '🙏', '🎯'];
const STAT_CHOICES = STAT_KEYS.map((k) => ({ key: k, label: `${STATS[k].icon} ${STATS[k].label}`, color: STATS[k].color }));

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const { state, toggleHabit, addHabit, deleteHabit } = useStore();
  const [adding, setAdding] = useState(false);

  const today = dayKey();
  const doneToday = state.completions[today] || [];
  const doneCount = state.habits.filter((h) => doneToday.includes(h.id)).length;
  const total = state.habits.length;
  const lv = levelInfo(computeXp(state));
  const run = programStatus(state);
  const activeRun = run && !run.failed && !run.completed ? run : null;
  const coreSet = new Set(activeRun ? activeRun.coreIds : []);

  const onToggle = (id) => {
    Haptics.impactAsync(
      doneToday.includes(id) ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium
    ).catch(() => {});
    toggleHabit(id);
  };

  const onLongPress = (habit) =>
    Alert.alert('Delete habit?', `"${habit.name}" will be removed. XP you already earned is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(habit.id) },
    ]);

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Title sub={dateLabel}>{greeting()}</Title>

      {activeRun ? (
        <View style={[styles.runBanner, { borderColor: activeRun.phase.color }]}>
          <Text style={[styles.runDay, { color: activeRun.phase.color }]}>
            DAY {activeRun.day} / {PROGRAM_DAYS}
          </Text>
          <Text style={styles.runText}>
            {activeRun.phase.name} phase · {activeRun.todayDone ? 'today counts ✅' : `${activeRun.todayCoreDone}/${activeRun.coreCount} core done`}
          </Text>
        </View>
      ) : null}

      <Card style={{ backgroundColor: colors.accent, borderColor: colors.accent }}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.levelLabel}>LEVEL {lv.level}</Text>
            <Text style={styles.rank}>{lv.rank}</Text>
          </View>
          <Ionicons name="trophy" size={36} color="rgba(255,255,255,0.9)" />
        </View>
        <View style={{ marginTop: 14 }}>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${(lv.into / lv.need) * 100}%` }]} />
          </View>
          <Text style={styles.xpText}>
            {lv.into} / {lv.need} XP to level {lv.level + 1}
          </Text>
        </View>
      </Card>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{"Today's progress"}</Text>
          <Text style={styles.count}>
            {doneCount}/{total}
          </Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={total ? doneCount / total : 0} color={colors.accent2} />
        </View>
        {total > 0 && doneCount === total ? <Text style={styles.perfect}>Perfect day! Every habit done 🎉</Text> : null}
      </Card>

      <Text style={styles.section}>Habits</Text>
      {state.habits.map((h) => {
        const done = doneToday.includes(h.id);
        const streak = habitStreak(state, h.id);
        return (
          <Pressable
            key={h.id}
            onPress={() => onToggle(h.id)}
            onLongPress={() => onLongPress(h)}
            style={({ pressed }) => [styles.habit, done && styles.habitDone, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={styles.habitEmoji}>{h.emoji}</Text>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={[styles.habitName, done && styles.habitNameDone]}>{h.name}</Text>
                {coreSet.has(h.id) ? <Text style={styles.core}>CORE</Text> : null}
              </View>
              <Text style={styles.habitMeta}>
                {streak > 0 ? `🔥 ${streak} day${streak === 1 ? '' : 's'}  ·  ` : ''}+{h.xp} XP  ·  {STATS[h.stat || 'discipline'].label}
              </Text>
            </View>
            <Ionicons
              name={done ? 'checkmark-circle' : 'ellipse-outline'}
              size={30}
              color={done ? colors.accent2 : colors.muted}
            />
          </Pressable>
        );
      })}
      {state.habits.length === 0 ? <Text style={styles.empty}>No habits yet. Add your first one below.</Text> : null}
      <Text style={styles.hint}>Tip: long-press a habit to delete it.</Text>

      <Button label="+ Add habit" onPress={() => setAdding(true)} style={{ marginTop: 8 }} />

      <PromptModal
        visible={adding}
        title="New habit"
        placeholder="e.g. Cold shower"
        emojis={HABIT_EMOJIS}
        choices={STAT_CHOICES}
        choiceLabel="Which attribute does it train?"
        onSubmit={(name, emoji, stat) => addHabit(name, emoji, stat)}
        onClose={() => setAdding(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelLabel: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', letterSpacing: 1.5, fontSize: 13 },
  rank: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 2 },
  xpTrack: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  xpFill: { height: 10, borderRadius: 5, backgroundColor: '#fff' },
  xpText: { color: 'rgba(255,255,255,0.9)', marginTop: 8, fontSize: 13, fontWeight: '600' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  count: { color: colors.accent2, fontSize: 17, fontWeight: '800' },
  perfect: { color: colors.accent2, marginTop: 10, fontWeight: '600' },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 10 },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  habitDone: { borderColor: colors.accent2, backgroundColor: '#12241F' },
  habitEmoji: { fontSize: 26 },
  habitName: { color: colors.text, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  core: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  runBanner: { borderWidth: 1.5, borderRadius: 16, padding: 14, marginBottom: 14, backgroundColor: colors.card },
  runDay: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
  runText: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 4 },
  habitNameDone: { color: colors.muted, textDecorationLine: 'line-through' },
  habitMeta: { color: colors.muted, fontSize: 13, marginTop: 3 },
  empty: { color: colors.muted, textAlign: 'center', marginVertical: 20 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center', marginVertical: 6 },
});
