import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, IconButton, KeyboardDoneBar, PageSheet, ProgressBar, PromptModal, Segments, Title, showActions } from '../components';
import { phaseFor, shortDate } from '../plan';
import { fmt } from '../planUi';
import { useNow } from '../now';
import { celebrate } from '../Party';
import { sessionXp } from '../progression';
import BoardRow from '../BoardRow';
import CaloriesView from '../CaloriesView';
import { JOINTS } from '../exercises';
import ExerciseHistory from '../ExerciseHistory';
import ExercisePicker from '../ExercisePicker';
import MuscleMap from '../MuscleMap';
import ProgramSheet from '../ProgramSheet';
import { freshMilestones, milestoneFrom, milestoneText } from '../strength';
import StrengthCard from '../StrengthCard';
import WorkoutAsk from '../WorkoutAsk';
import WorkoutDone from '../WorkoutDone';
import { ExerciseCard, KeyboardKgBar } from '../WorkoutLogger';
import { addDays, dayKey, useStore } from '../store';
import { PLAN_HABITS } from '../habitPresets';
import { scrollPageTo, scrollPageToTop, useBarScroll } from '../nav';
import { setLiveRest } from '../liveRest';
import { remindRest } from '../reminders';
import { accentStyles, colors, MIN_TAP, numBold, TAB_BAR_SPACE, textOn } from '../theme';
import { showToast } from '../toast';
import { watchEnd, watchText } from '../watchWorkout';
import { hurtToAsk, shortTimes, todaysWorkout } from '../workoutToday';
import {
  activeProgram,
  closed,
  countSets,
  exerciseInfo,
  isDone,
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
const AWAKE_FOR = 15 * 60 * 1000;
const SETTLE = 4000;

const HOW_TO_PROGRESS = [
  'Stop each set with 1–3 reps left (RIR). Not to failure every set, never sloppy.',
  'The grey numbers are your target: from last time, a little heavier once you hit the top of the rep range.',
  'Hit the top of the rep range on every set? Add weight next time. Otherwise, beat last time by one rep.',
  'Rest 2–3 min on big lifts, 1–2 min on small ones. The timer starts when you tick a set.',
  'Getting weaker for 3 sessions in a row? Check food and sleep first.',
].join('\n\n');

/** The screen stays on while this is up: between sets the phone lies on a bench, and unlocking it with sweaty hands is a pain. */
function StayAwake() {
  useKeepAwake('workout', { suppressDeactivateWarnings: true });
  return null;
}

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
  const [historyFor, setHistoryFor] = useState(null); // { name, day? (the one to correct) }
  const [time, setTime] = useState(null); // short on time: the minutes there are
  const [programs, setPrograms] = useState(null); // null, or { start }
  const [openDay, setOpenDay] = useState(null);
  const shorter = !session && chosen ? shortTimes(training, program, chosen.id) : [];
  const plan = !session && chosen ? todaysWorkout(training, program, chosen.id, shorter.includes(time) ? time : null) : null;
  // While it is being asked about (WorkoutAsk), the answer is up there.
  const asked = hurtToAsk(training, today);
  const sore = Object.entries(training.hurts || {}).filter(([joint]) => JOINTS[joint] && joint !== asked);
  const recent = recentSessions(training).filter((d) => d !== day || session?.finished);
  const [allRecent, setAllRecent] = useState(false);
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
    const xp = `+${sessionXp(state, day)} XP`;
    if (fresh.length) cheerLifts(fresh);
    celebrate({
      key: `workout-${day}`,
      emoji: fresh.length ? '⭐' : prs.length ? '🏆' : '💪',
      title: fresh.length ? milestoneText(fresh[0]) : prs.length > 1 ? `${prs.length} new records` : prs.length ? 'New record' : 'Workout done',
      sub: fresh.length
        ? `${fresh.length > 1 ? `And ${milestoneText(fresh[1])}` : milestoneFrom(fresh[0])} · ${xp}`
        : `${prs.length === 1 ? `${prs[0]} · ` : ''}${sets} set${sets === 1 ? '' : 's'} · ${xp}`,
    });
  }, [done, state, training, weights, day, cheerLifts]);
  // Ended on the watch, with every set ticked here: it finishes by itself, once, a moment after the last thing you
  // touched. Opened again to correct a set, it stays open.
  const endedAt = watchEnd(session);
  const allDone = loggedSets > 0 && loggedSets === plannedSets;
  const mayFinish = allDone && !picker && !session.finishedAt; // not while you choose one more
  const closedFor = useRef(null);
  const { finishWorkout } = store;
  useEffect(() => {
    if (!endedAt || closedFor.current === endedAt || !(done || mayFinish)) return undefined;
    if (done) {
      closedFor.current = endedAt;
      return undefined;
    }
    const id = setInterval(() => {
      if (Keyboard.isVisible?.()) return; // still typing
      closedFor.current = endedAt;
      finishing.current = true;
      finishWorkout(day);
      setRest(null);
    }, SETTLE);
    return () => clearInterval(id);
  }, [endedAt, done, mayFinish, day, session, finishWorkout]);
  const view = state.prefs?.trainView === 'calories' ? 'calories' : 'workout';
  // Forgotten open, it lets the phone sleep again.
  const awake = !!session && !session.finished && now.getTime() - (session.lastAt || session.startedAt) < AWAKE_FOR;
  // The exercise you're on: the first with sets to do.
  const isOpen = (ex) => ex.sets.some((s) => !isDone(s));
  const current = session ? session.exercises.findIndex(isOpen) : -1;
  // Where each exercise is on the page. One done folds away, and the next takes its place under your thumb.
  const places = useRef({});
  const afterFold = (i) => {
    if (session.exercises.slice(i + 1).some(isOpen) && places.current[i] != null) scrollPageTo('train', places.current[i] - 12);
  };
  const minutes = session?.startedAt && !session.finished ? Math.max(0, Math.round((now.getTime() - session.startedAt) / 60000)) : null;

  const start = (dayId, logKg, minutesLeft = null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    store.startWorkout(day, dayId, logKg, minutesLeft);
    setPick(null);
    setTime(null);
    setRest(null);
    setKeepToday([]);
  };
  // Log the weights, or just tick the sets off? Asked at the first workout; from then on it starts the way the last one was.
  const lastWorkout = recentSessions(training, 1)[0];
  const askStart = (dayId, minutesLeft = null) => {
    if (lastWorkout) {
      start(dayId, training.sessions[lastWorkout].logKg !== false, minutesLeft);
      return;
    }
    Alert.alert('Log the weights?', 'Just ticking is quicker: confirm each set and move on. You can switch any time in ⋯.', [
      { text: 'Just tick sets', onPress: () => start(dayId, false, minutesLeft) },
      { text: 'Log kg', onPress: () => start(dayId, true, minutesLeft) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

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

  const finish = () => {
    Keyboard.dismiss(); // a number still being typed counts too
    const pending = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done === false && !(s.reps > 0 && s.kg != null)).length, 0);
    const end = () => {
      finishing.current = true;
      store.finishWorkout(day);
      setRest(null);
    };
    // Every set done: nothing to warn about.
    if (!pending) {
      end();
      return;
    }
    // As it will be saved: sets filled in but not ticked count, also for the records.
    const saved = closed(session);
    const sets = countSets(saved);
    const xp = sessionXp({ ...state, training: { ...training, sessions: { ...training.sessions, [day]: saved } } }, day);
    Alert.alert(
      'Finish the workout?',
      `${sets} ${sets === 1 ? 'set' : 'sets'} logged, ${pending} not done (they'll be left out). This ticks "${PLAN_HABITS.gym}" and gives +${xp} XP.`,
      [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Finish', onPress: end },
      ]
    );
  };

  const sessionMenu = () =>
    showActions(sessionName(session), [
      ...(loggedSets === 0 && !session.finished
        ? program.days
            .filter((d) => !(session.program === program.id && d.id === session.day))
            .map((d) => ({ label: `Switch to ${d.name}`, onPress: () => start(d.id, session.logKg !== false, session.short) }))
        : []),
      !session.finished
        ? session.logKg === false
          ? { label: 'Log the weights (kg)', onPress: () => store.setWorkoutLogKg(day, true) }
          : { label: 'Just tick sets (no kg)', onPress: () => store.setWorkoutLogKg(day, false) }
        : null,
      session.finished ? { label: 'Reopen the workout', onPress: () => store.reopenWorkout(day) } : null,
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
      {awake ? <StayAwake /> : null}
      <Title sub={view === 'calories' ? undefined : `This week: ${week.sessions}/${sessionsPerWeek(training)} workouts`}>{view === 'calories' ? 'Food' : 'Train'}</Title>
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
          {!session ? <WorkoutAsk now={now} /> : null}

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
                  {/* Above the list: it is what you came for, and the times change what is below. */}
                  <View style={styles.startRow}>
                    <Button label="Start" accessibilityHint={chosen.name} disabled={chosen.exercises.length > 0 && !plan.exercises.length} onPress={() => askStart(chosen.id, shorter.includes(time) ? time : null)} style={{ flex: 1 }} />
                    {shorter.map((m) => (
                      <Pressable
                        key={m}
                        onPress={() => setTime(time === m ? null : m)}
                        accessibilityRole="checkbox"
                        aria-checked={time === m}
                        accessibilityLabel={`Only ${m} minutes today`}
                        accessibilityHint="Keeps the first exercises and leaves the others out, only today"
                        style={[styles.time, time === m && { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
                      >
                        <Text style={[styles.timeText, time === m && { color: colors.accentText }]}>{m} min</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.preview}>
                    {plan.exercises.map((e, i) => {
                      const info = exerciseInfo(e.name, training, e);
                      const last = lastTime(training, e.name, today, { withKg: true });
                      const top = last ? last.sets.reduce((b, s) => ((s.kg || 0) > (b.kg || 0) || ((s.kg || 0) === (b.kg || 0) && s.reps > b.reps) ? s : b), last.sets[0]) : null;
                      return (
                        <Pressable
                          key={`${e.name}-${i}`}
                          onPress={() => setHistoryFor({ name: e.name })}
                          accessibilityRole="button"
                          accessibilityHint="Shows its history and records"
                          style={styles.previewRow}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.previewName} numberOfLines={2}>
                              {e.name}
                            </Text>
                            {e.for ? <Text style={styles.previewLast}>Instead of {e.for}</Text> : null}
                            {top ? <Text style={styles.previewLast}>{last.day ? 'Last' : 'From your plan'}: {fmtSet(top, info.secs)}</Text> : null}
                          </View>
                          <Text style={styles.previewSets}>
                            {e.planned} × {repsLabel(e.reps || info.reps)}
                            {info.secs ? ' s' : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {chosen.exercises.length === 0 ? <Text style={styles.muted}>No exercises in this workout yet: edit the program.</Text> : null}
                    {plan.spared ? <Text style={styles.sparedText}>Left out: {plan.spared.join(', ')}</Text> : null}
                  </View>
                  {sore.map(([joint, h]) => (
                    <View key={joint} style={styles.sore}>
                      <Text style={styles.soreText}>
                        🩹 {JOINTS[joint].label} rests{h?.until && !h.physio ? ` until ${shortDate(h.until)}` : ''}
                      </Text>
                      <Pressable
                        onPress={() => {
                          store.endHurt(joint);
                          showToast('Good. Your exercises are back', { label: 'Undo', onPress: () => store.takeBackHurt(day, training.hurts) });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`My ${JOINTS[joint].label.toLowerCase()} is fine now`}
                        style={styles.linkBtn}
                      >
                        <Text style={styles.link}>It&apos;s fine now</Text>
                      </Pressable>
                    </View>
                  ))}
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
                <WorkoutDone complex={!!state.prefs?.fullMuscles} training={training} weights={weights} day={day} today={today} alterName={state.alterName} onMenu={sessionMenu} onKeep={session.program === program.id && sessionDiffers(program, session) ? () => store.saveSessionToProgram(day) : null} />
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
                  {endedAt ? (
                    <View style={styles.ended} accessibilityLiveRegion="polite">
                      <Ionicons name="watch-outline" size={18} color={colors.accent2} />
                      <Text style={styles.endedText}>
                        Ended on your watch: {[`${session.watch.minutes} min`, watchText(session.watch)].filter(Boolean).join(' · ')}.{allDone ? '' : ' Tick your last sets and it finishes by itself.'}
                      </Text>
                    </View>
                  ) : null}
                  {session.exercises.length === 0 ? <Text style={[styles.muted, { marginTop: 8 }]}>An empty workout: add the exercises you do, one by one.</Text> : null}
                </Card>
              )}

              {session.exercises.map((ex, i) => (
                <ExerciseCard
                  key={`${ex.name}-${i}`}
                  ex={ex}
                  index={i}
                  current={current}
                  count={session.exercises.length}
                  day={day}
                  training={training}
                  finished={session.finished}
                  logKg={session.logKg !== false}
                  cutting={cutting}
                  onSetCount={(n) => askPlanSets(ex.name, n)}
                  actions={store}
                  rest={restAt === i ? rest : null}
                  onRestChange={(target) => {
                    setRest((r) => (r ? { ...r, target } : r));
                    if (!rest?.warmup) store.setRest(ex.name, target);
                  }}
                  onRestDismiss={() => setRest(null)}
                  onSwap={() => setPicker({ mode: 'swap', index: i })}
                  onNote={() => setNoteFor(i)}
                  onHistory={() => setHistoryFor({ name: ex.name })}
                  onSetDone={(target, warmup) => setRest({ ex: i, name: ex.name, since: Date.now(), target, warmup })}
                  onPlace={(y) => {
                    places.current[i] = y;
                  }}
                  onFold={() => afterFold(i)}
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
          {session && !session.finished ? null : <StrengthCard training={training} weights={weights} today={today} onOpen={(name) => setHistoryFor({ name })} />}
          {session && !session.finished ? null : <BoardRow training={training} today={today} />}

          <Card>
            <Text style={styles.cardTitle}>History</Text>
            {recent.length === 0 ? <Text style={[styles.muted, { marginTop: 6 }]}>Your finished workouts show up here.</Text> : null}
            {recent.slice(0, allRecent ? recent.length : 3).map((d) => {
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
                          <Pressable key={`${e.name}-${i}`} onPress={() => setHistoryFor({ name: e.name, day: d })} accessibilityRole="button" accessibilityHint="Corrects its sets" style={styles.historyLine}>
                            <Text style={styles.historySets}>
                              <Text style={{ color: colors.text }}>{e.name}: </Text>
                              {workSets(e)
                                .map((s) => fmtSet(s, exerciseInfo(e.name, training, e).secs))
                                .join(', ')}
                            </Text>
                            <Ionicons name="create-outline" size={16} color={colors.muted} />
                          </Pressable>
                        ))
                    : null}
                </View>
              );
            })}
            {recent.length > 3 ? (
              <Pressable onPress={() => setAllRecent(!allRecent)} accessibilityRole="button" aria-expanded={allRecent} style={[styles.linkBtn, { alignSelf: 'center' }]}>
                <Text style={styles.link}>{allRecent ? 'Show fewer' : 'Show more'}</Text>
              </Pressable>
            ) : null}
          </Card>

          <Pressable onPress={() => Alert.alert('How to progress', HOW_TO_PROGRESS)} accessibilityRole="button" style={[styles.linkBtn, { alignSelf: 'center' }]}>
            <Text style={styles.link}>How to progress</Text>
          </Pressable>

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
          <ExerciseHistory name={historyFor?.name} day={historyFor?.day} training={training} onClose={() => setHistoryFor(null)} />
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.cardAlt },
  chipText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  preview: { marginTop: 12 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: 5 },
  previewName: { color: colors.text, fontSize: 15 },
  previewLast: { color: colors.muted, fontSize: 12, marginTop: 1 },
  previewSets: { color: colors.muted, fontSize: 14, ...numBold, fontWeight: '600' },
  ended: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12 },
  endedText: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 20 },
  sparedText: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  sore: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  soreText: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 19 },
  startRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  time: { minWidth: 68, minHeight: MIN_TAP, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  timeText: { color: colors.text, fontSize: 14, ...numBold },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: MIN_TAP },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  alterPr: { color: '#FFC845', fontSize: 14, fontWeight: '600', marginTop: 10, lineHeight: 20 },
  historyRow: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 4 },
  historyHead: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP },
  historyName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  chevron: { color: colors.muted, fontSize: 16, paddingLeft: 10 },
  historyLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  historySets: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
}));
