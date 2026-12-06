import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, ProgressBar, Title } from '../components';
import { colors, MIN_TAP, pixel, textOn } from '../theme';
import { dayKey, useStore } from '../store';
import { programStatus } from '../program';
import { useNow } from '../now';
import { sleepBucket, sleepMinutes } from '../sleep';
import { fmtDuration } from '../clock';
import { weekWins } from '../insights';
import { foodTargets } from '../nutrition';
import { fmt } from '../planUi';
import { prsOn, templateFor } from '../training';
import SupportSheet from '../SupportSheet';
import { LOW_MOOD } from '../wellbeing';
import {
  ENERGY,
  ENERGY_LABELS,
  MOOD_LABELS,
  MOODS,
  REVIEW_XP,
  SLEEP,
  TIME,
  WINS,
  dayProgress,
  isReviewed,
  labelFor,
} from '../review';

const EMPTY = {
  mood: 0,
  energy: 0,
  sleep: undefined, // undefined = not chosen yet, so the morning sleep log fills it in
  time: [],
  wins: [],
  improve: '',
  upset: '',
  focusHabit: null,
};

/** An optional free-text answer. */
function Note({ title, placeholder, value, onChange }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{title}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={title}
        multiline
        maxLength={500}
        style={styles.note}
      />
    </View>
  );
}

/** A row of 5 emoji buttons for a 1–5 rating. */
function Rating({ title, emojis, labels, value, onChange }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{title}</Text>
      <View style={styles.ratingRow} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {emojis.map((e, i) => {
          const on = value === i + 1;
          return (
            <Pressable
              key={e}
              onPress={() => onChange(on ? 0 : i + 1)}
              accessibilityRole="radio"
              accessibilityLabel={`${title}: ${labels[i]}`}
              aria-selected={on}
              style={[styles.rating, on && styles.ratingOn]}
            >
              <Text style={styles.ratingEmoji} maxFontSizeMultiplier={1.2}>
                {e}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.ratingHint}>{value ? labels[value - 1] : ' '}</Text>
    </View>
  );
}

/** Chips: single choice (value is a key) or multiple (value is an array of keys). */
function Chips({ title, sub, options, value, onChange, multiple = false, color = colors.accent }) {
  const isOn = (k) => (multiple ? value.includes(k) : value === k);
  const toggle = (k) => {
    if (!multiple) return onChange(value === k ? null : k);
    onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  };
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{title}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      <View
        style={styles.chips}
        accessibilityRole={multiple ? undefined : 'radiogroup'}
        accessibilityLabel={title}
      >
        {options.map((o) => {
          const on = isOn(o.key);
          return (
            <Pressable
              key={o.key}
              onPress={() => toggle(o.key)}
              accessibilityRole={multiple ? 'checkbox' : 'radio'}
              accessibilityLabel={o.label}
              {...(multiple ? { 'aria-checked': on } : { 'aria-selected': on })}
              style={[styles.chip, on && { backgroundColor: color, borderColor: color }]}
            >
              <Text style={[styles.chipText, on && { color: textOn(color) }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Fact({ value, label, color = colors.text }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.factValue, { color }]}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
  );
}

export default function ReviewScreen() {
  const { state, saveJournal } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const saved = state.journal[today];
  const [draft, setDraft] = useState(() => ({ ...EMPTY, ...(saved?.reviewed ? saved : { mood: saved?.mood ?? 0 }) }));
  const [justSaved, setJustSaved] = useState(false);
  const [support, setSupport] = useState(false);
  // The 30-second review is mood + energy (+ sleep, already filled in). The rest is optional.
  const hasExtras = !!(saved?.time?.length || saved?.wins?.length || saved?.improve || saved?.upset || saved?.focusHabit);
  const [more, setMore] = useState(hasExtras);
  // The sleep you logged this morning fills in the sleep question.
  const loggedSleep = sleepBucket(sleepMinutes(state.sleep?.[today]));
  const sleepValue = draft.sleep === undefined ? loggedSleep : draft.sleep;

  useEffect(() => {
    if (!justSaved) return undefined;
    const t = setTimeout(() => setJustSaved(false), 2000);
    return () => clearTimeout(t);
  }, [justSaved]);

  const set = (key) => (v) => setDraft((d) => ({ ...d, [key]: v }));
  const done = isReviewed(saved);

  // What today looked like, worked out from the rest of the app.
  const doneIds = state.completions[today] || [];
  const habitsDone = state.habits.filter((h) => doneIds.includes(h.id));
  const xpToday = habitsDone.reduce((n, h) => n + (h.xp || 0), 0) + (done ? REVIEW_XP : 0);
  const run = programStatus(state, today);
  // Food, training and sleep, already summed up from the rest of the app.
  const food = state.body.food[today];
  const target = foodTargets(state, today);
  const session = state.training.sessions[today];
  const sessionSets = session ? session.exercises.reduce((n, e) => n + e.sets.length, 0) : 0;
  const prs = session ? prsOn(state.training, today) : [];
  const slept = sleepMinutes(state.sleep?.[today]);
  const summary = [
    food ? `🍽️ ${fmt(food.kcal || 0)} / ${fmt(target.kcal)} kcal · ${food.protein ?? 0} / ${target.protein} g protein` : '🍽️ Food not logged yet',
    sessionSets ? `🏋️ ${templateFor(session.template)?.name || 'Workout'} · ${sessionSets} sets${prs.length ? ` · 🏆 ${prs.join(', ')}` : ''}` : '🏋️ No workout today',
    slept != null ? `😴 ${fmtDuration(slept)} of sleep last night` : null,
  ].filter(Boolean);
  const wins = weekWins(state, today);
  const time = dayProgress(now);
  const hour = now.getHours();
  const timeHint =
    hour >= 18
      ? 'Evening is the best time to look back on your day.'
      : hour >= 12
        ? 'Best done this evening, but you can start now and update it later.'
        : 'Your day has just started. Come back tonight to review it.';

  const canSave = draft.mood > 0;
  const onSave = () => {
    if (!canSave) return;
    saveJournal(today, { ...saved, ...draft, sleep: sleepValue ?? null, reviewed: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setJustSaved(true);
  };

  const past = Object.entries(state.journal)
    .filter(([k, e]) => k !== today && (isReviewed(e) || e.mood))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, 7);

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      <Title sub="Look back on your day in one minute">Review</Title>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Your day so far</Text>
          <Text style={styles.timeLeft}>
            {time.hoursLeft}h {time.minsLeft}m left
          </Text>
        </View>
        <View style={{ marginTop: 10 }} accessible accessibilityLabel={`${Math.round(time.pct * 100)} percent of the day has passed`}>
          <ProgressBar value={time.pct} color={colors.fire} height={8} />
        </View>
        <Text style={styles.sub}>{timeHint}</Text>
        <View style={styles.facts}>
          <Fact value={`${habitsDone.length}/${state.habits.length}`} label="habits done" color={colors.accent2} />
          <Fact value={`+${xpToday}`} label="XP today" color="#FFC845" />
          <Fact
            value={run.todayDone ? '✅' : `${run.todayCoreDone}/${run.coreCount}`}
            label={`${run.phase.name} · day ${run.phaseDay}`}
            color={run.phase.color}
          />
        </View>
        {summary.map((l) => (
          <Text key={l} style={styles.summaryLine}>
            {l}
          </Text>
        ))}
      </Card>

      <Card>
        <Rating title="How was your mood?" emojis={MOODS} labels={MOOD_LABELS} value={draft.mood} onChange={set('mood')} />
        {draft.mood > 0 && draft.mood <= LOW_MOOD ? (
          <Pressable onPress={() => setSupport(true)} accessibilityRole="button" style={styles.supportLink}>
            <Text style={styles.supportText}>💙 Heavy day? Talking to someone helps</Text>
          </Pressable>
        ) : null}
        <Rating title="Your energy" emojis={ENERGY} labels={ENERGY_LABELS} value={draft.energy} onChange={set('energy')} />
        <Chips title="Sleep last night" options={SLEEP} value={sleepValue} onChange={set('sleep')} color="#5CA8FF" />
      </Card>

      {!more ? (
        <Pressable onPress={() => setMore(true)} accessibilityRole="button" aria-expanded={false} style={styles.moreBtn}>
          <Text style={styles.moreText}>＋ Add more (time, wins, notes, tomorrow&apos;s focus): optional</Text>
        </Pressable>
      ) : null}

      {more ? (
      <>
      <Card>
        <Chips
          title="Where did your time go?"
          sub="Pick everything that took a big part of your day."
          options={TIME}
          value={draft.time}
          onChange={set('time')}
          multiple
          color="#B57CFF"
        />
      </Card>

      <Card>
        <Chips title="Today's wins" options={WINS} value={draft.wins} onChange={set('wins')} multiple color={colors.accent2} />
      </Card>

      <Card>
        <Note
          title="What do I need to improve?"
          placeholder="e.g. Go to bed before midnight"
          value={draft.improve}
          onChange={set('improve')}
        />
        <Note
          title="What did I miss, or what upset me a little?"
          placeholder="e.g. Skipped my workout and felt bad about it"
          value={draft.upset}
          onChange={set('upset')}
        />
        <Text style={styles.noteHint}>Optional. Only you can see this.</Text>
      </Card>

      {state.habits.length ? (
        <Card>
          <Chips
            title="Tomorrow, focus on…"
            sub="Pick the one habit that matters most tomorrow. It will be highlighted on Today."
            options={state.habits.map((h) => ({ key: h.id, label: `${h.emoji} ${h.name}` }))}
            value={draft.focusHabit}
            onChange={set('focusHabit')}
          />
        </Card>
      ) : null}
      </>
      ) : null}

      <Button
        label={justSaved ? 'Saved ✓' : done ? 'Update review' : `Save review · +${REVIEW_XP} XP`}
        color={justSaved ? colors.accent2 : colors.accent}
        disabled={!canSave}
        onPress={onSave}
      />
      <Text style={styles.saveHint}>
        {canSave ? (done ? `+${REVIEW_XP} XP earned today` : 'Saving builds your Spirit') : 'Rate your mood to save'}
      </Text>

      {wins.length ? (
        <>
          <Text style={styles.section}>This week&apos;s wins</Text>
          <Card>
            {wins.map((w) => (
              <Text key={w} style={styles.winLine}>
                {w}
              </Text>
            ))}
          </Card>
        </>
      ) : null}

      {past.length ? <Text style={styles.section}>Past reviews</Text> : null}
      {past.map(([k, e]) => {
        const date = new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
        const bits = [
          e.energy ? `${ENERGY[e.energy - 1]} ${ENERGY_LABELS[e.energy - 1]}` : null,
          e.sleep ? `😴 ${labelFor(SLEEP, e.sleep)}` : null,
          e.wins?.length ? `🏆 ${e.wins.length} win${e.wins.length === 1 ? '' : 's'}` : null,
        ].filter(Boolean);
        return (
          <Card key={k}>
            <View style={styles.rowBetween}>
              <Text style={styles.date}>{date}</Text>
              <Text style={{ fontSize: 22 }} accessibilityLabel={e.mood ? `Mood: ${MOOD_LABELS[e.mood - 1]}` : undefined}>
                {e.mood ? MOODS[e.mood - 1] : ''}
              </Text>
            </View>
            {bits.length ? <Text style={styles.pastBits}>{bits.join('   ')}</Text> : null}
            {e.text?.trim() ? <Text style={styles.pastText}>{e.text.trim()}</Text> : null}
            {e.improve?.trim() ? (
              <Text style={styles.pastText}>
                <Text style={styles.pastNoteLabel}>Improve: </Text>
                {e.improve.trim()}
              </Text>
            ) : null}
            {e.upset?.trim() ? (
              <Text style={styles.pastText}>
                <Text style={styles.pastNoteLabel}>Missed / upset: </Text>
                {e.upset.trim()}
              </Text>
            ) : null}
          </Card>
        );
      })}
      <SupportSheet visible={support} onClose={() => setSupport(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  summaryLine: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 8 },
  moreBtn: { minHeight: MIN_TAP, justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', paddingHorizontal: 12 },
  moreText: { color: colors.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  winLine: { color: colors.text, fontSize: 14, lineHeight: 22 },
  supportLink: { minHeight: MIN_TAP, justifyContent: 'center', marginTop: -4, marginBottom: 6 },
  supportText: { color: '#5CA8FF', fontSize: 14, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  timeLeft: { color: colors.fire, fontSize: 14, fontWeight: '700' },
  facts: { flexDirection: 'row', marginTop: 14, gap: 8 },
  fact: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  factValue: { fontSize: 20, fontWeight: '800' },
  factLabel: { color: colors.muted, fontSize: 12, marginTop: 2, textAlign: 'center' },
  block: { marginBottom: 14 },
  label: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 10 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 8, marginBottom: 2, lineHeight: 18 },
  ratingRow: { flexDirection: 'row', justifyContent: 'space-between' },
  rating: {
    minWidth: 54,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.cardAlt,
    opacity: 0.6,
  },
  ratingOn: { backgroundColor: colors.accent, opacity: 1 },
  ratingEmoji: { fontSize: 28 },
  ratingHint: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
  },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  saveHint: { color: colors.muted, textAlign: 'center', marginTop: 10, fontSize: 13 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 24, marginBottom: 10, ...pixel },
  date: { color: colors.text, fontWeight: '700' },
  pastBits: { color: colors.muted, marginTop: 8, lineHeight: 21 },
  pastText: { color: colors.muted, marginTop: 8, lineHeight: 21, fontStyle: 'italic' },
  pastNoteLabel: { color: colors.text, fontWeight: '700', fontStyle: 'normal' },
  note: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 14,
    padding: 14,
    paddingTop: 14,
    fontSize: 16,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  noteHint: { color: colors.muted, fontSize: 12, marginTop: -4 },
});
