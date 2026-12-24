import React, { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, ProgressBar } from './components';
import GoalSetupSheet from './GoalSetupSheet';
import { daysBetween } from './dates';
import { TabContext } from './nav';
import { goalStatus, remaining, weeklyLabel } from './nutrition';
import { PHASE_INFO, phasePreview, planPhases, shortDate } from './plan';
import { fmt, fmtKg } from './planUi';
import { programStatus } from './program';
import { progression } from './progression';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, pixel, numBold } from './theme';

const EVENT_ICON = {
  near: '🟡', miss: '❌', relapse: '💀', heal: '💚', streak: '🔥', rest: '🌧️', workout: '🏋️', comeback: '💪', redeem: '🔁' };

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
          strokeLinecap={pct > 0 ? 'round' : 'butt'}
          strokeDasharray={`${c * pct} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Your own goal in place of the plan's phases: how far you've come and how long is left. */
function GoalTop({ goal, color }) {
  const { from, now, to, done, weeks, days, reached, lightest } = goal;
  // Once you're there the pace is 0, so which way it went comes from the two weights.
  const way = Math.sign(goal.weekly) || Math.sign((to ?? now) - from) || 1;
  const moved = Math.max(0, way * (now - from));
  const title = lightest ? 'Time to hold' : reached ? 'Goal reached' : goal.weekly ? weeklyLabel(goal.weekly) : 'Hold your weight';
  const text = lightest
    ? `${fmtKg(now)} kg is as light as is healthy for your height. Calories hold you there.`
    : reached
      ? `You're at ${fmtKg(to)} kg. Calories hold you there.`
      : to != null
        ? `${fmtKg(now)} kg now, ${fmtKg(to)} kg ${weeks ? `in about ${weeks} ${weeks === 1 ? 'week' : 'weeks'}` : 'to get to'}`
        : `${fmtKg(now)} kg now, ${fmtKg(from)} kg at the start`;
  return (
    <>
      <View style={styles.header}>
        <Text style={styles.kicker}>YOUR GOAL</Text>
        {days ? <Text style={styles.kicker}>DAY {days}</Text> : null}
      </View>
      <View style={styles.main}>
        <Ring value={done ?? 1} color={color} accessible accessibilityLabel={done == null ? `${title}. ${text}` : `${fmtKg(moved)} of ${fmtKg(Math.abs(to - from))} kg`}>
          <Text style={[styles.dayLabel, { color }]} maxFontSizeMultiplier={1.2}>
            {done == null ? 'NOW' : way < 0 ? 'LOST' : 'GAINED'}
          </Text>
          <Text style={[styles.day, styles.kcal]} maxFontSizeMultiplier={1.2}>
            {fmtKg(done == null ? now : moved)}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            {done == null ? 'kg' : `of ${fmtKg(Math.abs(to - from))} kg`}
          </Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text style={[styles.phase, { color }]}>{title}</Text>
          <Text style={styles.phaseDesc}>{text}</Text>
        </View>
      </View>
    </>
  );
}

/** Your goal on the Alter screen: the plan's cycle (build, cut, maintain, or your own phases) or a weight you chose. */
export default function ProgramCard() {
  const { state } = useStore();
  const openTab = useContext(TabContext);
  const [setup, setSetup] = useState(false);
  // The phase you tapped to look at (a key, or an index in your own plan); null is the one you're in.
  const [picked, setPicked] = useState(null);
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

  // Looking at another phase changes this card only: the plan and your calories stay as they are.
  const here = run.pending || run.after ? null : run.custom ? run.phaseIndex : run.phaseKey;
  const r = remaining(state, today);
  const foodColor = r.targets.color;
  const look = picked != null && picked !== here ? phasePreview(state, picked, today) : null;
  const color = look ? look.info.color : state.nutrition?.goal?.mode === 'custom' ? foodColor : run.phase.color;
  const until = look ? daysBetween(today, look.since) : 0;
  const pick = (which) => setPicked(which === here || which === picked ? null : which);
  const shown = look ? picked : here;
  const goal = look || r.targets;
  const own = goalStatus(state, today);
  const hasGoal = !!state.nutrition?.goal;
  const kcalGoal = look ? look.kcal : r.targets.kcal + r.exercise.kcal;
  const segment = (which, info) => {
    const on = which === shown;
    return (
      <Pressable
        key={which}
        onPress={() => pick(which)}
        accessibilityRole="button"
        accessibilityLabel={`${info.name} phase${which === here ? ', the one you are in' : ''}`}
        accessibilityState={{ selected: on }}
        style={({ pressed }) => [styles.seg, { borderColor: info.color }, on && { backgroundColor: info.color }, pressed && { opacity: 0.7 }]}
      >
        <Text numberOfLines={1} style={[styles.segText, { color: on ? '#0B0B12' : info.color }]}>
          {info.name}
        </Text>
      </Pressable>
    );
  };

  const planTop = (
    <>
      <View style={styles.header}>
        <Text style={styles.kicker}>{run.custom ? 'YOUR PLAN' : `CYCLE ${run.cycle.key}`}</Text>
        <Text style={styles.kicker}>
          {run.pending ? `STARTS ${shortDate(run.cycle.start).toUpperCase()}` : run.after ? 'COMPLETE' : `DAY ${run.day} / ${run.totalDays}`}
        </Text>
      </View>

      <View style={styles.main}>
        <Ring
          value={ringValue}
          color={color}
          accessible
          accessibilityLabel={look ? `${look.info.name} phase, ${until > 0 ? `starts in ${until} days` : 'already over'}` : ringLabel}
        >
          {/* The ring has a fixed size, so these labels grow only a little with larger text. */}
          <Text style={[styles.dayLabel, { color }]} maxFontSizeMultiplier={1.2}>
            {look ? look.info.name.toUpperCase() : run.pending ? 'STARTS IN' : run.after ? 'DONE' : run.phase.name.toUpperCase()}
          </Text>
          <Text style={styles.day} maxFontSizeMultiplier={1.2}>
            {look ? (until > 0 ? until : '✓') : run.pending ? run.startsIn : run.after ? run.totalDays : run.phaseDay}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            {look
              ? until > 0
                ? `${until === 1 ? 'day' : 'days'} to go`
                : 'done'
              : run.pending
                ? run.startsIn === 1
                  ? 'day'
                  : 'days'
                : run.after
                  ? 'days'
                  : `${run.phaseDay === 1 ? 'day' : 'days'} in`}
          </Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text style={[styles.phase, { color }]}>
            {look ? `${look.info.name} phase` : run.pending ? 'Not started yet' : run.after ? 'Plan complete' : `${run.phase.name} phase`}
          </Text>
          {run.custom && !look ? (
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
      ) : (
        <View style={styles.timeline}>
          {phases ? phases.map((p) => segment(p.index, PHASE_INFO[p.key])) : ['build', 'cut', 'maintain'].map((k) => segment(k, PHASE_INFO[k]))}
        </View>
      )}
      <Text style={styles.timelineNote}>
        {look
          ? `${look.info.name} from ${look.sure ? '' : 'about '}${dateOf(look.since)} to ${dateOf(look.until)}`
          : run.custom
          ? run.pending
            ? `Starts ${shortDate(run.cycle.start)} · ${run.totalDays} days, ${phases.length} ${phases.length === 1 ? 'phase' : 'phases'}`
            : run.after
              ? 'Make your next plan in Settings → Your plan'
              : `${run.phase.name} since ${shortDate(run.phaseSince)} · the plan ends ${dateOf(phases[phases.length - 1].until)}`
          : run.phaseKey === 'build'
            ? `Building since ${shortDate(run.phaseSince)} · the cut ends 31 May`
            : run.phaseKey === 'cut'
              ? `Cutting since ${shortDate(run.phaseSince)} · ends 31 May`
              : 'Maintaining until 31 Aug · next build starts 1 Sept'}
      </Text>
    </>
  );

  return (
    <Card>
      {own ? <GoalTop goal={own} color={color} /> : hasGoal ? planTop : (
        <>
          <Text style={[styles.phase, { color: colors.text }]}>🎯 What are you after?</Text>
          <Text style={styles.phaseDesc}>Lose fat, build muscle or hold. A few questions and your calories are yours, not a guess.</Text>
          <Button label="Set my goal" onPress={() => setSetup(true)} style={{ marginTop: 12 }} />
        </>
      )}

      {/* Today's food against your goal; for a phase you're only looking at, what its days would be. */}
      {hasGoal ? (
      <View style={[styles.main, styles.food]}>
        <Ring
          value={look ? 1 : r.food.kcal / Math.max(1, kcalGoal)}
          color={color}
          accessible
          accessibilityLabel={look ? `${fmt(kcalGoal)} kcal a day` : `${fmt(r.food.kcal)} of ${fmt(kcalGoal)} kcal today`}
        >
          <Text style={[styles.dayLabel, { color }]} maxFontSizeMultiplier={1.2}>
            KCAL
          </Text>
          <Text style={[styles.day, styles.kcal]} maxFontSizeMultiplier={1.2}>
            {fmt(look ? kcalGoal : r.food.kcal)}
          </Text>
          <Text style={styles.of} maxFontSizeMultiplier={1.2}>
            {look ? 'a day' : `of ${fmt(kcalGoal)}`}
          </Text>
        </Ring>
        <View style={styles.macros}>
          {[
            ['Protein', r.food.protein, goal.protein],
            ['Carbs', r.food.carbs, goal.carbs],
            ['Fat', r.food.fat, goal.fat],
          ].map(([label, got, want]) => (
            <View key={label} accessible accessibilityLabel={look ? `${label}: ${fmt(want)} grams a day` : `${label}: ${fmt(got)} of ${fmt(want)} grams`}>
              <View style={styles.macroRow}>
                <Text style={[styles.macroName, { color }]}>{label}</Text>
                <Text style={styles.macroValue}>{look ? `${fmt(want)} g` : `${fmt(got)} / ${fmt(want)} g`}</Text>
              </View>
              <ProgressBar value={look ? 1 : want ? got / want : 0} color={color} height={4} />
            </View>
          ))}
        </View>
      </View>
      ) : null}

      <Pressable onPress={() => openTab?.('today')} accessibilityRole="button" accessibilityHint="Opens today's habits" style={({ pressed }) => [styles.today, run.todayDone && styles.todayDone, pressed && { opacity: 0.7 }]}>
        <Text style={styles.todayText}>
          {run.todayDone
            ? '✅ Perfect day! All core habits done.'
            : run.coreCount === 0
              ? 'Pick your core habits ›'
              : `Today: ${run.todayCoreDone}/${run.coreCount} core habits done ›`}
        </Text>
      </Pressable>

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

      <GoalSetupSheet visible={setup} onClose={() => setSetup(false)} />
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
  food: { marginTop: 18 },
  kcal: { fontSize: 28, lineHeight: 34 },
  macros: { flex: 1, gap: 12 },
  macroRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8, marginBottom: 5 },
  macroName: { fontSize: 14, fontWeight: '700' },
  macroValue: { color: colors.text, fontSize: 13, ...numBold },
  timeline: { flexDirection: 'row', gap: 6, marginTop: 16 },
  seg: { flex: 1, minHeight: MIN_TAP, borderWidth: 1.5, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  bar: { flexDirection: 'row', gap: 3, marginTop: 18, height: 10 },
  barSeg: { borderRadius: 5, overflow: 'hidden' },
  barSegOn: { transform: [{ scaleY: 1.4 }] },
  barFill: { height: '100%' },
  segText: { fontSize: 13, fontWeight: '800' },
  timelineNote: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  today: { marginTop: 14, backgroundColor: colors.cardAlt, borderRadius: 12, padding: 12, minHeight: MIN_TAP, justifyContent: 'center' },
  todayDone: { backgroundColor: '#12241F' },
  todayText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  subTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6, ...pixel },
  event: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
  eventText: { color: colors.text, fontSize: 13, flex: 1 },
  eventXp: { fontSize: 13, fontWeight: '800' },
});
