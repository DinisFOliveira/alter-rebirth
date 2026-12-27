import React, { useContext, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, ProgressBar } from '../components';
import { SheetScroll } from '../sheets';
import { accentStyles, colors, MIN_TAP, pixel, textOn } from '../theme';
import { weekOf } from '../habitWeek';
import { PLAN_TOMORROW_HABIT, nameKey } from '../habitPresets';
import { dayKey, isWeekly, useStore } from '../store';
import { shiftDay } from '../dates';
import { dayKind, eur, spendsBetween } from '../money';
import { TabContext } from '../nav';
import { habitsOn, isPaused } from '../pauses';
import { programStatus } from '../program';
import { celebrate } from '../Party';
import { progression } from '../progression';
import { showToast } from '../toast';
import { eats, isNewcomer, trains } from '../newcomer';
import { useNow } from '../now';
import { sleepBucket, sleepMinutes } from '../sleep';
import { fmtDuration } from '../clock';
import { foundWins } from '../insights';
import { foodTargets, kcalGoal } from '../nutrition';
import { fmt } from '../planUi';
import { countSets, prsOn, sessionName } from '../training';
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
  reviewRun,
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

// What you wrote and didn't save, { day, draft }: the sheet closes with a swipe, and it's there when you come back.
let unsaved = null;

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

/** The day's review. `header` is the sheet's title, pinned on top of the list; `onSaved` closes it. */
export default function ReviewScreen({ day, header, onSaved }) {
  const { state, saveJournal, setNoSpend } = useStore();
  const openTab = useContext(TabContext);
  const now = useNow();
  const today = dayKey(now);
  // The day being reviewed: today, or yesterday when it was left unreviewed. Set when the review opens, so one
  // started before midnight and saved after it still goes on the evening it is about.
  const [d] = useState(day || today);
  const isPast = d !== today;
  const saved = state.journal[d];
  // A new review starts with the wins the app already knows about.
  const found = foundWins(state, d);
  const [draft, setDraft] = useState(() => (unsaved?.day === d ? unsaved.draft : { ...EMPTY, ...(saved?.reviewed ? saved : { mood: saved?.mood ?? 0, wins: found }) }));
  const [justSaved, setJustSaved] = useState(false);
  const [support, setSupport] = useState(false);
  // The 30-second review is mood + energy (+ sleep, already filled in). The rest is optional.
  const hasExtras = [saved, draft].some((e) => !!(e?.time?.length || e?.wins?.some?.((w) => !found.includes(w)) || e?.improve || e?.upset || e?.focusHabit));
  const [more, setMore] = useState(hasExtras);
  // The sleep you logged this morning answers the sleep question, also when you correct it later.
  const loggedSleep = sleepBucket(sleepMinutes(state.sleep?.[d]));
  const sleepValue = loggedSleep ?? draft.sleep;

  useEffect(() => {
    if (!justSaved) return undefined;
    const t = setTimeout(() => setJustSaved(false), 2000);
    return () => clearTimeout(t);
  }, [justSaved]);

  const set = (key) => (v) => {
    const next = { ...draft, [key]: v };
    unsaved = { day: d, draft: next };
    setDraft(next);
  };
  const done = isReviewed(saved);

  // What today looked like, worked out from the rest of the app.
  const doneIds = state.completions[d] || [];
  const habitsDone = state.habits.filter((h) => doneIds.includes(h.id));
  // A weekly habit has all week: it only counts on the day you did it, or when the week needed that day.
  const habitsAsked = state.habits.filter((h) => doneIds.includes(h.id) || (!isPaused(state, h.id, d) && (!isWeekly(h) || weekOf(state, h, d).due)));
  const xpToday = progression(state, today).earned[d] ?? 0;
  const run = programStatus(state, d);
  // Food, training and sleep, already summed up from the rest of the app.
  const food = state.body.food[d];
  // No goal yet: only what was eaten, not somebody else's target.
  const target = state.nutrition?.goal ? foodTargets(state, d) : null;
  const of = (want) => (target ? ` / ${want}` : '');
  const session = state.training.sessions[d];
  const sessionSets = countSets(session);
  const prs = session ? prsOn(state.training, d) : [];
  const slept = sleepMinutes(state.sleep?.[d]);
  // Money, if you use it: what the day took, or one tap to say it took nothing.
  const usesMoney = !!state.money.budget || state.money.log.length > 0;
  const kind = dayKind(state, d);
  const spent = spendsBetween(state, d, d).reduce((n, e) => n + e.amount, 0);
  // In the first week it doesn't ask after what you never said you do.
  const fresh = isNewcomer(state, today);
  const summary = [
    !food && fresh && !eats(state) ? null : food ? `🍽️ ${fmt(food.kcal || 0)}${of(fmt(target ? kcalGoal(state, d) : 0))} kcal · ${food.protein ?? 0}${of(target?.protein)} g protein` : isPast ? '🍽️ Food not logged' : '🍽️ Food not logged yet',
    !sessionSets && fresh && !trains(state) ? null : sessionSets ? `🏋️ ${sessionName(session)} · ${sessionSets} ${sessionSets === 1 ? 'set' : 'sets'}${prs.length ? ` · 🏆 ${prs.join(', ')}` : ''}` : isPast ? '🏋️ No workout' : '🏋️ No workout today',
    spent ? `💶 ${eur(spent)} spent${kind === 'under' ? ' · in control ✓' : ''}` : kind === 'zero' ? '💶 No-spend day ★' : null,
    slept != null ? `😴 ${fmtDuration(slept)} of sleep ${isPast ? 'the night before' : 'last night'}` : null,
  ].filter(Boolean);
  const time = dayProgress(now);

  const canSave = draft.mood > 0;
  const onSave = () => {
    if (!canSave) return;
    const entry = { ...saved, ...draft, sleep: sleepValue ?? null, reviewed: true, unseenWins: !more };
    unsaved = null;
    saveJournal(d, entry);
    if (done) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setJustSaved(true);
      return;
    }
    // The first time, that's the day done: close, and show what it earned (a week of reviews gets a party).
    const journal = { ...state.journal, [d]: entry };
    const gain = `+${progression({ ...state, journal }, today).earned[d] - xpToday} XP`;
    const run = reviewRun(journal, d);
    onSaved?.();
    if (run % 7 === 0 && draft.mood > LOW_MOOD) {
      celebrate({ key: `review-${d}`, emoji: '🌙', title: `${run} reviews in a row`, sub: gain });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showToast(`🌙 ${run > 1 ? `${run} days reviewed in a row` : 'Day reviewed'} · ${gain}`);
  };

  const past = Object.entries(state.journal)
    .filter(([k, e]) => k !== d && (isReviewed(e) || e.mood))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, 7);

  const plans = state.habits.some((h) => nameKey(h.name) === nameKey(PLAN_TOMORROW_HABIT));
  const focusCard = state.habits.length ? (
    <Card>
      <Chips
        title={isPast ? 'Today, focus on…' : 'Tomorrow, focus on…'}
        options={habitsOn(state, isPast ? today : shiftDay(today, 1)).map((h) => ({ key: h.id, label: `${h.emoji} ${h.name}` }))}
        value={draft.focusHabit}
        onChange={set('focusHabit')}
      />
    </Card>
  ) : null;

  return (
    <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={{ padding: 20, paddingBottom: 40 }} keyboardDismissMode="interactive">
      <Card>
        {isPast ? (
          <Text style={styles.cardTitle}>Yesterday</Text>
        ) : (
          <>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Your day so far</Text>
              <Text style={styles.timeLeft}>
                {time.hoursLeft}h {time.minsLeft}m left
              </Text>
            </View>
            <View style={{ marginTop: 10 }} accessible accessibilityLabel={`${Math.round(time.pct * 100)} percent of the day has passed`}>
              <ProgressBar value={time.pct} color={colors.fire} height={8} />
            </View>
          </>
        )}
        <View style={styles.facts}>
          <Fact value={`${habitsDone.length}/${habitsAsked.length}`} label="habits done" color={colors.accent2} />
          <Fact value={`+${xpToday}`} label={isPast ? 'XP that day' : 'XP today'} color="#FFC845" />
          <Fact
            value={run.todayDone ? '✅' : `${run.todayCoreDone}/${run.coreCount}`}
            label="core habits"
            color={colors.accentText}
          />
        </View>
        {summary.map((l) => (
          <Text key={l} style={styles.summaryLine}>
            {l}
          </Text>
        ))}
      </Card>

      {usesMoney && kind === 'empty' ? (
        <Card>
          <Text style={styles.label}>{isPast ? 'Did you spend anything?' : 'Spent anything today?'}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Button label="Nothing ✓" outline color={colors.accent2} onPress={() => setNoSpend(d, true)} style={{ flex: 1 }} />
            <Button label="＋ Log it" outline color={colors.accentText} onPress={() => openTab?.('spend', { day: d })} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}

      <Card>
        <Rating title="How was your mood?" emojis={MOODS} labels={MOOD_LABELS} value={draft.mood} onChange={set('mood')} />
        {draft.mood > 0 && draft.mood <= LOW_MOOD ? (
          <Pressable onPress={() => setSupport(true)} accessibilityRole="button" style={styles.supportLink}>
            <Text style={styles.supportText}>💙 Heavy day? Talking to someone helps</Text>
          </Pressable>
        ) : null}
        <Rating title="Your energy" emojis={ENERGY} labels={ENERGY_LABELS} value={draft.energy} onChange={set('energy')} />
        {/* A night already logged is in the summary above: no need to ask again. */}
        {slept == null ? (
          <Chips title={isPast ? 'Sleep the night before' : 'Sleep last night'} options={SLEEP} value={sleepValue} onChange={set('sleep')} color="#5CA8FF" />
        ) : null}
      </Card>

      {!more ? (
        <Pressable onPress={() => setMore(true)} accessibilityRole="button" aria-expanded={false} style={styles.moreBtn}>
          <Text style={styles.moreText}>＋ Add more: time, wins, notes</Text>
          {draft.wins.length ? <Text style={styles.moreSub}>{`${draft.wins.length} ${draft.wins.length === 1 ? 'win' : 'wins'} already ticked for you`}</Text> : null}
        </Pressable>
      ) : null}

      {more ? (
      <>
      <Card>
        <Chips
          title="Where did your time go?"
          options={TIME}
          value={draft.time}
          onChange={set('time')}
          multiple
          color="#B57CFF"
        />
      </Card>

      <Card>
        <Chips title={isPast ? "Yesterday's wins" : "Today's wins"} options={WINS} value={draft.wins} onChange={set('wins')} multiple color={colors.accent2} />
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
      </Card>

      {plans ? null : focusCard}
      </>
      ) : null}
      {/* With the habit "Plan tomorrow" this is how it ticks itself, so it isn't put away under "Add more". */}
      {plans ? focusCard : null}

      <Button
        label={justSaved ? 'Saved ✓' : done ? 'Update review' : `Save review · +${REVIEW_XP} XP`}
        color={justSaved ? colors.accent2 : colors.accent}
        disabled={!canSave}
        onPress={onSave}
      />
      <Text style={styles.saveHint}>
        {canSave ? (done ? `+${REVIEW_XP} XP earned` : 'Saving builds your Spirit') : 'Rate your mood to save'}
      </Text>

      {past.length ? <Text style={styles.section}>Past reviews</Text> : null}
      {past.map(([k, e]) => {
        const date = new Date(`${k}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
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
    </SheetScroll>
  );
}

const styles = accentStyles(() => ({
  summaryLine: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 8 },
  moreBtn: { minHeight: MIN_TAP, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', paddingHorizontal: 12 },
  moreText: { color: colors.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  moreSub: { color: colors.accent2, fontSize: 13, marginTop: 2, textAlign: 'center' },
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
}));
