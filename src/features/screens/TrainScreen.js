import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, IconButton, KEYBOARD_DONE, KeyboardDoneBar, ProgressBar, PromptModal, Title, showActions } from '../components';
import { shortDate } from '../plan';
import { parseNumber, fmt } from '../planUi';
import { useNow } from '../now';
import { PR_XP, WORKOUT_XP } from '../progression';
import { costPerWorkout } from '../life';
import CaloriesView from '../CaloriesView';
import { dayKey, useStore } from '../store';
import { useBarScroll } from '../nav';
import { colors, MIN_TAP, textOn, num, TAB_BAR_SPACE } from '../theme';
import {
  MUSCLES,
  TRAINING_SPLITS,
  WEEKLY_MAX,
  bestE1rm,
  daysSinceTraining,
  e1rm,
  STALL_TIPS,
  exerciseInfo,
  isStalled,
  lastTime,
  nextTemplate,
  prsOn,
  recentSessions,
  sessionSummary,
  sessionsPerWeek,
  splitOf,
  splitTemplates,
  suggestion,
  templateFor,
  warmupSets,
  weekVolume,
} from '../training';

const fmtSet = (s) => `${s.kg > 0 ? `${s.kg} kg` : 'BW'} × ${s.reps}`;
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** Counts up from your last set, so you rest long enough (and not too long). */
function RestTimer({ since, target, onDismiss }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let buzzed = false;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (!buzzed && n - since >= target * 1000) {
        buzzed = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    }, 1000);
    return () => clearInterval(t);
  }, [since, target]);
  const sec = Math.max(0, Math.floor((now - since) / 1000));
  const ready = sec >= target;
  return (
    <View style={[styles.rest, ready && { borderColor: colors.accent2 }]}>
      <Text style={[styles.restText, ready && { color: colors.accent2 }]} accessibilityLiveRegion="polite">
        ⏱ Rest {clock(sec)} / {clock(target)}
        {ready ? '  ·  Next set!' : ''}
      </Text>
      <IconButton icon="close" label="Hide the rest timer" onPress={onDismiss} size={18} />
    </View>
  );
}

function ExerciseBlock({ ex, day, training, finished, onAddSet, onRemoveSet, onRemove }) {
  const info = exerciseInfo(ex.name);
  const last = lastTime(training, ex.name, day);
  const tip = suggestion(ex.name, last);
  const stalled = isStalled(training, ex.name, day);
  const best = bestE1rm(training, ex.name, day);
  const lastKg = ex.sets.length ? ex.sets[ex.sets.length - 1].kg : null;
  const defaultKg = lastKg ?? tip.kg;
  const [kgDraft, setKgDraft] = useState(null);
  const [reps, setReps] = useState('');
  const kgText = kgDraft ?? (defaultKg != null ? String(defaultKg) : '');
  const done = ex.sets.length >= ex.planned;
  const lastSet = ex.sets.length ? ex.sets[ex.sets.length - 1] : null;
  // Warm-ups follow the weight in the field, so they change if you type a different one.
  const workKg = parseNumber(kgText || '', 0, 500);
  const warmups = ex.sets.length === 0 && !finished ? warmupSets(ex.name, workKg) : [];

  const logSet = (set) => {
    const pr = best > 0 && e1rm(set.kg, set.reps) > best;
    Haptics.notificationAsync(pr ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    onAddSet(set, info.rest);
  };

  const add = () => {
    const kg = parseNumber(kgText || '0', 0, 500);
    const r = parseNumber(reps, 1, 100);
    if (kg == null || kg === undefined || r == null || r === undefined) {
      Alert.alert('Weight and reps', 'Enter the weight (0 for bodyweight) and the reps you did.');
      return;
    }
    logSet({ kg: Math.round(kg * 10) / 10, reps: Math.round(r) });
    setReps('');
    setKgDraft(null);
  };

  return (
    <View style={styles.exercise}>
      <View style={styles.exHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.exName}>
            {done ? '✅ ' : ''}
            {ex.name}
          </Text>
          <Text style={styles.exMeta}>
            {ex.sets.length}/{ex.planned} sets · {info.reps[0]}–{info.reps[1]} reps · 1–3 left in the tank
          </Text>
        </View>
        {!finished ? <IconButton icon="ellipsis-horizontal" label={`More options for ${ex.name}`} onPress={onRemove} /> : null}
      </View>

      <Text style={styles.last}>
        {last ? `Last (${shortDate(last.day)}): ${last.sets.map(fmtSet).join(', ')}` : 'First time logging this one'}
      </Text>
      {!finished ? <Text style={[styles.tip, tip.up && { color: colors.accent2 }]}>{tip.up ? '⬆️ ' : '🎯 '}{tip.text}</Text> : null}
      {!finished && stalled ? (
        <View style={styles.stall}>
          <Text style={styles.stallTitle}>⚠️ No progress here in 3 sessions</Text>
          {STALL_TIPS.map((t) => (
            <Text key={t} style={styles.stallText}>
              • {t}
            </Text>
          ))}
        </View>
      ) : null}
      {warmups.length ? (
        <Text style={styles.warmup}>
          🔥 Warm up first: {warmups.map((w) => `${w.kg} × ${w.reps}`).join(' · ')}
          <Text style={styles.warmupNote}>  (don&apos;t log these)</Text>
        </Text>
      ) : null}

      {ex.sets.length ? (
        <View style={styles.sets}>
          {ex.sets.map((s, i) => {
            const isPr = best > 0 && e1rm(s.kg, s.reps) > best;
            return (
              <Pressable
                key={`${i}-${s.kg}-${s.reps}`}
                onPress={finished ? undefined : () => onRemoveSet(i)}
                accessibilityRole={finished ? 'text' : 'button'}
                accessibilityLabel={`Set ${i + 1}: ${fmtSet(s)}${isPr ? ', personal record' : ''}`}
                accessibilityHint={finished ? undefined : 'Opens options to delete this set'}
                style={[styles.setChip, isPr && styles.prChip]}
              >
                <Text style={styles.setText}>
                  {isPr ? '🏆 ' : ''}
                  {fmtSet(s)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {!finished ? (
        <View style={styles.inputRow}>
          <View style={styles.inputWrap}>
            <TextInput
              value={kgText}
              onChangeText={setKgDraft}
              keyboardType="decimal-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              placeholder="–"
              placeholderTextColor={colors.muted}
              accessibilityLabel={`Weight for ${ex.name} in kilograms`}
              style={styles.input}
              maxLength={5}
            />
            <Text style={styles.unit}>kg</Text>
          </View>
          <View style={styles.inputWrap}>
            <TextInput
              value={reps}
              onChangeText={setReps}
              keyboardType="number-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              placeholder="–"
              placeholderTextColor={colors.muted}
              accessibilityLabel={`Reps for ${ex.name}`}
              style={styles.input}
              maxLength={3}
              returnKeyType="done"
              onSubmitEditing={add}
            />
            <Text style={styles.unit}>reps</Text>
          </View>
          <Pressable
            onPress={add}
            accessibilityRole="button"
            accessibilityLabel={`Log set ${ex.sets.length + 1} of ${ex.name}`}
            style={({ pressed }) => [styles.addSet, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.addSetText}>+ Set</Text>
          </Pressable>
        </View>
      ) : null}
      {!finished && lastSet && !done ? (
        <Pressable
          onPress={() => logSet(lastSet)}
          accessibilityRole="button"
          accessibilityLabel={`Repeat the last set: ${fmtSet(lastSet)}`}
          style={({ pressed }) => [styles.repeat, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={styles.repeatText}>↻ Same again: {fmtSet(lastSet)}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function TrainScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const store = useStore();
  const { state } = store;
  const today = dayKey(useNow());
  const training = state.training;
  const session = training.sessions[today];
  const week = weekVolume(training, today);
  const suggested = nextTemplate(training, today);
  const [pick, setPick] = useState(null);
  const chosen = pick ?? suggested;
  const [rest, setRest] = useState(null);
  const [addingExercise, setAddingExercise] = useState(false);
  const [openDay, setOpenDay] = useState(null);
  const sinceLast = daysSinceTraining(training, today);
  const recent = recentSessions(training).filter((d) => d !== today || session?.finished);
  const loggedSets = session ? session.exercises.reduce((n, e) => n + e.sets.length, 0) : 0;
  const prsToday = session ? prsOn(training, today) : [];
  const cost = costPerWorkout(state, today);
  const view = state.prefs?.trainView === 'calories' ? 'calories' : 'workout';

  const start = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    store.startWorkout(today, chosen);
    setPick(null);
  };

  const finish = () =>
    Alert.alert('Finish the workout?', `${loggedSets} sets logged. This ticks "Gym for 1 hour" and gives +${WORKOUT_XP + PR_XP * prsToday.length} XP.`, [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Finish',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          store.finishWorkout(today);
          setRest(null);
        },
      },
    ]);

  const sessionMenu = () =>
    showActions(templateFor(session.template)?.name || 'Workout', [
      ...(loggedSets === 0
        ? splitTemplates(training).filter((t) => t.key !== session.template).map((t) => ({
            label: `Switch to ${t.name}`,
            onPress: () => store.startWorkout(today, t.key),
          }))
        : []),
      session.finished ? { label: 'Reopen the workout', onPress: () => store.reopenWorkout(today) } : null,
      {
        label: 'Delete this workout',
        destructive: true,
        onPress: () =>
          Alert.alert('Delete the workout?', 'Every set logged today is removed.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => store.deleteWorkout(today) },
          ]),
      },
    ].filter(Boolean));

  return (
    <ScrollView
      {...barScroll}
      contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      <Title sub={view === 'calories' ? undefined : `This week: ${week.sessions}/${sessionsPerWeek(training)} sessions · ${TRAINING_SPLITS[splitOf(training)].label.toLowerCase()}`}>Train</Title>
      <View style={styles.switch} accessibilityRole="tablist">
        {[
          ['workout', '🏋️ Workout'],
          ['calories', '🍽️ Calories'],
        ].map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => store.setPref('trainView', k)}
            accessibilityRole="tab"
            aria-selected={view === k}
            style={[styles.switchBtn, view === k && styles.switchOn]}
          >
            <Text style={[styles.switchText, view === k && { color: colors.text }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {view === 'calories' ? <CaloriesView /> : (
      <>

      {!session && sinceLast != null && sinceLast >= 3 ? (
        <View style={styles.nudge}>
          <Text style={styles.nudgeText}>
            {sinceLast} days since your last session. Muscle is built and kept by training: get in there today.
          </Text>
        </View>
      ) : null}

      {!session ? (
        <Card>
          <Text style={styles.cardTitle}>{"Today's workout"}</Text>
          <Text style={styles.muted}>Next in your rotation: {templateFor(suggested).name}</Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Workout">
            {splitTemplates(training).map((t) => {
              const on = t.key === chosen;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setPick(t.key)}
                  accessibilityRole="radio"
                  aria-selected={on}
                  accessibilityLabel={`${t.name}${t.key === suggested ? ', next in rotation' : ''}`}
                  style={[styles.chip, on && { backgroundColor: colors.accent }]}
                >
                  <Text style={[styles.chipText, on && { color: textOn(colors.accent) }]}>
                    {t.name}
                    {t.key === suggested ? ' ★' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.preview}>{templateFor(chosen).exercises.map(([n, sets]) => `${n} ${sets}×`).join(' · ')}</Text>
          <Button label={`Start ${templateFor(chosen).name}`} onPress={start} style={{ marginTop: 14 }} />
        </Card>
      ) : (
        <Card style={session.finished ? { borderColor: colors.accent2 } : undefined}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>
                {session.finished ? '✅ ' : '🏋️ '}
                {templateFor(session.template)?.name || 'Workout'}
              </Text>
              <Text style={styles.muted}>
                {session.finished ? 'Done for today. Eat, sleep, grow.' : `${loggedSets} sets logged · tap a set to delete it`}
              </Text>
            </View>
            <IconButton icon="ellipsis-horizontal" label="Workout options" onPress={sessionMenu} />
          </View>

          {prsToday.length ? (
            <Text style={styles.alterPr} accessibilityLiveRegion="polite">
              🏆 {state.alterName}: &quot;{prsToday.length === 1 ? `New record on ${prsToday[0]}! I felt that.` : `${prsToday.length} records today. We are getting strong.`}&quot;
            </Text>
          ) : null}

          {rest && !session.finished ? (
            <RestTimer key={rest.since} since={rest.since} target={rest.target} onDismiss={() => setRest(null)} />
          ) : null}

          {session.exercises.map((ex, i) => (
            <ExerciseBlock
              key={`${ex.name}-${i}`}
              ex={ex}
              day={today}
              training={training}
              finished={session.finished}
              onAddSet={(set, restSec) => {
                store.addSet(today, i, set);
                setRest({ since: Date.now(), target: restSec });
              }}
              onRemoveSet={(j) =>
                showActions(`${ex.name}, set ${j + 1}`, [
                  { label: 'Delete set', destructive: true, onPress: () => store.removeSet(today, i, j) },
                ])
              }
              onRemove={() =>
                showActions(ex.name, [
                  { label: 'Remove exercise', destructive: true, onPress: () => store.removeExercise(today, i) },
                ])
              }
            />
          ))}

          {!session.finished ? (
            <>
              <Button label="+ Add exercise" outline color={colors.accentText} onPress={() => setAddingExercise(true)} style={{ marginTop: 14 }} />
              <Button label="Finish workout" color={colors.accent2} disabled={loggedSets === 0} onPress={finish} style={{ marginTop: 10 }} />
            </>
          ) : null}
        </Card>
      )}

      <Card>
        <Text style={styles.cardTitle}>Sets this week</Text>
        <Text style={styles.muted}>Since Monday {shortDate(week.from)} · aim 10–20 per muscle</Text>
        {cost ? (
          <Text style={styles.muted}>
            {cost.each ? `Gym this month: €${cost.each.toFixed(2)} per workout (${cost.workouts} so far)` : `Gym: €${cost.fee}/month`}
          </Text>
        ) : null}
        <View style={{ gap: 10, marginTop: 12 }}>
          {Object.entries(MUSCLES).map(([key, m]) => {
            const n = week.sets[key];
            const color = n >= m.target ? colors.accent2 : n > 0 ? colors.fire : colors.cardAlt;
            return (
              <View key={key} accessible accessibilityLabel={`${m.label}: ${n} of ${m.target} sets`}>
                <View style={styles.rowBetween}>
                  <Text style={styles.muscle}>{m.label}</Text>
                  <Text style={[styles.muscleCount, n >= m.target && { color: colors.accent2 }]}>
                    {n} / {m.target}
                    {n > WEEKLY_MAX ? ' · too many' : ''}
                  </Text>
                </View>
                <ProgressBar value={n / m.target} color={color} height={6} />
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>History</Text>
        {recent.length === 0 ? <Text style={[styles.muted, { marginTop: 6 }]}>Your finished workouts show up here.</Text> : null}
        {recent.map((d) => {
          const sum = sessionSummary(training, d);
          const open = openDay === d;
          return (
            <View key={d} style={styles.historyRow}>
              <Pressable
                onPress={() => setOpenDay(open ? null : d)}
                accessibilityRole="button"
                aria-expanded={open}
                accessibilityLabel={`${sum.name} on ${shortDate(d)}: ${sum.sets} sets, ${sum.volume} kilograms total${sum.prs.length ? `, ${sum.prs.length} records` : ''}`}
                style={styles.historyHead}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyName}>
                    {sum.name} · {shortDate(d)}
                  </Text>
                  <Text style={styles.muted}>
                    {sum.sets} sets · {fmt(sum.volume)} kg moved{sum.prs.length ? ` · 🏆 ${sum.prs.length} PR` : ''}
                  </Text>
                </View>
                <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
              </Pressable>
              {open
                ? training.sessions[d].exercises
                    .filter((e) => e.sets.length)
                    .map((e) => (
                      <Text key={e.name} style={styles.historySets}>
                        {e.name}: {e.sets.map(fmtSet).join(', ')}
                      </Text>
                    ))
                : null}
            </View>
          );
        })}
      </Card>

      <Card>
        <Text style={styles.cardTitle}>How to progress</Text>
        {[
          'Stop each set with 1–3 reps left. Not to failure every set, never sloppy.',
          'Hit the top of the rep range on every set? Add weight next time. Otherwise, beat last time by one rep.',
          'Rest 2–3 min on big lifts, 1–2 min on small ones. The timer starts by itself.',
          'In the bulk you should get stronger most weeks. If you stall for 3 weeks, check food and sleep first.',
        ].map((t) => (
          <Text key={t} style={styles.rule}>
            • {t}
          </Text>
        ))}
      </Card>

      <KeyboardDoneBar />
      <PromptModal
        visible={addingExercise}
        title="Add an exercise"
        placeholder="e.g. Dips"
        onSubmit={(name) => store.addExercise(today, name)}
        onClose={() => setAddingExercise(false)}
      />
      </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', gap: 6, backgroundColor: colors.card, borderRadius: 14, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  switchBtn: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  switchOn: { backgroundColor: colors.accent },
  switchText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2, lineHeight: 18 },
  nudge: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  nudgeText: { color: colors.text, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.cardAlt },
  chipText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  preview: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 12,
    marginTop: 12,
  },
  restText: { color: colors.text, fontWeight: '700', ...num },
  exercise: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 14, paddingTop: 12 },
  exHeader: { flexDirection: 'row', alignItems: 'center', marginRight: -10 },
  exName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  exMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  last: { color: colors.muted, fontSize: 13, marginTop: 6 },
  tip: { color: colors.accentText, fontSize: 13, marginTop: 4, lineHeight: 18 },
  stall: { backgroundColor: '#2A2010', borderRadius: 10, padding: 10, marginTop: 6 },
  stallTitle: { color: colors.fire, fontSize: 13, fontWeight: '700' },
  stallText: { color: colors.text, fontSize: 12, lineHeight: 18, marginTop: 2 },
  alterPr: { color: '#FFC845', fontSize: 14, fontWeight: '600', marginTop: 10, lineHeight: 20 },
  warmup: { color: colors.fire, fontSize: 13, marginTop: 4, lineHeight: 18 },
  warmupNote: { color: colors.muted },
  repeat: { minHeight: MIN_TAP, justifyContent: 'center', alignItems: 'center', marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  repeatText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  setChip: { backgroundColor: colors.cardAlt, borderRadius: 10, paddingHorizontal: 10, minHeight: 34, justifyContent: 'center' },
  prChip: { backgroundColor: '#2A2410' },
  setText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    paddingHorizontal: 10,
    minHeight: MIN_TAP,
  },
  input: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700', paddingVertical: 8, minWidth: 0 },
  unit: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  addSet: { backgroundColor: colors.accent, borderRadius: 12, minHeight: MIN_TAP, paddingHorizontal: 14, justifyContent: 'center' },
  addSetText: { color: textOn(colors.accent), fontWeight: '800', fontSize: 15 },
  muscle: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  muscleCount: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  historyRow: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 4 },
  historyHead: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP },
  historyName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  chevron: { color: colors.muted, fontSize: 16, paddingLeft: 10 },
  historySets: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  rule: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
});
