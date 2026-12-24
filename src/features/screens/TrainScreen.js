import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, IconButton, KeyboardDoneBar, PageSheet, ProgressBar, PromptModal, Segments, Title, showActions } from '../components';
import { phaseFor, shortDate } from '../plan';
import { fmt } from '../planUi';
import { useNow } from '../now';
import { celebrate } from '../Party';
import { PR_XP, WORKOUT_XP } from '../progression';
import { costPerWorkout } from '../life';
import CaloriesView from '../CaloriesView';
import ExerciseHistory from '../ExerciseHistory';
import ExercisePicker from '../ExercisePicker';
import MuscleMap from '../MuscleMap';
import ProgramSheet from '../ProgramSheet';
import { freshMilestones, milestoneFrom, milestoneText } from '../strength';
import StrengthCard from '../StrengthCard';
import WorkoutDone from '../WorkoutDone';
import { ExerciseCard, KeyboardKgBar } from '../WorkoutLogger';
import { addDays, dayKey, useStore } from '../store';
import { PLAN_HABITS } from '../habitPresets';
import { scrollPageToTop, useBarScroll } from '../nav';
import { setLiveRest } from '../liveRest';
import { remindRest } from '../reminders';
import { accentStyles, colors, MIN_TAP, numBold, TAB_BAR_SPACE, textOn } from '../theme';
import { showToast } from '../toast';
import { isVacation } from '../wellbeing';
import {
  activeProgram,
  closed,
  countSets,
  daysSinceTraining,
  exerciseInfo,
  lastTime,
  nextDay,
  nextSet,
  prsOn,
  recentSessions,
  sessionDiffers,
  sessionName,
  sessionSummary,
  sessionsPerWeek,
  weekVolume,
  workoutDay,
  workSets,
} from '../training';

const kg = (n) => `${Math.round(n * 100) / 100}`;
const fmtSet = (s, secs) => `${s.kg > 0 ? `${kg(s.kg)} kg × ` : ''}${s.reps}${secs ? ' s' : s.kg > 0 ? '' : ' reps'}${s.rir != null ? ` (RIR ${s.rir >= 4 ? '4+' : s.rir})` : ''}`;
const repsLabel = (r) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);

export default function TrainScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const store = useStore();
  const { state } = store;
  const now = useNow();
  const today = dayKey(now);
  const training = state.training;
  const goal = state.nutrition?.goal;
  const cutting = goal?.mode === 'custom' ? goal.aim === 'lose' : !!goal && phaseFor(state.plan, today).key === 'cut';
  const program = activeProgram(training);
  // A workout that goes past midnight stays open, on the day it started.
  const day = workoutDay(training, now.getTime());
  const session = training.sessions[day];
  const week = weekVolume(training, today);
  const suggested = nextDay(training, program, today);
  const [pick, setPick] = useState(null);
  const chosen = program.days.find((d) => d.id === (pick ?? suggested)) || program.days[0] || null;
  const [rest, setRest] = useState(null); // { ex, name, since, target }
  const [picker, setPicker] = useState(null); // { mode: 'add' | 'swap', index }
  const swapping = picker?.mode === 'swap' ? session?.exercises[picker.index] : null;
  const [noteFor, setNoteFor] = useState(null);
  const [historyFor, setHistoryFor] = useState(null);
  const [programs, setPrograms] = useState(null); // null, or { start }
  const [openDay, setOpenDay] = useState(null);
  const sinceLast = daysSinceTraining(training, today);
  const recent = recentSessions(training).filter((d) => d !== day || session?.finished);
  const loggedSets = countSets(session);
  const plannedSets = session ? session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== 'warmup').length, 0) : 0;
  const prsToday = session ? prsOn(training, day) : [];
  // With the phone locked, a notification says when the rest is over and what comes next.
  // The rest goes with its exercise when you move, swap or remove one.
  const restAt = !rest || !session ? -1 : session.exercises[rest.ex]?.name === rest.name ? rest.ex : session.exercises.findIndex((e) => e.name === rest.name);
  const next = restAt >= 0 && !session.finished ? nextSet(session, restAt) : null;
  const restKey = next ? JSON.stringify({ from: rest.since, endsAt: rest.since + rest.target * 1000, next }) : '';
  const restSettings = state.reminders;
  useEffect(() => {
    const resting = restKey ? JSON.parse(restKey) : null;
    remindRest(resting, restSettings);
    setLiveRest(resting);
  }, [restKey, restSettings]);
  // A set that beats your record says so the moment you tick it.
  const records = prsToday.join('|');
  const known = useRef(records);
  useEffect(() => {
    const fresh = records.split('|').filter((name) => name && !known.current.split('|').includes(name));
    known.current = records;
    if (!fresh.length) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(`🏆 New record: ${fresh.join(', ')}`);
  }, [records]);
  // The party of a workout waits until it is finished, so a number still being typed when you tapped Finish counts too.
  const finishing = useRef(false);
  const done = !!session?.finished;
  const { weights } = state.body;
  const { cheerLifts } = store;
  useEffect(() => {
    if (!done || !finishing.current) return;
    finishing.current = false;
    scrollPageToTop('train'); // the report is up there
    const { prs, sets } = sessionSummary(training, day);
    const fresh = freshMilestones(training, weights, day);
    const xp = `+${WORKOUT_XP + PR_XP * prs.length} XP`;
    if (fresh.length) cheerLifts(fresh);
    celebrate({
      key: `workout-${day}`,
      emoji: fresh.length ? '⭐' : prs.length ? '🏆' : '💪',
      title: fresh.length ? milestoneText(fresh[0]) : prs.length > 1 ? `${prs.length} new records` : prs.length ? 'New record' : 'Workout done',
      sub: fresh.length
        ? `${fresh.length > 1 ? `And ${milestoneText(fresh[1])}` : milestoneFrom(fresh[0])} · ${xp}`
        : `${prs.length === 1 ? `${prs[0]} · ` : ''}${sets} set${sets === 1 ? '' : 's'} · ${xp}`,
    });
  }, [done, training, weights, day, cheerLifts]);
  const cost = costPerWorkout(state, today);
  const view = state.prefs?.trainView === 'calories' ? 'calories' : 'workout';
  const minutes = session?.startedAt && !session.finished ? Math.max(0, Math.round((now.getTime() - session.startedAt) / 60000)) : null;

  const start = (dayId, logKg = session?.logKg !== false) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    store.startWorkout(day, dayId, logKg);
    setPick(null);
    setRest(null);
    setKeepToday([]);
  };
  // Every workout starts with one question: log the weights, or just tick the sets off?
  const askStart = (dayId) =>
    Alert.alert('Log the weights today?', 'Just ticking is quicker: confirm each set and move on. You can switch any time in ⋯.', [
      { text: 'Just tick sets', onPress: () => start(dayId, false) },
      { text: 'Log kg', onPress: () => start(dayId, true) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  // Sets added or deleted: offer to make it the plan, so it needn't be done every time.
  // "Just today" is remembered for that exercise until the next workout.
  const [keepToday, setKeepToday] = useState([]);
  const askPlanSets = (name, n) => {
    if (!session || session.program !== program.id || keepToday.includes(name) || !(n >= 1)) return;
    const d = program.days.find((x) => x.id === session.day);
    const planned = d?.exercises.find((e) => e.name === name);
    if (!planned || planned.sets === n) return;
    Alert.alert(
      `${n} sets from now on?`,
      `${name} in ${d.name} has ${planned.sets} ${planned.sets === 1 ? 'set' : 'sets'} in ${program.name}. Change it to ${n}, so you don't have to every time?`,
      [
        { text: 'Just today', style: 'cancel', onPress: () => setKeepToday((k) => [...k, name]) },
        { text: 'Change Plan', isPreferred: true, onPress: () => store.setPlannedSets(program.id, d.id, name, n) },
      ]
    );
  };

  const askToSave = (s) =>
    Alert.alert(`Keep today's changes in ${program.name}?`, `Next time ${sessionName(s)} will have the exercises you did today.`, [
      { text: 'Just today', style: 'cancel' },
      { text: 'Keep them', onPress: () => store.saveSessionToProgram(day) },
    ]);

  const finish = () => {
    Keyboard.dismiss(); // a number still being typed counts too
    const pending = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done === false && !(s.reps > 0 && s.kg != null)).length, 0);
    // As it will be saved: sets filled in but not ticked count, also for the records.
    const saved = closed(session);
    const sets = countSets(saved);
    const records = prsOn({ ...training, sessions: { ...training.sessions, [day]: saved } }, day).length;
    Alert.alert(
      'Finish the workout?',
      `${sets} ${sets === 1 ? 'set' : 'sets'} logged${pending ? `, ${pending} not done (they'll be left out)` : ''}. This ticks "${PLAN_HABITS.gym}" and gives +${WORKOUT_XP + PR_XP * records} XP.`,
      [
        { text: 'Keep going', style: 'cancel' },
        {
          text: 'Finish',
          onPress: () => {
            finishing.current = true;
            const changed = session.program === program.id && sessionDiffers(program, session);
            store.finishWorkout(day);
            setRest(null);
            // Once the confetti is over.
            if (changed) setTimeout(() => askToSave(session), 3600);
          },
        },
      ]
    );
  };

  const sessionMenu = () =>
    showActions(sessionName(session), [
      ...(loggedSets === 0 && !session.finished
        ? program.days
            .filter((d) => !(session.program === program.id && d.id === session.day))
            .map((d) => ({ label: `Switch to ${d.name}`, onPress: () => start(d.id) }))
        : []),
      !session.finished
        ? session.logKg === false
          ? { label: 'Log the weights (kg)', onPress: () => store.setWorkoutLogKg(day, true) }
          : { label: 'Just tick sets (no kg)', onPress: () => store.setWorkoutLogKg(day, false) }
        : null,
      session.finished ? { label: 'Reopen the workout', onPress: () => store.reopenWorkout(day) } : null,
      session.finished && session.program === program.id && sessionDiffers(program, session)
        ? { label: `Keep today's exercises in ${program.name}`, onPress: () => store.saveSessionToProgram(day) }
        : null,
      {
        label: 'Delete this workout',
        destructive: true,
        onPress: () =>
          Alert.alert('Delete the workout?', 'Every set logged today is removed.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => store.deleteWorkout(day) },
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
      <Title sub={view === 'calories' ? undefined : `This week: ${week.sessions}/${sessionsPerWeek(training)} workouts`}>Train</Title>
      <Segments
        options={[
          ['workout', '🏋️ Workout'],
          ['calories', '🍽️ Calories'],
        ]}
        value={view}
        onChange={(k) => store.setPref('trainView', k)}
      />
      {view === 'calories' ? (
        <CaloriesView />
      ) : (
        <>
          {!session && sinceLast != null && sinceLast >= 3 && !isVacation(state, today) ? (
            <View style={styles.nudge}>
              <Text style={styles.nudgeText}>{sinceLast} days since your last workout. Muscle is built and kept by training: get in there today.</Text>
            </View>
          ) : null}

          {!session ? (
            <Card>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>YOUR PROGRAM</Text>
                  <Text style={styles.programName}>{program.name}</Text>
                </View>
                <Pressable
                  onPress={() => setPrograms({})}
                  accessibilityRole="button"
                  accessibilityLabel="Change program"
                  style={({ pressed }) => [styles.pill, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <Text style={styles.pillText}>Change</Text>
                </Pressable>
              </View>
              <Text style={styles.muted}>
                {program.perWeek} {program.perWeek === 1 ? 'workout' : 'workouts'} a week · the workouts go in turn, ★ is next
              </Text>

              {program.days.length ? (
                <>
                  <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Today's workout">
                    {program.days.map((d) => {
                      const on = d.id === chosen?.id;
                      return (
                        <Pressable
                          key={d.id}
                          onPress={() => setPick(d.id)}
                          accessibilityRole="radio"
                          aria-selected={on}
                          accessibilityLabel={`${d.name}${d.id === suggested ? ', next in turn' : ''}`}
                          style={[styles.chip, on && { backgroundColor: colors.accent }]}
                        >
                          <Text style={[styles.chipText, on && { color: textOn(colors.accent) }]}>
                            {d.name}
                            {d.id === suggested ? ' ★' : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.preview}>
                    {chosen.exercises.map((e, i) => {
                      const info = exerciseInfo(e.name, training, e);
                      const last = lastTime(training, e.name, today, { withKg: true });
                      const top = last ? last.sets.reduce((b, s) => ((s.kg || 0) > (b.kg || 0) || ((s.kg || 0) === (b.kg || 0) && s.reps > b.reps) ? s : b), last.sets[0]) : null;
                      return (
                        <Pressable
                          key={`${e.name}-${i}`}
                          onPress={() => setHistoryFor(e.name)}
                          accessibilityRole="button"
                          accessibilityHint="Shows its history and records"
                          style={styles.previewRow}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.previewName} numberOfLines={1}>
                              {e.name}
                            </Text>
                            {top ? <Text style={styles.previewLast}>{last.day ? 'Last' : 'From your plan'}: {fmtSet(top, info.secs)}</Text> : null}
                          </View>
                          <Text style={styles.previewSets}>
                            {e.sets} × {repsLabel(e.reps || info.reps)}
                            {info.secs ? ' s' : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {chosen.exercises.length === 0 ? <Text style={styles.muted}>No exercises in this workout yet: edit the program.</Text> : null}
                  </View>
                  <Button label={`Start ${chosen.name}`} onPress={() => askStart(chosen.id)} style={{ marginTop: 14 }} />
                </>
              ) : null}
              <View style={styles.links}>
                <Pressable onPress={() => askStart(null)} accessibilityRole="button" style={styles.linkBtn} hitSlop={4}>
                  <Ionicons name="add-circle-outline" size={18} color={colors.accentText} />
                  <Text style={styles.link}>Empty workout</Text>
                </Pressable>
                <Pressable onPress={() => setPrograms({ start: { view: 'edit', id: program.id } })} accessibilityRole="button" style={styles.linkBtn} hitSlop={4}>
                  <Ionicons name="create-outline" size={18} color={colors.accentText} />
                  <Text style={styles.link}>Edit program</Text>
                </Pressable>
              </View>
            </Card>
          ) : (
            <>
              {session.finished ? (
                <WorkoutDone training={training} weights={weights} day={day} today={today} alterName={state.alterName} onMenu={sessionMenu} />
              ) : (
                <Card>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>🏋️ {sessionName(session)}</Text>
                      <Text style={styles.muted}>
                        {minutes != null ? `${minutes} min · ` : ''}
                        {loggedSets}/{plannedSets} sets · tick ✓ as you go
                      </Text>
                    </View>
                    <IconButton icon="ellipsis-horizontal" label="Workout options" onPress={sessionMenu} />
                  </View>
                  {plannedSets ? <ProgressBar value={loggedSets / plannedSets} color={colors.accent2} height={6} /> : null}
                  {prsToday.length ? (
                    <Text style={styles.alterPr} accessibilityLiveRegion="polite">
                      🏆 {state.alterName}: &quot;{prsToday.length === 1 ? `New record on ${prsToday[0]}! I felt that.` : `${prsToday.length} records today. We are getting strong.`}&quot;
                    </Text>
                  ) : null}
                  {session.exercises.length === 0 ? <Text style={[styles.muted, { marginTop: 8 }]}>An empty workout: add the exercises you do, one by one.</Text> : null}
                </Card>
              )}

              {session.exercises.map((ex, i) => (
                <ExerciseCard
                  key={`${ex.name}-${i}`}
                  ex={ex}
                  index={i}
                  count={session.exercises.length}
                  day={day}
                  training={training}
                  finished={session.finished}
                  logKg={session.logKg !== false}
                  cutting={cutting}
                  onSetCount={(n) => askPlanSets(ex.name, n)}
                  actions={store}
                  rest={restAt === i ? rest : null}
                  onRestChange={(target) => setRest((r) => (r ? { ...r, target } : r))}
                  onRestDismiss={() => setRest(null)}
                  onSwap={() => setPicker({ mode: 'swap', index: i })}
                  onNote={() => setNoteFor(i)}
                  onHistory={() => setHistoryFor(ex.name)}
                  onSetDone={(target) => setRest({ ex: i, name: ex.name, since: Date.now(), target })}
                />
              ))}

              {!session.finished ? (
                <>
                  <Button label="+ Add exercise" outline color={colors.accentText} onPress={() => setPicker({ mode: 'add' })} />
                  <Button label="Finish workout" color={colors.danger} disabled={loggedSets === 0} onPress={finish} style={{ marginTop: 10, marginBottom: 14 }} />
                </>
              ) : null}
            </>
          )}

          <MuscleMap training={training} week={week} today={today} next={done ? nextDay(training, program, dayKey(addDays(now, 1))) : suggested} />
          {session && !session.finished ? null : <StrengthCard training={training} weights={weights} today={today} onOpen={setHistoryFor} />}

          <Card>
            <Text style={styles.cardTitle}>History</Text>
            {cost ? (
              <Text style={styles.muted}>{cost.each ? `Gym this month: €${cost.each.toFixed(2)} per workout (${cost.workouts} so far)` : `Gym: €${cost.fee}/month`}</Text>
            ) : null}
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
                    accessibilityLabel={`${sum.name} on ${shortDate(d)}: ${sum.sets} sets${sum.volume ? `, ${sum.volume} kilograms total` : ''}${sum.minutes ? `, ${sum.minutes} minute${sum.minutes === 1 ? '' : 's'}` : ''}${sum.prs.length ? `, ${sum.prs.length} records` : ''}`}
                    style={styles.historyHead}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>
                        {sum.name} · {shortDate(d)}
                      </Text>
                      <Text style={styles.muted}>
                        {sum.sets} set{sum.sets === 1 ? '' : 's'}
                        {sum.volume ? ` · ${fmt(sum.volume)} kg moved` : ''}
                        {sum.minutes ? ` · ${sum.minutes} min` : ''}
                        {sum.prs.length ? ` · 🏆 ${sum.prs.length} PR` : ''}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
                  </Pressable>
                  {open
                    ? training.sessions[d].exercises
                        .filter((e) => workSets(e).length)
                        .map((e, i) => (
                          <Text key={`${e.name}-${i}`} style={styles.historySets}>
                            <Text style={{ color: colors.text }}>{e.name}: </Text>
                            {workSets(e)
                              .map((s) => fmtSet(s, exerciseInfo(e.name, training, e).secs))
                              .join(', ')}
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
              'Stop each set with 1–3 reps left (RIR). Not to failure every set, never sloppy.',
              'The grey numbers are your target: from last time, a little heavier once you hit the top of the rep range.',
              'Hit the top of the rep range on every set? Add weight next time. Otherwise, beat last time by one rep.',
              'Rest 2–3 min on big lifts, 1–2 min on small ones. The timer starts when you tick a set.',
              'Getting weaker for 3 sessions in a row? Check food and sleep first.',
            ].map((t) => (
              <Text key={t} style={styles.rule}>
                • {t}
              </Text>
            ))}
          </Card>

          <KeyboardDoneBar />
          <KeyboardKgBar />
          <PromptModal
            visible={noteFor != null}
            title={noteFor != null && session?.exercises[noteFor] ? `Note for ${session.exercises[noteFor].name}` : 'Note'}
            placeholder="Seat height, grip, how it felt…"
            submitLabel="Save"
            initial={{ text: noteFor != null ? session?.exercises[noteFor]?.note || '' : '' }}
            onSubmit={(text) => store.setExerciseNote(day, noteFor, text)}
            onClose={() => setNoteFor(null)}
          />
          <PageSheet visible={!!picker} onClose={() => setPicker(null)}>
            {picker ? (
              <ExercisePicker
                training={training}
                title={picker.mode === 'swap' ? 'Swap exercise' : 'Add exercise'}
                exclude={session ? session.exercises.map((e) => e.name) : []}
                swapFor={swapping ? { name: swapping.name, muscle: exerciseInfo(swapping.name, training, swapping).muscle } : null}
                onCancel={() => setPicker(null)}
                onPick={(name, muscle) => {
                  if (picker.mode === 'swap') store.replaceExercise(day, picker.index, name, muscle);
                  else store.addExercise(day, name, muscle);
                  setPicker(null);
                }}
              />
            ) : null}
          </PageSheet>
          <ExerciseHistory name={historyFor} training={training} onClose={() => setHistoryFor(null)} />
          <ProgramSheet
            visible={!!programs}
            start={programs?.start}
            onClose={() => {
              setPrograms(null);
              setPick(null);
            }}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = accentStyles(() => ({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  programName: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 2 },
  pill: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.accentSoft, justifyContent: 'center', marginLeft: 8 },
  pillText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2, lineHeight: 18 },
  nudge: { backgroundColor: '#2A2010', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.fire },
  nudgeText: { color: colors.text, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.cardAlt },
  chipText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  preview: { marginTop: 12 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: 5 },
  previewName: { color: colors.text, fontSize: 15 },
  previewLast: { color: colors.muted, fontSize: 12, marginTop: 1 },
  previewSets: { color: colors.muted, fontSize: 14, ...numBold, fontWeight: '600' },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: MIN_TAP },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  alterPr: { color: '#FFC845', fontSize: 14, fontWeight: '600', marginTop: 10, lineHeight: 20 },
  historyRow: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 4 },
  historyHead: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP },
  historyName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  chevron: { color: colors.muted, fontSize: 16, paddingLeft: 10 },
  historySets: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  rule: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
}));
