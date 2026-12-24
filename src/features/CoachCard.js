import React, { useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { VOICES } from './alterLines';
import { balance } from './balance';
import { nowHHMM, shiftTime } from './clock';
import { coachLine, toneOf } from './coachLines';
import { shiftDay } from './dates';
import { GUIDES, WHYS, isCoach, laterTimes, nextUp, nudgeTime, promiseNow, timeOn, withWhy } from './guide';
import { coreHabitIds } from './program';
import { ensurePermission } from './reminders';
import { isAsleep } from './sleep';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { isVacation } from './wellbeing';

const FIVE = 10 * 60 * 1000; // five minutes of it, and a few to get going

/**
 * What your coach has to say at this moment: { text, habit, word, area }, or null. `habit` is what it asks for, `word`
 * your promise about it (guide.js) and `area` the part of your week that is out of hand (balance.js).
 */
export function coachSays(state, now, level) {
  const today = dayKey(now);
  if (!isCoach(state) || isAsleep(state, nowHHMM(now)) || state.badDays?.[today] || isVacation(state, today)) return null;
  const say = (key, fill) => coachLine(key, toneOf(level), today, fill);
  const word = promiseNow(state, now);
  if (word && !word.broken) return { text: `${word.habit.name} at ${word.time}. I remember.`, habit: word.habit, word };
  if (word) return { text: say('broken', { habit: word.habit.name, time: word.time, now: nowHHMM(now) }), habit: word.habit, word };
  const habit = nextUp(state, now);
  if (habit) return { text: ask(level, today, habit), habit };
  // Nothing to ask for: your word, if you kept it, or the part of your week that is out of hand.
  const p = state.prefs?.promise;
  if (p?.day === today && (state.completions[today] || []).includes(p.id)) return { text: say('kept') };
  const week = now.getHours() >= 12 ? balance(state, today) : null;
  if (!week?.lopsided) return null;
  const { weakest: area, strongest } = week;
  const text = say('uneven', { good: strongest.label.toLowerCase(), bad: area.label.toLowerCase(), note: area.note });
  return { text: text[0].toUpperCase() + text.slice(1), area };
}

/**
 * Your coach on Today, over the head of your alter in the ring: it asks for one core habit at a time. You did it, you
 * say when, or you say no and it asks why; every answer changes something. Nothing to ask for, nothing on screen.
 */
export default function CoachCard({ now, level, onDo, onOpen }) {
  const { state, setPref, toggleCore } = useStore();
  const [step, setStep] = useState(null); // 'when' | 'why' | one of WHYS, with the habit it is about
  const today = dayKey(now);
  const tone = toneOf(level);
  const say = (key, fill, slot) => coachLine(key, tone, today, fill, slot);
  const says = coachSays(state, now, level);
  if (!says && !step) return null;
  const word = says?.word;
  const up = step?.habit ?? says?.habit;
  const move = (next) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Haptics.selectionAsync().catch(() => {});
    setStep(next);
  };
  // It comes back at that time, also with the app closed.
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
    buttons = [...laterTimes(state, now, up.id).map((t) => ({ label: t, onPress: () => promise(timeOn(today, t)) })), { label: 'Back', quiet: true, onPress: () => move(null) }];
  } else if (step?.name === 'why') {
    text = say('why');
    buttons = WHYS.map(({ key, label }) => ({ label, onPress: () => answer(key) }));
  } else if (step?.name === 'forgot') {
    text = say('forgot', { time: state.prefs?.nudges?.[up.id] ?? '' });
    buttons = [{ label: 'OK', onPress: () => move(null) }];
  } else if (step?.name === 'time') {
    text = say('time');
    buttons = [{ label: 'OK', onPress: () => move(null) }];
  } else if (step?.name === 'mood') {
    text = say('mood');
    buttons = [
      { label: 'Five minutes', main: true, onPress: () => promise(now.getTime() + FIVE) },
      { label: 'Not today', quiet: true, onPress: () => move(null) },
    ];
  } else if (step?.name === 'much') {
    const only = coreHabitIds(state).length < 2;
    text = say('much');
    buttons = only
      ? [{ label: 'OK', onPress: () => move(null) }]
      : [
          { label: 'Take it out of my core', main: true, onPress: () => { toggleCore(up.id); move(null); } },
          { label: 'Keep it', quiet: true, onPress: () => move(null) },
        ];
  } else if (word && !word.broken) {
    buttons = [{ label: 'Done already', onPress: () => onDo(word.habit) }];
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

/** What it says when you tap it at your level, about this habit: the same line all day. */
function ask(level, today, habit) {
  const lines = VOICES[Math.max(0, Math.min(level, VOICES.length) - 1)].todo;
  return lines[(Number(today.slice(8)) + habit.name.length) % lines.length].replace('{habit}', () => habit.name);
}

/** Asked once on Today, and changed in Settings after that. */
export function GuideQuestion({ name }) {
  const { setPref } = useStore();
  return (
    <View style={styles.card}>
      <Text style={styles.text}>How should {name} treat you?</Text>
      <GuidePicker
        onPick={(key) => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setPref('guide', key);
        }}
      />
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
  guides: { flexDirection: 'row', gap: 10 },
  guide: { flex: 1, padding: 14, borderRadius: 16, gap: 6, backgroundColor: colors.cardAlt, borderWidth: 1.5, borderColor: colors.border },
  guideOn: { borderColor: colors.accentText, backgroundColor: colors.accentSoft },
  guideName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  guideLine: { color: colors.muted, fontSize: 13, lineHeight: 18 },
}));
