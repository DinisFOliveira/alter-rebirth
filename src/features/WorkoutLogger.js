import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import HoldStep from './HoldStep';
import { KEYBOARD_DONE, KeyboardDoneBar, showActions } from './components';
import { JOINTS, muscleLabel } from './exercises';
import { shortDate } from './plan';
import { STALL_TIPS, bestE1rm, exerciseInfo, isOddSet, isStalled, lastTime, setScore, suggestion, warmupSets, weeksOff } from './training';
import { accentStyles, colors, MIN_TAP, num, numBold, textOn } from './theme';
import { showToast } from './toast';
import { restOf } from './workoutToday';

/**
 * Logging a workout, one exercise per card, like a gym notebook:
 *   SET · LAST · KG · REPS · RIR · ✓
 * Each row is a set to do. The weight and reps are filled in for you in grey (from last time and
 * progressive overload): tick ✓ to log them as they are, or type what you really did first.
 * Tap LAST to copy last time's set, the set number for warm-up / drop / failure or to delete,
 * KG for its −2.5 / +2.5 buttons, RIR for the reps you had left. Ticking a set starts the rest timer
 * under it.
 */

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.abs(sec) % 60).padStart(2, '0')}`;
const kgText = (kg) => (kg == null ? '' : `${Math.round(kg * 100) / 100}`);
const parse = (t, max) => {
  if (t == null) return null;
  const s = String(t).replace(',', '.').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : undefined;
};
const KG_STEP = 2.5;
const FOLD_AFTER = 700; // ms: the last tick turns green, and a number still being typed is saved, before the card folds
const SMALL_REST = 60;
const REP_SLOP = { top: 6, bottom: 6, left: 6, right: 6 }; // − and + are narrow, and gym hands aren't
const RIR_STEPS = [null, 0, 1, 2, 3, 4];
const TYPE_LABEL = { warmup: 'W', drop: 'D', failure: 'F' };
const TYPE_COLOR = { warmup: colors.fire, drop: colors.blue, failure: colors.danger };
const TYPE_NAME = { warmup: 'warm-up', drop: 'drop set', failure: 'to failure' };

// On the iPhone the −2.5 / +2.5 buttons sit in the bar above the keyboard (under the row the keyboard
// could cover them). That bar is shared by every row, so the row you are on says how to step its weight.
const IOS = Platform.OS === 'ios';
const KEYBOARD_KG = 'keyboard-kg';
let stepActive = null;
const useActiveStep = (active, step) =>
  useEffect(() => {
    if (!active) return undefined;
    stepActive = step;
    return () => {
      if (stepActive === step) stepActive = null;
    };
  }, [active, step]);

function KgSteps({ onStep, of = '', style }) {
  return (
    <View style={[styles.kgSteps, style]}>
      {[-KG_STEP, KG_STEP].map((by) => (
        <HoldStep
          key={by}
          onStep={() => onStep(by)}
          accessibilityLabel={`${KG_STEP} kilos ${by < 0 ? 'less' : 'more'}${of}`}
          style={({ pressed }) => [styles.kgStep, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Text style={styles.kgStepText}>{`${by < 0 ? '−' : '+'}${KG_STEP} kg`}</Text>
        </HoldStep>
      ))}
    </View>
  );
}

/** The bar above the iPhone keyboard while you type a weight. Render one on the workout screen. */
export function KeyboardKgBar() {
  return (
    <KeyboardDoneBar id={KEYBOARD_KG}>
      <KgSteps onStep={(by) => stepActive?.(by)} style={styles.kgStepsBar} />
    </KeyboardDoneBar>
  );
}

/** Counts up from your last set, so you rest long enough (and not too long). */
export function RestTimer({ since, target, onChange, onDismiss }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let buzzed = Date.now() - since >= target * 1000;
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
  const left = target - sec;
  const ready = left <= 0;
  return (
    <View style={[styles.rest, ready && { borderColor: colors.accent2 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.restText, ready && { color: colors.accent2 }]} accessibilityLiveRegion="polite">
          {ready ? `Rested ${clock(sec)} · next set!` : `Rest ${clock(left)}`}
        </Text>
        <View style={styles.restBar}>
          <View style={[styles.restFill, { width: `${Math.min(100, (sec / Math.max(1, target)) * 100)}%` }, ready && { backgroundColor: colors.accent2 }]} />
        </View>
      </View>
      <Pressable onPress={() => onChange(Math.max(15, target - 15))} accessibilityRole="button" accessibilityLabel="15 seconds less rest" style={styles.restBtn} hitSlop={4}>
        <Text style={styles.restBtnText}>−15</Text>
      </Pressable>
      <Pressable onPress={() => onChange(target + 15)} accessibilityRole="button" accessibilityLabel="15 seconds more rest" style={styles.restBtn} hitSlop={4}>
        <Text style={styles.restBtnText}>+15</Text>
      </Pressable>
      <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Hide the rest timer" style={styles.restBtn} hitSlop={4}>
        <Ionicons name="close" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

function SetRow({ set, label, type, prev, hasLast, target, info, finished, name, logKg, onCommit, onDone, onMenu }) {
  const [kgDraft, setKgDraft] = useState(null);
  const [repsDraft, setRepsDraft] = useState(null);
  // Are you on the weight? On the web, tapping −2.5 / +2.5 leaves the field first, so wait a moment there.
  const [kgOpen, setKgOpen] = useState(false);
  const closing = useRef(null);
  useEffect(() => () => clearTimeout(closing.current), []);
  const openKg = () => {
    clearTimeout(closing.current);
    setKgOpen(true);
  };
  const closeKg = () => {
    clearTimeout(closing.current);
    if (IOS) setKgOpen(false);
    else closing.current = setTimeout(() => setKgOpen(false), 250);
  };
  const done = set.done !== false;
  const kgShown = kgDraft ?? kgText(set.kg);
  const repsShown = repsDraft ?? (set.reps != null ? String(set.reps) : '');
  const what = info.secs ? 'seconds' : 'reps';

  // A set you did keeps its numbers: emptying one of its boxes brings the old one back.
  const commitKg = () => {
    if (kgDraft == null) return;
    const kg = parse(kgDraft, 999);
    if (kg !== undefined && kg !== set.kg && !(done && kg == null)) onCommit({ kg: kg == null ? null : Math.round(kg * 100) / 100 });
    setKgDraft(null);
  };
  const commitReps = () => {
    if (repsDraft == null) return;
    const reps = parse(repsDraft, 999);
    if (reps !== undefined && reps !== set.reps && !(done && !(reps > 0))) onCommit({ reps: reps == null ? null : Math.round(reps) });
    setRepsDraft(null);
  };

  // From what is shown: typed, logged, or the grey suggestion.
  const stepKg = (by) => {
    openKg();
    const from = parse(kgShown, 999) ?? target.kg ?? 0;
    const kg = Math.max(0, Math.min(999, Math.round((from + by) * 100) / 100));
    setKgDraft(null);
    Haptics.selectionAsync().catch(() => {});
    if (kg !== set.kg) onCommit({ kg });
  };

  useActiveStep(kgOpen, stepKg);

  const tick = () => {
    if (!IOS) setKgOpen(false);
    if (done) {
      onCommit({ done: false });
      return;
    }
    let kg = parse(kgShown, 999);
    let reps = parse(repsShown, 999);
    if (!logKg) {
      // Only ticking: the reps are confirmed, no weight.
      if (reps === undefined) {
        Alert.alert('Check the number', `The ${what} don't look right.`);
        return;
      }
      if (reps == null) reps = target.reps;
      if (!(reps > 0)) {
        Alert.alert(`How many ${what}?`, `Set the ${what} you did with − and +, then tick the set.`);
        return;
      }
      setRepsDraft(null);
      onDone({ kg: null, reps: Math.round(reps) });
      return;
    }
    if (kg === undefined || reps === undefined) {
      Alert.alert('Check the numbers', `The weight or the ${what} doesn't look right.`);
      return;
    }
    if (kg == null) kg = target.kg ?? (info.equip === 'bodyweight' || info.secs ? 0 : null);
    if (reps == null) reps = target.reps;
    if (kg == null) {
      Alert.alert('What weight?', `Type the weight you used for ${name} (0 for bodyweight), then tick the set.`);
      return;
    }
    if (!(reps > 0)) {
      Alert.alert(`How many ${what}?`, `Type the ${what} you did, then tick the set.`);
      return;
    }
    setKgDraft(null);
    setRepsDraft(null);
    onDone({ kg: Math.round(kg * 100) / 100, reps: Math.round(reps) });
  };

  // − and + step the reps from what is shown (typed, logged, or the grey suggestion).
  const stepReps = (by) => {
    const typed = parse(repsShown, 999);
    const from = typed == null || typed === undefined ? target.reps ?? 0 : typed;
    const reps = Math.max(1, Math.min(999, Math.round(from) + by));
    setRepsDraft(null);
    Haptics.selectionAsync().catch(() => {});
    if (reps !== set.reps) onCommit({ reps });
  };

  const rirIndex = RIR_STEPS.indexOf(set.rir ?? null);
  const nextRir = RIR_STEPS[(rirIndex + 1) % RIR_STEPS.length];
  const a11yName = type ? `${TYPE_NAME[type]} set` : `Set ${label}`;

  return (
    <>
    <View style={[styles.row, done && styles.rowDone]}>
      <Pressable
        onPress={finished ? undefined : onMenu}
        disabled={finished}
        accessibilityRole={finished ? 'text' : 'button'}
        accessibilityLabel={a11yName}
        accessibilityHint={finished ? undefined : 'Mark it as a warm-up, drop set or to failure, or delete it'}
        style={[styles.cSet, styles.cell]}
        hitSlop={4}
      >
        <Text style={[styles.setLabel, type && { color: TYPE_COLOR[type] }]}>{type ? TYPE_LABEL[type] : label}</Text>
      </Pressable>
      <Pressable
        onPress={!finished && prev && !done ? () => onCommit({ kg: prev.kg, reps: prev.reps }) : undefined}
        disabled={finished || !prev || done}
        accessibilityRole={prev && !finished && !done ? 'button' : 'text'}
        accessibilityLabel={prev ? `Previous: ${prev.text}` : 'No previous set'}
        accessibilityHint={prev && !finished && !done ? 'Copies it into this set' : undefined}
        style={[styles.cPrev, styles.cell]}
      >
        {/* Next to the kilos box there is no room for "69.75 × 8" on one line. */}
        <Text style={[styles.prev, logKg && prev?.kg > 0 && styles.prevTwo]} numberOfLines={logKg ? 2 : 1}>
          {!prev ? (hasLast ? '—' : '') : logKg ? prev.text.replace(' × ', '\n× ') : prev.text}
        </Text>
      </Pressable>
      {finished ? (
        <>
          {logKg ? <Text style={[styles.cKg, styles.cellText]}>{set.kg ? kgText(set.kg) : set.kg === 0 ? 'BW' : '–'}</Text> : null}
          <Text style={[logKg ? styles.cReps : styles.cRepsWide, styles.cellText]}>{set.reps}</Text>
          {logKg ? <Text style={[styles.cRir, styles.cellText, { color: colors.muted }]}>{set.rir == null ? '' : set.rir >= 4 ? '4+' : set.rir}</Text> : null}
        </>
      ) : (
        <>
          {logKg ? (
          <TextInput
            value={kgShown}
            onChangeText={setKgDraft}
            onFocus={openKg}
            onBlur={closeKg}
            onEndEditing={commitKg}
            placeholder={target.kg != null ? kgText(target.kg) : '–'}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_KG}
            selectTextOnFocus
            maxLength={6}
            style={[styles.cKg, styles.input, done && styles.inputDone]}
            accessibilityLabel={`${a11yName}, kilograms${target.kg != null && !kgShown ? `, suggested ${kgText(target.kg)}` : ''}`}
          />
          ) : null}
          <View style={[logKg ? styles.cReps : styles.cRepsWide, styles.repsGroup]}>
            <HoldStep
              onStep={() => stepReps(-1)}
              accessibilityLabel={`One ${what === 'reps' ? 'rep' : 'second'} less, ${a11yName}`}
              hitSlop={REP_SLOP}
              style={({ pressed }) => [styles.repBtn, !logKg && styles.repBtnWide, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Ionicons name="remove" size={16} color={colors.accentText} />
            </HoldStep>
            <TextInput
              value={repsShown}
              onChangeText={setRepsDraft}
              onEndEditing={commitReps}
              placeholder={target.reps != null ? String(target.reps) : '–'}
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              selectTextOnFocus
              maxLength={3}
              style={[styles.repsInput, styles.input, done && styles.inputDone]}
              accessibilityLabel={`${a11yName}, ${what}${target.reps != null && !repsShown ? `, suggested ${target.reps}` : ''}`}
            />
            <HoldStep
              onStep={() => stepReps(1)}
              accessibilityLabel={`One ${what === 'reps' ? 'rep' : 'second'} more, ${a11yName}`}
              hitSlop={REP_SLOP}
              style={({ pressed }) => [styles.repBtn, !logKg && styles.repBtnWide, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Ionicons name="add" size={16} color={colors.accentText} />
            </HoldStep>
          </View>
          {logKg ? (
          <Pressable
            onPress={() => onCommit({ rir: nextRir })}
            accessibilityRole="button"
            accessibilityLabel={`Reps left in the tank: ${set.rir == null ? 'not set' : set.rir}`}
            accessibilityHint="Changes it"
            style={[styles.cRir, styles.rirBtn]}
          >
            <Text style={[styles.rirText, set.rir != null && { color: colors.text }]}>{set.rir == null ? '–' : set.rir >= 4 ? '4+' : set.rir}</Text>
          </Pressable>
          ) : null}
        </>
      )}
      {finished ? (
        <View style={[styles.cCheck, styles.cell]}>
          <Ionicons name="checkmark" size={18} color={colors.accent2} />
        </View>
      ) : (
        <Pressable
          onPress={tick}
          accessibilityRole="checkbox"
          aria-checked={done}
          accessibilityLabel={`${a11yName} done`}
          style={({ pressed }) => [styles.cCheck, styles.check, done && styles.checkOn, { opacity: pressed ? 0.6 : 1 }]}
          hitSlop={4}
        >
          <Ionicons name="checkmark" size={20} color={done ? textOn(colors.accent2) : colors.muted} />
        </Pressable>
      )}
    </View>
    {kgOpen && logKg && !finished && !IOS ? <KgSteps onStep={stepKg} of={`, ${a11yName}`} style={styles.kgStepsRow} /> : null}
    </>
  );
}

/** One exercise of today's workout: its tips and its set rows. */
/**
 * `logKg` false: a quick workout, sets are only ticked (no KG or RIR).
 * `onSetCount(n)` is told the new number of working sets after one is added or deleted, and may give back what undoes it.
 * Once its last set is ticked it folds into one line, so the next exercise is there without scrolling
 * (`onFold`, and `onPlace(y)` for where the card is). Tap the line to open it again.
 * `current`: where the exercise you're on is, to bring this one forward.
 */
export function ExerciseCard({ ex, index, current, count, day, training, finished, logKg = true, cutting = false, rest, onRestChange, onRestDismiss, actions, onSwap, onNote, onHistory, onSetDone, onSetCount, onFold, onPlace }) {
  const info = exerciseInfo(ex.name, training, ex);
  const last = lastTime(training, ex.name, day, { withKg: logKg });
  const off = weeksOff(training, last, day, ex.name);
  const tip = suggestion(ex.name, last, info, { off, cutting });
  const stalled = !finished && !off && !cutting && isStalled(training, ex.name, day);
  const best = bestE1rm(training, ex.name, day);
  const [low] = info.reps;
  const works = ex.sets.filter((s) => s.type !== 'warmup');
  const doneWork = works.filter((s) => s.done !== false).length;
  const complete = works.length > 0 && doneWork >= works.length;
  const [folded, setFolded] = useState(complete);
  const folding = useRef(null);
  useEffect(() => () => clearTimeout(folding.current), []);
  const hasWarmups = ex.sets.some((s) => s.type === 'warmup');
  const workKg = works.find((s) => s.kg > 0)?.kg ?? tip.kg;
  const warmups = !finished && !hasWarmups && doneWork === 0 ? warmupSets(ex.name, workKg, info) : [];
  const unit = info.secs ? 's' : '';

  const suggestedWarmups = warmupSets(ex.name, workKg, info);
  const rows = ex.sets.map((set, j) => {
    const before = ex.sets.slice(0, j);
    if (set.type === 'warmup') {
      const sug = suggestedWarmups[before.filter((x) => x.type === 'warmup').length];
      return { set, j, label: 'W', type: 'warmup', prev: null, target: { kg: sug?.kg ?? null, reps: sug?.reps ?? 10 } };
    }
    const k = before.filter((x) => x.type !== 'warmup').length + 1;
    const p = last?.baseline ? last.sets[0] : last?.sets[k - 1];
    const prevText = p ? `${p.kg > 0 ? `${kgText(p.kg)} × ` : ''}${p.reps}${unit}` : null;
    // The set before this one today: its weight carries on (what you really used beats the suggestion).
    const prior = before.filter((x) => x.type !== 'warmup' && x.kg != null).pop();
    const reps = tip.up ? low : p?.reps ?? prior?.reps ?? tip.reps ?? low;
    return { set, j, label: String(k), type: set.type || null, prev: p ? { kg: p.kg, reps: p.reps, text: prevText } : null, target: { kg: prior?.kg ?? tip.kg, reps } };
  });

  const hasLast = rows.some((r) => r.prev); // the first time there is nothing to look back at

  const save = (j, values) => {
    const pr = best > 0 && setScore(values) > best && ex.sets[j].type !== 'warmup';
    Haptics.notificationAsync(pr ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    actions.updateSet(day, index, j, { ...values, done: true });
    const warmup = ex.sets[j].type === 'warmup';
    onSetDone(warmup ? SMALL_REST : restOf(training, ex.name), warmup);
    if (warmup || doneWork + 1 < works.length) return;
    Keyboard.dismiss();
    clearTimeout(folding.current);
    folding.current = setTimeout(() => {
      setFolded(true);
      onFold();
    }, FOLD_AFTER);
  };

  const done = (j, values) => {
    // With the ones of today too, so a big jump that is true is asked about once.
    const top = Math.max(best, ...works.filter((s) => s.done !== false).map(setScore));
    if (ex.sets[j].type === 'warmup' || !isOddSet(values, top)) {
      save(j, values);
      return;
    }
    Alert.alert(`${values.kg ? `${kgText(values.kg)} kg × ` : ''}${values.reps}${unit}?`, `That is about ${Math.round(setScore(values) / top)} times your best on ${ex.name}.`, [
      { text: 'Change it', style: 'cancel' },
      { text: "It's right", onPress: () => save(j, values) },
    ]);
  };

  const setMenu = (j) => {
    const s = ex.sets[j];
    const types = [
      ['warmup', 'Warm-up set'],
      [null, 'Working set'],
      ['drop', 'Drop set'],
      ['failure', 'To failure'],
    ].filter(([t]) => (s.type || null) !== t);
    showActions(`${ex.name}, ${s.type ? TYPE_NAME[s.type] : `set ${rows.find((r) => r.j === j)?.label}`}`, [
      ...types.map(([t, label]) => ({ label, onPress: () => actions.updateSet(day, index, j, { type: t || undefined }) })),
      {
        label: 'Delete set',
        destructive: true,
        onPress: () => {
          actions.removeSet(day, index, j);
          const planBack = s.type !== 'warmup' ? onSetCount?.(works.length - 1) : null;
          const undo = () => {
            actions.putBackSet(day, index, j, s);
            planBack?.();
          };
          showToast('Set deleted', { label: 'Undo', onPress: undo });
        },
      },
    ]);
  };

  const askWhere = () =>
    showActions(
      'Where does it hurt?',
      Object.entries(JOINTS).map(([joint, { label }]) => ({
        label,
        onPress: () => {
          const { hurts, sessions } = training;
          actions.sayHurt(day, joint, ex.name);
          showToast(`${label}: what loads it is swapped for 2 weeks`, { label: 'Undo', onPress: () => actions.takeBackHurt(day, hurts, sessions[day]) });
        },
      }))
    );

  // Its history is a tap on its name, and the warm-up has a line of its own on the card.
  const menu = () =>
    showActions(ex.name, [
      index < count - 1 ? { label: 'Do it last', onPress: () => actions.moveExercise(day, index, count - 1) } : null,
      current >= 0 && current < index ? { label: 'Do it now', onPress: () => actions.moveExercise(day, index, current) } : null,
      { label: 'Swap for another exercise', onPress: onSwap },
      { label: 'It hurts', onPress: askWhere },
      { label: ex.note ? 'Change the note' : 'Add a note', onPress: onNote },
      ex.note ? { label: 'Remove the note', onPress: () => actions.setExerciseNote(day, index, '') } : null,
      {
        label: 'Remove exercise',
        destructive: true,
        onPress: () => {
          actions.removeExercise(day, index);
          showToast(`${ex.name} removed`, { label: 'Undo', onPress: () => actions.putBackExercise(day, index, ex) });
        },
      },
    ].filter(Boolean));

  const timer = rest && !finished ? <RestTimer key={rest.since} since={rest.since} target={rest.target} onChange={onRestChange} onDismiss={onRestDismiss} /> : null;
  const place = onPlace && ((e) => onPlace(e.nativeEvent.layout.y));

  if (complete && folded && !finished) {
    const sets = ex.sets.filter((s) => s.type !== 'warmup');
    const kg = sets[0].kg || 0;
    const did = sets.every((s) => (s.kg || 0) === kg)
      ? `${kg > 0 ? `${kgText(kg)} kg × ` : ''}${sets.map((s) => s.reps).join(', ')}${unit}`
      : sets.map((s) => `${kgText(s.kg || 0)} × ${s.reps}`).join(' · ');
    return (
      <View style={[styles.card, styles.folded]} onLayout={place}>
        <Pressable onPress={() => setFolded(false)} accessibilityRole="button" aria-expanded={false} accessibilityLabel={`${ex.name} done: ${did}`} accessibilityHint="Opens its sets" style={styles.foldedHead}>
          <Text style={[styles.name, { flexShrink: 1 }]}>✅ {ex.name}</Text>
          <Text style={styles.foldedSets}>{did}</Text>
        </Pressable>
        {timer}
      </View>
    );
  }

  return (
    <View style={styles.card} onLayout={place}>
      <View style={styles.head}>
        <Pressable onPress={onHistory} accessibilityRole="button" accessibilityHint="Shows its history and records" style={{ flex: 1 }}>
          <Text style={styles.name}>
            {complete ? '✅ ' : ''}
            {ex.name}
          </Text>
          <Text style={styles.meta}>
            {muscleLabel(ex.name, info.muscle)} · {info.reps[0]}–{info.reps[1]} {info.secs ? 'seconds' : 'reps'} · rest {clock(restOf(training, ex.name))}
          </Text>
        </Pressable>
        {!finished ? (
          <Pressable onPress={menu} accessibilityRole="button" accessibilityLabel={`More options for ${ex.name}`} hitSlop={6} style={styles.more}>
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {ex.for ? <Text style={styles.lastLine}>Instead of {ex.for}</Text> : null}
      {!finished ? <Text style={[styles.tip, tip.up && { color: colors.accent2 }]}>{tip.up ? '⬆️ ' : '🎯 '}{tip.text}</Text> : null}
      {!finished && last ? <Text style={styles.lastLine}>{last.day ? `Last time ${shortDate(last.day)}` : 'From the weights in your plan'}</Text> : null}
      {ex.note ? <Text style={styles.note}>📝 {ex.note}</Text> : null}
      {stalled ? (
        <Pressable onPress={() => Alert.alert('No progress in 3 sessions', STALL_TIPS.join('\n\n'))} accessibilityRole="button" style={({ pressed }) => [styles.warmup, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.warmupText}>⚠️ No progress in 3 sessions</Text>
          <Text style={styles.warmupAdd}>What to do</Text>
        </Pressable>
      ) : null}
      {warmups.length ? (
        <Pressable
          onPress={() => actions.addWarmups(day, index, warmups)}
          accessibilityRole="button"
          accessibilityLabel={`Add warm-up sets: ${warmups.map((x) => `${x.kg} kilos for ${x.reps}`).join(', ')}`}
          style={({ pressed }) => [styles.warmup, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={styles.warmupText}>
            🔥 Warm up: {warmups.map((x) => `${kgText(x.kg)} × ${x.reps}`).join(' · ')}
          </Text>
          <Text style={styles.warmupAdd}>Add</Text>
        </Pressable>
      ) : null}

      <View style={styles.table}>
        <View style={styles.tHead} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Text style={[styles.cSet, styles.th]}>SET</Text>
          <Text style={[styles.cPrev, styles.th, styles.thLast]} numberOfLines={1}>
            {hasLast ? 'LAST' : ''}
          </Text>
          {logKg ? <Text style={[styles.cKg, styles.th]}>{info.equip === 'bodyweight' ? '+KG' : 'KG'}</Text> : null}
          <Text style={[logKg ? styles.cReps : styles.cRepsWide, styles.th]}>{info.secs ? 'SECS' : 'REPS'}</Text>
          {logKg ? <Text style={[styles.cRir, styles.th]}>RIR</Text> : null}
          <View style={styles.cCheck} />
        </View>
        {rows.map((r) => (
          <SetRow
            key={r.j}
            set={r.set}
            label={r.label}
            type={r.type}
            prev={r.prev}
            hasLast={hasLast}
            target={r.target}
            info={info}
            name={ex.name}
            finished={finished}
            logKg={logKg}
            onCommit={(patch) => actions.updateSet(day, index, r.j, patch)}
            onDone={(values) => done(r.j, values)}
            onMenu={() => setMenu(r.j)}
          />
        ))}
      </View>
      {timer}
      {!finished ? (
        <Pressable
          onPress={() => {
            actions.addSetRow(day, index);
            onSetCount?.(works.length + 1);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Add a set to ${ex.name}`}
          style={({ pressed }) => [styles.addSet, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="add" size={18} color={colors.accentText} />
          <Text style={styles.addSetText}>Add set</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = accentStyles(() => ({
  card: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, padding: 12, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', marginRight: -6 },
  folded: { paddingVertical: 4 },
  foldedHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', alignContent: 'center', columnGap: 10, minHeight: MIN_TAP, paddingVertical: 4 },
  foldedSets: { color: colors.muted, fontSize: 14, ...num },
  name: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  more: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  tip: { color: colors.text, fontSize: 13, marginTop: 6, lineHeight: 18 },
  lastLine: { color: colors.muted, fontSize: 12, marginTop: 2 },
  note: { color: colors.text, fontSize: 13, marginTop: 6, lineHeight: 18, fontStyle: 'italic' },
  warmup: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#2A2010', borderRadius: 10, paddingHorizontal: 10, minHeight: 40, marginTop: 8 },
  warmupText: { flex: 1, color: colors.fire, fontSize: 13, ...num },
  warmupAdd: { color: colors.fire, fontSize: 14, fontWeight: '800' },
  table: { marginTop: 10 },
  tHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 4 },
  th: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textAlign: 'center' },
  thLast: { textAlign: 'left', paddingLeft: 1, letterSpacing: 0 }, // all of it fits on the narrow iPhones
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, borderRadius: 10, marginHorizontal: -4, paddingHorizontal: 4 },
  rowDone: { backgroundColor: 'rgba(43, 217, 166, 0.12)' },
  cell: { alignItems: 'center', justifyContent: 'center', minHeight: 40 },
  cellText: { color: colors.text, fontSize: 15, textAlign: 'center', ...numBold },
  cSet: { width: 30 },
  cPrev: { flex: 1, minWidth: 0, alignItems: 'flex-start', paddingLeft: 4 },
  cKg: { width: 56 },
  cReps: { width: 92 },
  cRepsWide: { flex: 1.6, maxWidth: 150, minWidth: 0 },
  cRir: { width: 32 },
  repsGroup: { flexDirection: 'row', alignItems: 'center' },
  repsInput: { flex: 1, minWidth: 0 },
  repBtn: { width: 26, height: 36, alignItems: 'center', justifyContent: 'center' },
  repBtnWide: { width: 44, flexShrink: 1, minWidth: 32 },
  cCheck: { width: 40 },
  kgSteps: { flexDirection: 'row', gap: 8 },
  kgStepsRow: { marginTop: 2, marginBottom: 6 },
  kgStepsBar: { flex: 1, marginRight: 8 },
  kgStep: { flex: 1, minHeight: MIN_TAP, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  kgStepText: { color: colors.accentText, fontSize: 15, ...numBold },
  setLabel: { color: colors.text, fontSize: 15, ...numBold },
  prev: { color: colors.muted, fontSize: 13, ...num },
  prevTwo: { fontSize: 12, lineHeight: 15 },
  input: { height: 36, borderRadius: 8, backgroundColor: colors.cardAlt, color: colors.text, fontSize: 16, textAlign: 'center', paddingVertical: 0, ...numBold },
  inputDone: { backgroundColor: 'transparent' },
  rirBtn: { height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rirText: { color: colors.muted, fontSize: 15, ...numBold },
  check: { height: 36, borderRadius: 8, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent2 },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 40, marginTop: 8, borderRadius: 10, backgroundColor: colors.cardAlt },
  addSetText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  rest: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cardAlt, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingLeft: 12, paddingVertical: 4, marginTop: 8 },
  restText: { color: colors.text, fontSize: 15, fontWeight: '700', ...num },
  restBar: { height: 3, borderRadius: 2, backgroundColor: colors.border, marginTop: 4, marginRight: 6, overflow: 'hidden' },
  restFill: { height: 3, backgroundColor: colors.accentText },
  restBtn: { minWidth: 40, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  restBtnText: { color: colors.accentText, fontSize: 14, fontWeight: '700', ...num },
}));
