import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Card } from './components';
import { PHASE_INFO, planPhases, shortDate } from './plan';
import { STREAK_BLOCK, STREAK_XP, programStatus } from './program';
import { RULES, progression } from './progression';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixel, pixelBold, numBold } from './theme';

const EVENT_ICON = { miss: '❌', relapse: '💀', heal: '💚', streak: '🔥', rest: '🌧️', workout: '🏋️', comeback: '💪', redeem: '🔁' };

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

/** The plan's cycle (the year plan's build, cut, maintain, or your own phases) on the Alter screen. */
export default function ProgramCard() {
  const { state } = useStore();
  const [showRules, setShowRules] = useState(false);
  const today = dayKey(useNow());
  const run = programStatus(state, today);
  const prog = progression(state, today);
  const phases = run.custom ? planPhases(state.plan) : null;
  const flexOf = (p) => Math.max(p.entry.days, run.totalDays / 8);
  // A date in another year says which.
  const dateOf = (key) => (key.slice(0, 4) === today.slice(0, 4) ? shortDate(key) : `${shortDate(key)} ${key.slice(0, 4)}`);
  const ringValue = run.pending ? 0 : run.after ? 1 : run.day / run.totalDays;
  const ringLabel = run.pending
    ? `Your plan starts in ${run.startsIn} ${run.startsIn === 1 ? 'day' : 'days'}`
    : run.after
      ? 'Your plan is complete'
      : `${run.phase.name} phase, day ${run.phaseDay}. Day ${run.day} of ${run.totalDays} in the ${run.custom ? 'plan' : 'cycle'}`;
  // The block of 5 in progress: a block closed today stays full until tomorrow.
  const justClosed = prog.todayPerfect && prog.streak > 0 && prog.streak % STREAK_BLOCK === 0;
  const filled = justClosed ? STREAK_BLOCK : prog.streak % STREAK_BLOCK;
  const left = STREAK_BLOCK - filled;
  const nextBox = !justClosed && !prog.todayPerfect && !prog.todayVacation && run.coreCount > 0 ? filled : -1;
  const streakNote =
    run.coreCount === 0
      ? `Pick core habits to start: ${STREAK_BLOCK} perfect days in a row give +${STREAK_XP} XP.`
      : prog.todayVacation
        ? 'On vacation: the streak is paused.'
        : justClosed
          ? `${prog.streak} in a row: +${STREAK_XP} XP today! The next ${STREAK_BLOCK} start tomorrow.`
          : `${left} more perfect ${left === 1 ? 'day' : 'days'} in a row for +${STREAK_XP} XP`;

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.kicker}>{run.custom ? 'YOUR PLAN' : `CYCLE ${run.cycle.key}`}</Text>
        <Text style={styles.kicker}>
          {run.pending ? `STARTS ${shortDate(run.cycle.start).toUpperCase()}` : run.after ? 'COMPLETE' : `DAY ${run.day} / ${run.totalDays}`}
        </Text>
      </View>

      <View style={styles.main}>
        <Ring value={ringValue} color={run.phase.color} accessible accessibilityLabel={ringLabel}>
          {/* The ring has a fixed size, so these labels grow only a little with larger text. */}
          <Text style={[styles.dayLabel, { color: run.phase.color }]} maxFontSizeMultiplier={1.2}>
            {run.pending ? 'STARTS IN' : run.after ? 'DONE' : run.phase.name.toUpperCase()}
          </Text>
          <Text style={styles.day} maxFontSizeMultiplier={1.2}>
            {run.pending ? run.startsIn : run.after ? run.totalDays : run.phaseDay}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            {run.pending ? (run.startsIn === 1 ? 'day' : 'days') : run.after ? 'days' : `${run.phaseDay === 1 ? 'day' : 'days'} in`}
          </Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text style={[styles.phase, { color: run.phase.color }]}>
            {run.pending ? 'Not started yet' : run.after ? 'Plan complete' : `${run.phase.name} phase`}
          </Text>
          {run.custom ? (
            <Text style={styles.phaseDesc}>
              {run.pending || run.after
                ? 'Calories stay at maintenance.'
                : `Phase ${run.phaseIndex + 1} of ${phases.length} · until ${shortDate(run.phaseUntil)}`}
            </Text>
          ) : null}
        </View>
      </View>

      {phases && phases.length > 3 ? (
        // Many phases don't fit as buttons: a slim bar, each phase as long as it lasts.
        <View
          style={styles.bar}
          accessible
          accessibilityLabel={`Your plan: ${phases.map((p) => `${PHASE_INFO[p.key].name} ${p.entry.days} days`).join(', ')}`}
        >
          {phases.map((p) => {
            const info = PHASE_INFO[p.key];
            const done = run.after || (!run.pending && p.index < run.phaseIndex);
            const on = !run.pending && !run.after && p.index === run.phaseIndex;
            const part = on ? Math.min(1, run.phaseDay / p.entry.days) : done ? 1 : 0;
            return (
              <View key={p.index} style={[styles.barSeg, { flex: flexOf(p), backgroundColor: info.color + '40' }, on && styles.barSegOn]}>
                <View style={[styles.barFill, { width: `${part * 100}%`, backgroundColor: info.color }]} />
              </View>
            );
          })}
        </View>
      ) : phases ? (
        <View
          style={styles.timeline}
          accessible
          accessibilityLabel={`Your plan: ${phases.map((p) => `${PHASE_INFO[p.key].name} ${p.entry.days} days`).join(', ')}`}
        >
          {phases.map((p) => {
            const info = PHASE_INFO[p.key];
            const on = !run.pending && !run.after && p.index === run.phaseIndex;
            return (
              <View key={p.index} style={[styles.seg, { borderColor: info.color }, on && { backgroundColor: info.color }]}>
                <Text numberOfLines={1} style={[styles.segText, { color: on ? '#0B0B12' : info.color }]}>
                  {info.name}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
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
      )}
      <Text style={styles.timelineNote}>
        {run.custom
          ? run.pending
            ? `Starts ${shortDate(run.cycle.start)} · ${run.totalDays} days, ${phases.length} ${phases.length === 1 ? 'phase' : 'phases'}`
            : run.after
              ? 'Make your next plan in Settings → Your plan'
              : `${run.phase.name} since ${shortDate(run.phaseSince)} · the plan ends ${dateOf(phases[phases.length - 1].until)}`
          : run.phaseKey === 'build'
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
              ? 'No core habits yet'
              : `Today: ${run.todayCoreDone}/${run.coreCount} core habits done`}
        </Text>
      </View>

      <View style={styles.statsRow}>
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
            {prog.healIn ? ` ${prog.healIn} perfect ${prog.healIn === 1 ? 'day' : 'days'} in a row ${prog.healIn === 1 ? 'heals' : 'heal'} a strike.` : ''}
          </Text>
        </View>
      ) : prog.strikes > 0 ? (
        <Text style={styles.timelineNote}>{prog.healIn} perfect days in a row heal a strike</Text>
      ) : null}

      <View style={styles.streakHead}>
        <Text style={styles.subTitle}>STREAK BONUS</Text>
        {prog.streak > 0 ? (
          <Text style={styles.streakCount}>
            🔥 {prog.streak} {prog.streak === 1 ? 'day' : 'days'} in a row
          </Text>
        ) : null}
      </View>
      <View
        style={styles.blocks}
        accessible
        accessibilityLabel={`Streak bonus: ${filled} of ${STREAK_BLOCK} perfect days in a row. ${streakNote}`}
      >
        {Array.from({ length: STREAK_BLOCK }, (_, i) => {
          const on = i < filled;
          const last = i === STREAK_BLOCK - 1;
          return (
            <View key={i} style={[styles.block, on && styles.blockOn, i === nextBox && styles.blockNext]}>
              <Text style={[styles.blockText, last && !on && { color: colors.gold }]} maxFontSizeMultiplier={1.3}>
                {on ? '🔥' : last ? `+${STREAK_XP}` : i + 1}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.timelineNote}>{streakNote}</Text>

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
            `Every ${STREAK_BLOCK} perfect days in a row give +${STREAK_XP} XP. A missed day starts the count again; a minimum day or a vacation pauses it.`,
            `A missed day costs ${RULES.missPenalty} XP, ${RULES.missPenalty * 2} for the second in a row, ${RULES.missPenalty * 3} for the third… It also resets your streak and gives you a strike.`,
            `${RULES.strikesToRelapse} strikes = relapse: ${state.alterName} falls back to the start of the previous level, and can lose its evolution.`,
            `${RULES.healAfter} perfect days in a row heal one strike.`,
            'Each level up is a new alter, up to level 10. Each level needs more XP than the last. Today is only judged once it ends.',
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
  day: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 40, ...numBold },
  of: { color: colors.muted, fontSize: 12 },
  phase: { fontSize: 20, fontWeight: '800' },
  phaseDesc: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  timeline: { flexDirection: 'row', gap: 6, marginTop: 16 },
  seg: { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 6, alignItems: 'center' },
  bar: { flexDirection: 'row', gap: 3, marginTop: 18, height: 10 },
  barSeg: { borderRadius: 5, overflow: 'hidden' },
  barSegOn: { transform: [{ scaleY: 1.4 }] },
  barFill: { height: '100%' },
  segText: { fontSize: 13, fontWeight: '800' },
  timelineNote: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  today: { marginTop: 14, backgroundColor: colors.cardAlt, borderRadius: 12, padding: 12 },
  todayDone: { backgroundColor: '#12241F' },
  todayText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  statsRow: { flexDirection: 'row', marginTop: 14 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800', ...pixelBold },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  streakHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 16, gap: 8 },
  streakCount: { color: colors.fire, fontSize: 13, fontWeight: '800', marginBottom: 6 },
  blocks: { flexDirection: 'row', gap: 6 },
  block: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.cardAlt,
  },
  blockOn: { backgroundColor: '#2E1C10', borderColor: colors.fire },
  blockNext: { borderColor: colors.fire, borderStyle: 'dashed' },
  blockText: { color: colors.muted, fontSize: 14, fontWeight: '800', ...numBold },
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
