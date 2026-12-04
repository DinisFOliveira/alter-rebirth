import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card } from './components';
import { HARD_MODE_LIVES, MILESTONES, PROGRAM_DAYS, programStatus } from './program';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

function Ring({ value, color, size = 120, stroke = 10, children, ...a11y }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} {...a11y}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.cardAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** The 66-Day Rebirth summary shown on the Alter screen. */
export default function ProgramCard() {
  const { state, restartProgram } = useStore();
  const run = programStatus(state);

  const askStart = (title, message) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Normal', onPress: () => restartProgram(false) },
      { text: 'Hard Mode 🔥', style: 'destructive', onPress: () => restartProgram(true) },
    ]);

  if (!run) {
    return (
      <Card>
        <Text style={styles.title}>{PROGRAM_DAYS}-Day Rebirth</Text>
        <Text style={styles.muted}>Commit to your habits for {PROGRAM_DAYS} days and lock them in for good.</Text>
        <Button label="Start my Rebirth" style={{ marginTop: 14 }} onPress={() => askStart('Start your Rebirth', 'Choose your difficulty.')} />
      </Card>
    );
  }

  if (run.failed) {
    return (
      <Card style={{ borderColor: colors.danger }}>
        <Text style={styles.title}>💀 Run failed</Text>
        <Text style={styles.muted}>
          You missed {HARD_MODE_LIVES} days on Hard Mode, so this run is over. You completed {run.successes}{' '}
          {run.successes === 1 ? 'day' : 'days'}, and that progress still counts. Rise again.
        </Text>
        <Button label="Start again from Day 1" color={colors.danger} style={{ marginTop: 14 }} onPress={() => restartProgram()} />
      </Card>
    );
  }

  if (run.completed) {
    return (
      <Card style={{ borderColor: '#FFC845' }}>
        <Text style={styles.title}>👑 Rebirth complete</Text>
        <Text style={styles.muted}>
          You finished all {PROGRAM_DAYS} days with {run.successes} perfect days. Your habits are part of who you are now.
        </Text>
        <Button
          label="Begin a new Rebirth"
          color="#FFC845"
          style={{ marginTop: 14 }}
          onPress={() => askStart('New Rebirth', 'Your bonus XP is kept. Choose your difficulty.')}
        />
      </Card>
    );
  }

  const confirmRestart = () =>
    Alert.alert('Restart your run?', `You will go back to Day 1. Bonus XP you already earned is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restart', style: 'destructive', onPress: () => restartProgram() },
    ]);

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.kicker}>{PROGRAM_DAYS}-DAY REBIRTH</Text>
        {run.hardMode ? <Text style={styles.hard}>🔥 HARD MODE</Text> : null}
      </View>

      <View style={styles.main}>
        <Ring
          value={run.day / PROGRAM_DAYS}
          color={run.phase.color}
          accessible
          accessibilityLabel={`Day ${run.day} of ${PROGRAM_DAYS}`}
        >
          {/* The ring has a fixed size, so these labels grow only a little with larger text. */}
          <Text style={styles.dayLabel} maxFontSizeMultiplier={1.2}>
            DAY
          </Text>
          <Text style={styles.day} maxFontSizeMultiplier={1.2}>
            {run.day}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            of {PROGRAM_DAYS}
          </Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text style={[styles.phase, { color: run.phase.color }]}>{run.phase.name} phase</Text>
          <Text style={styles.phaseDesc}>{run.phase.desc}</Text>
        </View>
      </View>

      <View style={[styles.today, run.todayDone && styles.todayDone]}>
        <Text style={styles.todayText}>
          {run.todayDone
            ? '✅ Today counts! All core habits done.'
            : `Today: ${run.todayCoreDone}/${run.coreCount} core habits done`}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.accent2 }]}>{run.successes}</Text>
          <Text style={styles.statLabel}>days done</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: run.missed ? colors.danger : colors.muted }]}>{run.missed}</Text>
          <Text style={styles.statLabel}>missed</Text>
        </View>
        <View style={styles.stat}>
          {run.hardMode ? (
            <Text style={styles.statValue}>{'❤️'.repeat(run.livesLeft) || '—'}</Text>
          ) : (
            <Text style={[styles.statValue, { color: '#FFC845' }]}>+{run.bonusXp}</Text>
          )}
          <Text style={styles.statLabel}>{run.hardMode ? 'lives left' : 'bonus XP'}</Text>
        </View>
      </View>

      <View style={styles.milestones}>
        {MILESTONES.map((m) => {
          const got = run.successes >= m.day;
          return (
            <View key={m.day} style={[styles.milestone, got && styles.milestoneOn]}>
              <Text style={[styles.mDay, got && { color: '#FFC845' }]}>{got ? '🏆' : '🔒'} {m.day}</Text>
              <Text style={styles.mXp}>+{m.xp} XP</Text>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={confirmRestart}
        accessibilityRole="button"
        accessibilityLabel="Restart run"
        accessibilityHint="Goes back to Day 1. Asks first."
        style={({ pressed }) => [styles.restartButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={styles.restart}>Restart run</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 6 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  hard: { color: colors.danger, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dayLabel: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  day: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 40 },
  of: { color: colors.muted, fontSize: 12 },
  phase: { fontSize: 20, fontWeight: '800' },
  phaseDesc: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  today: { marginTop: 14, backgroundColor: colors.cardAlt, borderRadius: 12, padding: 12 },
  todayDone: { backgroundColor: '#12241F' },
  todayText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  statsRow: { flexDirection: 'row', marginTop: 14 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  milestones: { flexDirection: 'row', gap: 6, marginTop: 14 },
  milestone: { flex: 1, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 10, paddingVertical: 8 },
  milestoneOn: { backgroundColor: '#2A2410' },
  mDay: { color: colors.muted, fontWeight: '800', fontSize: 13 },
  mXp: { color: colors.muted, fontSize: 11, marginTop: 2 },
  restart: { color: colors.muted, fontSize: 14, textDecorationLine: 'underline' },
  restartButton: {
    alignSelf: 'center',
    minHeight: MIN_TAP,
    minWidth: 120,
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: -8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
