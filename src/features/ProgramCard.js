import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Card } from './components';
import { PHASE_INFO, shortDate } from './plan';
import { MILESTONES, programStatus } from './program';
import { RULES, progression } from './progression';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixel, pixelBold } from './theme';

const EVENT_ICON = { miss: '❌', relapse: '💀', heal: '💚', milestone: '🏆', rest: '🌧️', workout: '🏋️', comeback: '💪', redeem: '🔁' };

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
  const [showRules, setShowRules] = useState(false);
  const today = dayKey(useNow());
  const run = programStatus(state, today);
  const prog = progression(state, today);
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
            : run.coreCount === 0
              ? 'No core habits yet: pick them on Today to start judging days'
              : `Today: ${run.todayCoreDone}/${run.coreCount} core habits done`}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat} accessible accessibilityLabel={`${run.successes} perfect days this cycle`}>
          <Text style={[styles.statValue, { color: colors.accent2 }]}>{run.successes}</Text>
          <Text style={styles.statLabel}>perfect days</Text>
        </View>
        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`${prog.streak} day streak, XP times ${prog.multiplier.toFixed(2)} on a perfect day`}
        >
          <Text style={[styles.statValue, { color: colors.fire }]}>🔥 {prog.streak}</Text>
          <Text style={styles.statLabel}>×{prog.multiplier.toFixed(2)} XP</Text>
        </View>
        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`${prog.strikes} of ${RULES.strikesToRelapse} strikes`}
        >
          <Text style={styles.statValue}>
            {Array.from({ length: RULES.strikesToRelapse }, (_, i) => (i < prog.strikes ? '❌' : '⚪')).join('')}
          </Text>
          <Text style={styles.statLabel}>strikes</Text>
        </View>
      </View>

      {prog.strikes === RULES.strikesToRelapse - 1 ? (
        <View style={styles.danger}>
          <Text style={styles.dangerText}>
            ⚠️ One more missed day and {state.alterName} drops a level.
            {prog.healIn ? ` ${prog.healIn} perfect days in a row heal a strike.` : ''}
          </Text>
        </View>
      ) : prog.strikes > 0 ? (
        <Text style={styles.timelineNote}>{prog.healIn} perfect days in a row heal a strike</Text>
      ) : null}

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

      {prog.events.length ? (
        <View style={{ marginTop: 14 }}>
          <Text style={styles.subTitle}>Recent</Text>
          {prog.events.slice(0, 5).map((e, i) => (
            <View key={`${e.day}-${e.type}-${i}`} style={styles.event}>
              <Text style={styles.eventText}>
                {EVENT_ICON[e.type]} {shortDate(e.day)} · {e.text}
              </Text>
              {e.xp ? (
                <Text style={[styles.eventXp, { color: e.xp > 0 ? '#FFC845' : colors.danger }]}>
                  {e.xp > 0 ? '+' : ''}
                  {e.xp} XP
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        onPress={() => setShowRules((v) => !v)}
        accessibilityRole="button"
        aria-expanded={showRules}
        style={styles.rulesButton}
      >
        <Text style={styles.rulesButtonText}>{showRules ? 'Hide the rules' : 'How levels work'}</Text>
      </Pressable>
      {showRules ? (
        <View style={styles.rules}>
          {[
            `A perfect day means every core habit is done (${run.coreCount} right now). Pick core habits from a habit's ⋯ menu.`,
            `Perfect days in a row multiply that day's XP: +${Math.round(RULES.streakBonus * 100)}% per day, up to ×${RULES.maxMultiplier}.`,
            `A missed day costs ${RULES.missPenalty} XP, ${RULES.missPenalty * 2} for the second in a row, ${RULES.missPenalty * 3} for the third… It also resets your streak and gives you a strike.`,
            `${RULES.strikesToRelapse} strikes = relapse: ${state.alterName} falls back to the start of the previous level, and can lose its evolution.`,
            `${RULES.healAfter} perfect days in a row heal one strike.`,
            'Each level needs more XP than the last. Today is only judged once it ends.',
          ].map((t) => (
            <Text key={t} style={styles.rule}>
              • {t}
            </Text>
          ))}
          {prog.lost ? <Text style={[styles.rule, { color: colors.danger }]}>XP lost so far: {prog.lost}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5, ...pixel },
  main: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dayLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  day: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 40, ...pixelBold },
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
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800', ...pixelBold },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  milestones: { flexDirection: 'row', gap: 6, marginTop: 14 },
  milestone: { flex: 1, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 10, paddingVertical: 8 },
  milestoneOn: { backgroundColor: '#2A2410' },
  mDay: { color: colors.muted, fontWeight: '800', fontSize: 13 },
  mXp: { color: colors.muted, fontSize: 11, marginTop: 2 },
  danger: { marginTop: 12, backgroundColor: '#2A1218', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.danger },
  dangerText: { color: colors.text, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  subTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6, ...pixel },
  event: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
  eventText: { color: colors.text, fontSize: 13, flex: 1 },
  eventXp: { fontSize: 13, fontWeight: '800' },
  rulesButton: { alignSelf: 'center', minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 16, marginTop: 6, marginBottom: -8 },
  rulesButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  rules: { marginTop: 8, gap: 6 },
  rule: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
