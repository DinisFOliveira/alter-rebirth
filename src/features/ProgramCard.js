import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Card } from './components';
import { PHASE_INFO, shortDate } from './plan';
import { MILESTONES, programStatus } from './program';
import { useStore } from './store';
import { colors } from './theme';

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

/** The year cycle (build, cut, maintain) shown on the Alter screen. */
export default function ProgramCard() {
  const { state } = useStore();
  const run = programStatus(state);
  const nextMilestone = MILESTONES.find((m) => run.successes < m.day);

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.kicker}>CYCLE {run.cycle.key}</Text>
        <Text style={styles.kicker}>
          DAY {run.day} / {run.totalDays}
        </Text>
      </View>

      <View style={styles.main}>
        <Ring
          value={run.day / run.totalDays}
          color={run.phase.color}
          accessible
          accessibilityLabel={`${run.phase.name} phase, day ${run.phaseDay}. Day ${run.day} of ${run.totalDays} in the cycle`}
        >
          {/* The ring has a fixed size, so these labels grow only a little with larger text. */}
          <Text style={[styles.dayLabel, { color: run.phase.color }]} maxFontSizeMultiplier={1.2}>
            {run.phase.name.toUpperCase()}
          </Text>
          <Text style={styles.day} maxFontSizeMultiplier={1.2}>
            {run.phaseDay}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            {run.phaseDay === 1 ? 'day' : 'days'} in
          </Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text style={[styles.phase, { color: run.phase.color }]}>{run.phase.name} phase</Text>
          <Text style={styles.phaseDesc}>{run.phase.desc}</Text>
        </View>
      </View>

      <View style={styles.timeline} accessible accessibilityLabel="Cycle: build until the cut, cut until 31 May, maintain June to August">
        {['build', 'cut', 'maintain'].map((k) => {
          const on = k === run.phaseKey;
          const info = PHASE_INFO[k];
          return (
            <View key={k} style={[styles.seg, { borderColor: info.color }, on && { backgroundColor: info.color }]}>
              <Text style={[styles.segText, { color: on ? '#0B0B12' : info.color }]}>{info.name}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.timelineNote}>
        {run.phaseKey === 'build'
          ? `Building since ${shortDate(run.phaseSince)} · the cut ends 31 May`
          : run.phaseKey === 'cut'
            ? `Cutting since ${shortDate(run.phaseSince)} · ends 31 May`
            : 'Maintaining until 31 Aug · next build starts 1 Sep'}
      </Text>

      <View style={[styles.today, run.todayDone && styles.todayDone]}>
        <Text style={styles.todayText}>
          {run.todayDone
            ? '✅ Perfect day! All core habits done.'
            : `Today: ${run.todayCoreDone}/${run.coreCount} core habits done`}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.accent2 }]}>{run.successes}</Text>
          <Text style={styles.statLabel}>perfect days</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: run.missed ? colors.danger : colors.muted }]}>{run.missed}</Text>
          <Text style={styles.statLabel}>missed</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: '#FFC845' }]}>+{run.bonusXp}</Text>
          <Text style={styles.statLabel}>bonus XP</Text>
        </View>
      </View>

      <View style={styles.milestones}>
        {MILESTONES.map((m) => {
          const got = run.successes >= m.day;
          return (
            <View
              key={m.day}
              style={[styles.milestone, got && styles.milestoneOn]}
              accessible
              accessibilityLabel={`${m.day} perfect days, plus ${m.xp} XP${got ? ', unlocked' : ''}`}
            >
              <Text style={[styles.mDay, got && { color: '#FFC845' }]}>
                {got ? '🏆' : '🔒'} {m.day}
              </Text>
              <Text style={styles.mXp}>+{m.xp} XP</Text>
            </View>
          );
        })}
      </View>
      {nextMilestone ? (
        <Text style={styles.timelineNote}>
          {nextMilestone.day - run.successes} more perfect days for +{nextMilestone.xp} XP
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dayLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  day: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 40 },
  of: { color: colors.muted, fontSize: 12 },
  phase: { fontSize: 20, fontWeight: '800' },
  phaseDesc: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  timeline: { flexDirection: 'row', gap: 6, marginTop: 16 },
  seg: { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 6, alignItems: 'center' },
  segText: { fontSize: 13, fontWeight: '800' },
  timelineNote: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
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
});
