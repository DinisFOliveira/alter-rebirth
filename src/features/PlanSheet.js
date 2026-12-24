import React, { useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, IconButton, KeyboardDoneBar, PageSheet } from './components';
import { DayGrid } from './diarySheets';
import { useNow } from './now';
import PlanFields from './PlanFields';
import { daysBetween, parseDay } from './dates';
import { LIGHTEST_TEXT, NumberField, fmt, fmtKg, fmtRate, heldText } from './planUi';
import {
  PHASE_INFO,
  activityOf,
  allInbody,
  basalKcal,
  bodyChange,
  cutRecommendation,
  dayTargets,
  isCustomPlan,
  nextInbody,
  nextPhaseChange,
  paceWord,
  planPhases,
  projectWeight,
  shortDate,
  trendStatus,
  weekAverage,
} from './plan';
import { addDays, dayKey, useStore } from './store';
import { SheetScroll, SheetTitle } from './sheets';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';

function Row({ label, value, color = colors.text }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  );
}

/** InBody results listed before "All results". */
const SCANS_SHOWN = 6;

const signed = (kg) => `${kg < 0 ? '−' : '+'}${fmtKg(Math.abs(kg))} kg`;

/** What the scale alone can't tell: how much of the change is muscle and how much is fat. */
function BodyChange({ from, to }) {
  const { lean, fat } = bodyChange(from, to);
  return (
    <View style={styles.change} accessible accessibilityLabel={`Since ${shortDate(from.day)}: ${signed(lean)} of muscle and water, ${signed(fat)} of fat`}>
      <Text style={styles.small}>{`Since ${shortDate(from.day)}`}</Text>
      <View style={styles.changeRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.changeValue, { color: lean >= 0 ? colors.accent2 : colors.fire }]}>{signed(lean)}</Text>
          <Text style={styles.small}>muscle and water</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.changeValue, { color: fat <= 0 ? colors.accent2 : colors.text }]}>{signed(fat)}</Text>
          <Text style={styles.small}>fat</Text>
        </View>
      </View>
    </View>
  );
}

/** The 2-week trend in words, and their color. */
function trendText(trend) {
  if (trend.rate == null) return ['Not enough weigh-ins yet', colors.muted];
  if (trend.status === 'ok') return ['On track', colors.accent2];
  const word = paceWord(trend);
  return [word[0].toUpperCase() + word.slice(1), colors.fire];
}

/** The whole plan (the year plan or your own): phases, targets, maintenance, weight trend, InBody and when to cut. */
export default function PlanSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <PlanBody onClose={onClose} />
    </PageSheet>
  );
}

function PlanBody({ onClose }) {
  const { state, addInbody, deleteInbody, startCut, undoCut } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const t = dayTargets(state, today);
  const phase = t.phase;
  const m = t.maintenance;
  const trend = trendStatus(state, today);
  const [trendWord, trendColor] = trendText(trend);
  const thisWeek = weekAverage(state.body, today);
  const lastWeek = weekAverage(state.body, dayKey(addDays(now, -7)));
  const custom = isCustomPlan(state.plan);
  const rec = custom ? null : cutRecommendation(state, today);
  const scans = allInbody(state);
  const [allScans, setAllScans] = useState(false);
  const shownScans = [...(allScans ? scans : scans.slice(-SCANS_SHOWN))].reverse();
  const [ibDay, setIbDay] = useState(today); // the day of the scan being typed in
  const [picking, setPicking] = useState(false);
  const ib = nextInbody(state, today);
  const [fatPct, setFatPct] = useState(null);
  const [ibWeight, setIbWeight] = useState(state.body.weights[today] ?? null);
  const startedCut = state.plan.cutStarts?.[phase.cycle.key];
  const change = nextPhaseChange(state, today);
  const projected = change ? projectWeight(state, today, change.day) : null;

  const recentWeights = Object.entries(state.body.weights)
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, 7);

  const confirmStartCut = () =>
    Alert.alert(
      'Start the cut today?',
      `Calories drop to maintenance − 360 and protein goes up to ${PHASE_INFO.cut.proteinPerKg} g/kg. Maintenance stays frozen for 14 days.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start the cut', onPress: () => startCut(today) },
      ]
    );

  const confirmDelete = (day) =>
    Alert.alert('Delete this InBody result?', shortDate(day), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteInbody(day) },
    ]);

  const pickScanDay = (day) => {
    setIbDay(day);
    setIbWeight(state.body.weights[day] ?? null);
    setPicking(false);
  };

  const saveInbody = () => {
    Keyboard.dismiss();
    if (fatPct == null || ibWeight == null) return;
    addInbody({ day: ibDay, fatPct, weight: ibWeight });
    setFatPct(null);
    setIbDay(today);
    setIbWeight(state.body.weights[today] ?? null);
  };

  let maintenanceText;
  if (m.source === 'measured') {
    maintenanceText = `Measured from the last 28 days: you ate ${fmt(m.avgKcal)} kcal a day on average and your weight moved ${fmtRate(m.rate)}.`;
  } else if (m.source === 'frozen') {
    maintenanceText = `Frozen until ${shortDate(m.frozenUntil)}. The first 14 days of a phase move water and glycogen, not fat.`;
  } else {
    maintenanceText = `Your starting estimate (basal ~${fmt(basalKcal(state.plan))} kcal × ${activityOf(state.plan)}; change it under Starting point). It is replaced by your measured maintenance after 4 weeks of logged food and weigh-ins.`;
  }

  return (
    <View style={styles.screen}>
      <SheetScroll header={<SheetTitle onClose={onClose}>{custom ? 'Your plan' : 'Year plan'}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
        {/* Cycle */}
        <Text style={styles.section}>{custom ? `YOUR PLAN · ${state.plan.name.toUpperCase()}` : `CYCLE ${phase.cycle.key}`}</Text>
        {custom ? (
          <Card>
            {planPhases(state.plan).map((p) => {
              const info = PHASE_INFO[p.key];
              const on = !phase.pending && !phase.after && p.index === phase.index;
              const e = p.entry;
              return (
                <View key={p.index} style={[styles.phaseRow, on && { borderColor: info.color, backgroundColor: colors.cardAlt }]}>
                  <View style={[styles.dot, { backgroundColor: info.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.phaseName, { color: info.color }]}>
                      {p.index + 1}. {info.name}
                      {on ? '  · now' : ''}
                    </Text>
                    <Text style={styles.phaseMeta}>
                      {`${shortDate(p.since)} → ${shortDate(p.until)} · ${e.days} days · ${e.kcal > 0 ? '+' : ''}${e.kcal || '±0'} kcal · ${e.protein} g/kg protein · ${fmtRate(e.rate[0])} to ${fmtRate(e.rate[1])}`}
                    </Text>
                  </View>
                </View>
              );
            })}
            <Text style={[styles.small, { marginTop: 8 }]}>
              {phase.pending
                ? `Starts ${shortDate(phase.cycle.start)}. Until then, calories stay at maintenance.`
                : phase.after
                  ? 'Your plan is complete: calories stay at maintenance. Make your next plan in Settings → Your plan.'
                  : 'To change your plan, make a new one in Settings → Your plan.'}
            </Text>
          </Card>
        ) : (
        <Card>
          {['build', 'cut', 'maintain'].map((k) => {
            const info = PHASE_INFO[k];
            const on = k === phase.key;
            const dates =
              k === 'build'
                ? `${shortDate(phase.cycle.start)} → ${startedCut ? shortDate(dayKey(addDays(parseDay(startedCut), -1))) : 'the cut'}`
                : k === 'cut'
                  ? `${startedCut ? shortDate(startedCut) : rec.enough ? `${shortDate(rec.from)}–${shortDate(rec.to)}` : `≈ ${shortDate(rec.best)}`} → 31 May`
                  : '1 Jun → 31 Aug';
            return (
              <View key={k} style={[styles.phaseRow, on && { borderColor: info.color, backgroundColor: colors.cardAlt }]}>
                <View style={[styles.dot, { backgroundColor: info.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.phaseName, { color: info.color }]}>
                    {info.name}
                    {on ? '  · now' : ''}
                  </Text>
                  <Text style={styles.phaseMeta}>
                    {dates} · {info.adjust > 0 ? '+' : ''}
                    {info.adjust || '±0'} kcal · {info.proteinPerKg} g/kg protein
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
        )}

        {/* Targets */}
        <Text style={styles.section}>TODAY</Text>
        <Card>
          <Row label="Calories" value={`${fmt(t.kcal)} kcal`} color={t.info.color} />
          <Row label="Protein" value={`${t.protein} g  (${t.info.proteinPerKg} × ${fmtKg(t.weight)} kg)`} />
          <Row label="Fat" value={`${t.fat} g  (≥ 25% of kcal)`} />
          <Row label="Carbs" value={`${t.carbs} g  (the rest)`} />
          <View style={styles.divider} />
          <Row label="Maintenance" value={`${fmt(m.value)} kcal`} />
          <Text style={styles.small}>{maintenanceText}</Text>
          {t.lightest ? <Text style={[styles.small, { marginTop: 8 }]}>{LIGHTEST_TEXT}</Text> : null}
          {t.changes.length || t.held ? (
            <>
              <View style={styles.divider} />
              <Text style={styles.label}>Monday adjustments this phase</Text>
              {t.changes.map((c) => (
                <Text key={c.day} style={styles.small}>
                  {shortDate(c.day)}: {c.step > 0 ? '+' : ''}
                  {c.step} kcal (trend {fmtRate(c.rate)})
                </Text>
              ))}
              {t.held ? (
                <Text style={styles.small}>
                  {shortDate(t.held.day)}: kept at {fmt(t.kcal)}. {heldText(t.held)}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={[styles.small, { marginTop: 8 }]}>
              Calories only change on Mondays, by up to 150 kcal, when your 2-week trend is outside {fmtRate(t.info.range[0])} to{' '}
              {fmtRate(t.info.range[1])}.
            </Text>
          )}
        </Card>

        {/* Weight */}
        <Text style={styles.section}>WEIGHT</Text>
        <Card>
          <Row label="This week (avg)" value={thisWeek ? `${fmtKg(thisWeek.kg)} kg · ${thisWeek.count} weigh-in${thisWeek.count === 1 ? '' : 's'}` : '–'} />
          <Row
            label="Last week (avg)"
            value={lastWeek ? `${fmtKg(lastWeek.kg)} kg${thisWeek ? `  (${fmtRate(thisWeek.kg - lastWeek.kg)})` : ''}` : '–'}
          />
          <Row label="2-week trend" value={trend.rate == null ? '–' : fmtRate(trend.rate)} color={trendColor} />
          <Text style={[styles.small, { color: trendColor }]}>
            {trendWord} · aim {fmtRate(trend.range[0])} to {fmtRate(trend.range[1])}
          </Text>
          {projected != null ? <Row label={`At this rate on ${shortDate(change.day)}`} value={`≈ ${fmtKg(projected)} kg`} /> : null}
          {recentWeights.length ? (
            <View style={styles.weights}>
              {recentWeights.map(([k, kg]) => (
                <View key={k} style={styles.weightChip}>
                  <Text style={styles.weightDay}>{shortDate(k)}</Text>
                  <Text style={styles.weightKg}>{fmtKg(kg)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.small, { marginTop: 8 }]}>Log your fasted weight every morning in Train → Calories.</Text>
          )}
        </Card>

        {/* InBody */}
        <Text style={styles.section}>INBODY</Text>
        <Card>
          <Text style={styles.small}>
            Every 2 weeks, same machine, same time, fasted.{' '}
            {ib.last ? `Next one: ${ib.due <= today ? 'due now' : shortDate(ib.due)}.` : 'Add your first result.'}
          </Text>
          {scans.length > 1 ? <BodyChange from={scans[0]} to={scans[scans.length - 1]} /> : null}
          {shownScans.map((x) => (
            <View key={x.day} style={styles.ibRow}>
              <Text style={styles.ibText}>
                {shortDate(x.day)} · {fmtKg(x.weight)} kg · {x.fatPct}% · {fmtKg((x.weight * x.fatPct) / 100)} kg fat
              </Text>
              <IconButton icon="trash-outline" label={`Delete InBody result from ${shortDate(x.day)}`} onPress={() => confirmDelete(x.day)} />
            </View>
          ))}
          {scans.length > SCANS_SHOWN && !allScans ? (
            <Pressable onPress={() => setAllScans(true)} accessibilityRole="button" style={styles.more}>
              <Text style={styles.moreText}>{`All ${scans.length} results`}</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setPicking((p) => !p)}
            accessibilityRole="button"
            accessibilityLabel={`Day of the scan: ${ibDay === today ? 'today' : shortDate(ibDay)}`}
            accessibilityState={{ expanded: picking }}
            style={styles.more}>
            <Text style={styles.moreText}>{ibDay === today ? 'Scanned today · change the day' : `Scanned on ${shortDate(ibDay)} · change`}</Text>
          </Pressable>
          {picking ? (
            <DayGrid selected={ibDay} today={today} oldest={dayKey(addDays(now, -365))} logged={(d) => scans.some((x) => x.day === d)} onPick={pickScanDay} />
          ) : null}
          <View style={[styles.fields, { marginTop: 10 }]}>
            <NumberField label="Body fat" unit="%" value={fatPct} decimals={1} min={3} max={60} live onCommit={setFatPct} />
            <NumberField label="Weight" unit="kg" value={ibWeight} decimals={1} min={30} max={250} live onCommit={setIbWeight} />
          </View>
          <Button
            label={ibDay === today ? "Save today's InBody" : `Save the InBody of ${shortDate(ibDay)}`}
            disabled={fatPct == null || ibWeight == null}
            onPress={saveInbody}
            style={{ marginTop: 10 }}
          />
          <Text style={[styles.small, { marginTop: 8 }]}>
            Started at {state.plan.startFatPct}% · {custom ? 'your goal' : 'target at the end of the cut'} ≈ {state.plan.targetFatPct}% (for information only).
          </Text>
        </Card>

        {/* Cut (the year plan only: your own plan has its dates) */}
        {custom ? null : (
        <>
        <Text style={styles.section}>WHEN TO CUT</Text>
        <Card>
          {phase.key === 'build' ? (
            <>
              {rec.enough ? (
                <>
                  <Row label="Start the cut" value={`${shortDate(rec.from)} – ${shortDate(rec.to)}`} color={PHASE_INFO.cut.color} />
                  <Row label="Best guess" value={shortDate(rec.best)} />
                  <Text style={styles.small}>
                    {`You're gaining about ${fmtRate(rec.f)} of fat. The cut loses about 0.29 kg of fat a week, so starting then clears it by 31 May.`}
                  </Text>
                </>
              ) : (
                <>
                  <Row label="Start the cut" value={`${shortDate(rec.best)} (calendar)`} color={PHASE_INFO.cut.color} />
                  <Text style={styles.small}>
                    Not enough InBody data yet: {rec.count}/4 results over {Math.floor(rec.spanDays / 7)}/6 weeks. Until then the
                    plan uses the calendar date.
                  </Text>
                </>
              )}
              <Text style={[styles.small, { marginTop: 6 }]}>
                {`Allowed: ${shortDate(rec.window.earliest)} – ${shortDate(rec.window.latest)}. If you haven't started by ${shortDate(rec.window.latest)}, the cut starts automatically.`}
              </Text>
              {today >= rec.window.earliest ? (
                <Button
                  label="Start the cut today"
                  color={PHASE_INFO.cut.color}
                  outline={today < rec.best}
                  onPress={confirmStartCut}
                  style={{ marginTop: 12 }}
                />
              ) : null}
            </>
          ) : phase.key === 'cut' ? (
            <>
              <Row label="Cut started" value={shortDate(phase.since)} color={PHASE_INFO.cut.color} />
              <Row label="Ends" value="31 May" />
              <Row label="Weeks left" value={String(Math.ceil(daysBetween(today, phase.cycle.end) / 7))} />
              {startedCut && daysBetween(startedCut, today) < 7 ? (
                <Pressable onPress={() => undoCut(today)} accessibilityRole="button" style={styles.undo}>
                  <Text style={styles.undoText}>Started by mistake? Go back to building</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <Text style={styles.small}>The cut is done. Maintain until 31 August; the next build starts on 1 September.</Text>
          )}
        </Card>
        </>
        )}

        <Text style={styles.section}>STARTING POINT</Text>
        <Card>
          <Text style={[styles.small, { marginBottom: 10 }]}>Plan started {shortDate(state.plan.firstStart)}. Fix a number here if it was wrong.</Text>
          <PlanFields />
        </Card>
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingBottom: 48 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  phaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  phaseName: { fontSize: 16, fontWeight: '800' },
  phaseMeta: { color: colors.muted, fontSize: 12, marginTop: 2, lineHeight: 17 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 5, gap: 12 },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowValue: { fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 10 },
  label: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  weights: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  weightChip: { backgroundColor: colors.cardAlt, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  weightDay: { color: colors.muted, fontSize: 11 },
  weightKg: { color: colors.text, fontSize: 15, fontWeight: '700' },
  change: { backgroundColor: colors.cardAlt, borderRadius: 14, padding: 12, marginTop: 10, marginBottom: 4 },
  changeRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  changeValue: { fontSize: 20, fontWeight: '800' },
  more: { minHeight: MIN_TAP, justifyContent: 'center' },
  moreText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  ibRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  ibText: { color: colors.text, fontSize: 14, flex: 1 },
  fields: { flexDirection: 'row', gap: 8 },
  undo: { minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'center', marginTop: 4 },
  undoText: { color: colors.muted, fontSize: 13, textDecorationLine: 'underline' },
}));
