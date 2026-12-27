import React, { useState } from 'react';
import { LayoutAnimation, Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { factOfDay } from './alterFacts';
import { askLine, isHeavy } from './alterLines';
import { balance } from './balance';
import { nowHHMM, shiftTime } from './clock';
import { coachLine, toneFor } from './coachLines';
import { parseDay, shiftDay } from './dates';
import { GUIDES, isCoach, laterTimes, nextUp, nudgeTime, promiseNow, tidy, timeOn, whysFor, withWhy } from './guide';
import { WHY_MAX } from './planImport';
import { coreHabitIds, isPerfectDay } from './program';
import { isNewcomer } from './newcomer';
import { ensurePermission } from './reminders';
import { isReviewed } from './review';
import { needsGoal } from './selfTicks';
import { isAsleep } from './sleep';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { isVacation } from './wellbeing';

const FIVE = 10 * 60 * 1000; // five minutes of it, and a few to get going
const DAY_OVER = 20;
// With nothing to ask for it speaks up four afternoons a week, and is quiet on the others: the part of your week that is
// out of hand on Wednesday and Sunday, something it noticed (alterFacts.js) on Tuesday and Friday.
const UNEVEN = [0, 3];
const FACT = [2, 5];

/**
 * What your coach has to say at this moment: { text, habit, word, area }, or null. `habit` is what it asks for, `word`
 * your promise about it (guide.js) and `area` the part of your week that is out of hand (balance.js). In the first week
 * `goal` says that the habit has no number to reach yet.
 */
export function coachSays(state, now, level) {
  const today = dayKey(now);
  if (!isCoach(state) || isAsleep(state, nowHHMM(now)) || state.badDays?.[today] || isVacation(state, today)) return null;
  const say = (key, fill) => coachLine(key, toneFor(state, level, today), today, fill);
  const word = promiseNow(state, now);
  if (word && !word.broken) return { text: say('promised', { habit: word.habit.name, time: word.time }), habit: word.habit, word };
  if (word) return { text: say('broken', { habit: word.habit.name, time: word.time, now: nowHHMM(now) }), habit: word.habit, word };
  const habit = nextUp(state, now);
  if (habit && needsGoal(habit.name) && !state.nutrition?.goal && isNewcomer(state, today)) return { text: `${habit.name}. How much? Set your goal.`, habit, goal: true };
  if (habit) return { text: askLine(state, now, level, habit), habit };
  if (now.getHours() >= DAY_OVER && isPerfectDay(state, today) && isReviewed(state.journal[today])) return { text: say('over') };
  // Nothing to ask for: your word, if you kept it, or the part of your week that is out of hand.
  const p = state.prefs?.promise;
  if (p?.day === today && (state.completions[today] || []).includes(p.id)) return { text: say('kept') };
  if (now.getHours() < 12 || isHeavy(state, today)) return null;
  const weekday = parseDay(today).getDay();
  if (FACT.includes(weekday)) return factOfDay(state, today);
  const week = UNEVEN.includes(weekday) ? balance(state, today) : null;
  if (!week?.lopsided) return null;
  const { weakest: area, strongest } = week;
  return { text: say('uneven', { Good: strongest.label, good: strongest.label.toLowerCase(), Bad: area.label, bad: area.label.toLowerCase(), note: area.note }), area };
}

/**
 * Your coach on Today, over the head of your alter in the ring: it asks for one core habit at a time. You did it, you
 * say when, or you say no and it asks why; every answer changes something. With nothing to say, `children` take its place.
 */
export default function CoachCard({ now, level, onDo, onOpen, children }) {
  const { state, setPref, toggleCore, setTimeOff } = useStore();
  const [step, setStep] = useState(null); // 'when' | 'why' | one of WHYS, with the habit it is about
  const today = dayKey(now);
  const tone = toneFor(state, level, today);
  const say = (key, fill, slot) => coachLine(key, tone, today, fill, slot);
  const says = coachSays(state, now, level);
  if (!says && !step) return children ?? null;
  const word = says?.word;
  const up = step?.habit ?? says?.habit;
  const { why: reason } = state.prefs ?? {}; // why you are doing all this, in your own words
  const move = (next) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Haptics.selectionAsync().catch(() => {});
    setStep(next);
  };
  // It comes back at that time, also with the app closed.
  const soon = { label: 'In ten minutes', main: true, onPress: () => promise(now.getTime() + FIVE) };
  const fine = (label) => ({ label, quiet: true, onPress: () => move(null) });
  const promise = (at, day = today) => {
    ensurePermission().catch(() => {});
    setPref('promise', { id: up.id, at, day });
    move(null);
  };
  const no = () => {
    const dropped = state.prefs?.dropped?.day === today ? state.prefs.dropped.ids : [];
    setPref('dropped', { day: today, ids: [...dropped, up.id] });
    if (word) setPref('promise', null);
    // Why is asked once a day: twice is an interrogation.
    move(state.prefs?.whys?.[today] ? null : { name: 'why', habit: up });
  };
  const answer = (why) => {
    setPref('whys', withWhy(state, today, up.id, why));
    if (why === 'forgot') {
      ensurePermission().catch(() => {});
      setPref('nudges', { ...state.prefs?.nudges, [up.id]: nudgeTime(state, up.id) });
    }
    if (why === 'time') setPref('promise', { id: up.id, day: shiftDay(today, 1), at: timeOn(shiftDay(today, 1), morning(state)) });
    move({ name: why, habit: up });
  };

  let { text } = says ?? {};
  let buttons = [];
  if (step?.name === 'when') {
    text = `${up.name}. When?`;
    buttons = [...laterTimes(state, now, up.id).map((t) => ({ label: t, onPress: () => promise(timeOn(today, t)) })), fine('Back')];
  } else if (step?.name === 'why') {
    text = say('why');
    buttons = whysFor(up).map(({ key, label }) => ({ label, onPress: () => answer(key) }));
  } else if (step?.name === 'forgot') {
    text = say('forgot', { time: state.prefs?.nudges?.[up.id] ?? '' });
    buttons = [{ label: 'OK', onPress: () => move(null) }];
  } else if (step?.name === 'time') {
    text = say('time');
    buttons = [{ label: 'OK', onPress: () => move(null) }];
  } else if (step?.name === 'mood') {
    text = reason ? `You told me why: “${reason}”. Five minutes.` : say('mood');
    buttons = [{ ...soon, label: 'Five minutes' }, fine('Not today')];
  } else if (step?.name === 'phone') {
    text = say('phone', { habit: up.name });
    buttons = [soon, fine('Not today')];
  } else if (step?.name === 'ill') {
    text = say('ill');
    const rest = (label, days, main) => ({ label, main, onPress: () => { move(null); setTimeOff({ from: today, to: shiftDay(today, days - 1), why: 'ill' }, today); } });
    buttons = [rest('Rest for three days', 3, true), rest('Just today', 1)];
  } else if (step?.name === 'much') {
    const only = coreHabitIds(state).length < 2;
    text = say('much');
    buttons = only
      ? [{ label: 'OK', onPress: () => move(null) }]
      : [
          { label: 'Take it out of my core', main: true, onPress: () => { toggleCore(up.id); move(null); } },
          fine('Keep it'),
        ];
  } else if (word && !word.broken) {
    buttons = [{ label: 'Done already', onPress: () => onDo(word.habit) }];
  } else if (up && says?.goal) {
    buttons = [
      { label: 'Set my goal', main: true, onPress: () => onOpen({ tab: 'train', view: 'calories' }) },
      { label: 'Did it', onPress: () => onDo(up) },
      { label: 'Not today', quiet: true, onPress: no },
    ];
  } else if (up) {
    buttons = [
      { label: 'Did it', main: true, onPress: () => onDo(up) },
      ...(laterTimes(state, now, up.id).length ? [{ label: word ? 'New time' : 'Later', onPress: () => move({ name: 'when', habit: up }) }] : []),
      { label: 'Not today', quiet: true, onPress: no },
    ];
  } else if (says.area) {
    buttons = [{ label: `Open ${says.area.label}`, onPress: () => onOpen(says.area) }];
  }

  return (
    <View style={[styles.card, styles.bubble, word?.broken && !step && styles.broken]} accessibilityRole="summary">
      <Text style={[styles.text, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
        {text}
      </Text>
      {buttons.length ? (
        <View style={styles.buttons}>
          {buttons.map(({ label, onPress, main, quiet }) => (
            <Pressable
              key={label}
              onPress={onPress}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, main && styles.main, quiet && styles.quiet, pressed && { opacity: 0.7 }]}
            >
              <Text style={[styles.buttonText, main && { color: '#FFFFFF' }, quiet && { color: colors.muted }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={[styles.tail, word?.broken && !step && styles.broken]} />
    </View>
  );
}

const morning = (state) => shiftTime(state.reminders?.schedule?.wake ?? '08:00', 45);

/** Asked once on Today, and changed in Settings after that: how it treats you, and why you are doing this. */
export function GuideQuestion({ name }) {
  const { state, setPref } = useStore();
  const [picked, setPicked] = useState(null);
  const [why, setWhy] = useState('');
  const next = (fn) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    fn();
  };
  const save = () =>
    next(() => {
      if (why.trim()) setPref('why', why.trim());
      setPref('guide', picked);
    });
  return (
    <View style={styles.card}>
      <Text style={styles.text}>{picked ? 'Why are you doing this?' : `How should ${name} treat you?`}</Text>
      {picked ? (
        <>
          <WhyInput value={why} onChange={setWhy} onDone={save} />
          <Pressable onPress={save} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.main, pressed && { opacity: 0.7 }]}>
            <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>{why.trim() ? 'Save' : 'Skip'}</Text>
          </Pressable>
        </>
      ) : (
        <GuidePicker onPick={(key) => next(() => (state.prefs?.why ? setPref('guide', key) : setPicked(key)))} />
      )}
    </View>
  );
}

/** One sentence of yours, which comes back only when you are about to let go. */
export function WhyInput({ value, onChange, onDone }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onBlur={onDone}
      multiline
      submitBehavior="blurAndSubmit"
      returnKeyType="done"
      maxLength={WHY_MAX}
      placeholder="One honest sentence. You get it back when you are about to let go."
      placeholderTextColor={colors.muted}
      accessibilityLabel="Why you are doing this"
      style={styles.why}
    />
  );
}

const TIDY = {
  rest: (name, times) => [`${name} asks every day, but your program has ${times} ${times === 1 ? 'workout' : 'workouts'} a week. Days of rest are not misses.`, `Ask ${times}× a week`],
  heavy: (name) => [`You keep missing ${name}, and it costs you every day.`, 'Take it out of my core'],
  unused: (name) => [`${name}: not once in two weeks.`, 'Put it away'],
  automatic: (name) => [`${name}: part of you by now. Free the place for something harder?`, 'Out of my core'],
};

/** One question a week, so the app stays as small as what you use (see tidy in guide.js). `onQuiet` opens the choice of what reminds you. */
export function TidyCard({ today, onQuiet }) {
  const { state, setPref, toggleCore, deleteHabit, setHabitTimes } = useStore();
  const ask = tidy(state, today);
  if (!ask) return null;
  const { kind, habit, times, count } = ask;
  const many = kind === 'many';
  const [text, label] = many ? [`${count} habits can remind you when they are still open. Want some of them quiet?`, 'Choose'] : TIDY[kind](habit.name, times);
  const answer = (go) => {
    if (many && go) return onQuiet();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (many) return setPref('quietAsked', true);
    if (go && kind === 'unused') deleteHabit(habit.id);
    else if (go && kind === 'rest') setHabitTimes(habit.id, times);
    else if (go) toggleCore(habit.id);
    return setPref('tidied', { ...state.prefs?.tidied, [habit.id]: today });
  };
  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.text}>{text}</Text>
      <View style={styles.buttons}>
        <Pressable onPress={() => answer(true)} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}>
          <Text style={styles.buttonText}>{label}</Text>
        </Pressable>
        <Pressable onPress={() => answer(false)} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.quiet, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.buttonText, { color: colors.muted }]}>{many ? 'All of them' : 'Keep it'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The two ways the app can treat you, to pick one. */
export function GuidePicker({ value, onPick }) {
  return (
    <View style={styles.guides} accessibilityRole="radiogroup">
      {GUIDES.map(({ key, icon, name, line }) => {
        const on = value === key;
        return (
          <Pressable
            key={key}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onPick(key);
            }}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${name}. ${line}`}
            style={({ pressed }) => [styles.guide, on && styles.guideOn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name={icon} size={22} color={on ? colors.accentText : colors.muted} />
            <Text style={styles.guideName}>{name}</Text>
            <Text style={styles.guideLine}>{line}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = accentStyles(() => ({
  card: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.accentText, padding: 14, marginBottom: 14, gap: 12 },
  broken: { borderColor: colors.danger },
  // A speech bubble: its tail points down at your alter.
  bubble: { marginBottom: 20 },
  tail: { position: 'absolute', bottom: -9, left: '50%', marginLeft: -8, width: 16, height: 16, backgroundColor: colors.card, borderColor: colors.accentText, borderRightWidth: 1, borderBottomWidth: 1, transform: [{ rotate: '45deg' }] },
  text: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '700' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { flexGrow: 1, minHeight: MIN_TAP, paddingHorizontal: 14, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  main: { backgroundColor: colors.accent, borderColor: colors.accent },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  buttonText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  why: { minHeight: 72, borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, fontSize: 16, lineHeight: 22, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  guides: { flexDirection: 'row', gap: 10 },
  guide: { flex: 1, padding: 14, borderRadius: 16, gap: 6, backgroundColor: colors.cardAlt, borderWidth: 1.5, borderColor: colors.border },
  guideOn: { borderColor: colors.accentText, backgroundColor: colors.accentSoft },
  guideName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  guideLine: { color: colors.muted, fontSize: 13, lineHeight: 18 },
}));
