import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from './components';
import { daysBetween } from './dates';
import { weeklyLabel } from './nutrition';
import { phaseOffer } from './newPhase';
import PhaseSheet from './PhaseSheet';
import PlanSheet from './PlanSheet';
import { PHASE_INFO, isCustomPlan, nextInbody, nextPhaseChange, phasePreview, shortDate } from './plan';
import { comingUp, phaseBar, planCheck } from './planCheck';
import { fmt, fmtKg } from './planUi';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, pixel } from './theme';

export const TONE = { good: colors.accent2, close: '#FFC845', off: colors.danger, unknown: colors.muted };
const SOON = 7; // days before a new phase that it is worth reading what changes

/**
 * Where your goal is going, whether it is your own or the plan's phase: am I on track, how far is it, and what do I change.
 * The calories themselves are on the plate.
 */
export default function PlanCard({ onWeigh, onChange }) {
  const { state, setNutritionGoal, setPref } = useStore();
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const today = dayKey(useNow());
  const check = planCheck(state, today);
  if (!check) return null;
  const { own, targets: t } = check;
  const custom = isCustomPlan(state.plan);
  const kicker = own ? weeklyLabel(own.weekly).toUpperCase() : planKicker(t, custom, today);
  const notes = own ? [] : planNotes(state, t, today);
  const offer = phaseOffer(state, today);

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.kicker} numberOfLines={1}>
          {kicker}
        </Text>
        <Pressable
          onPress={own ? onChange : () => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={own ? 'Change your goal' : custom ? 'Open your plan' : 'Open your year plan'}
          style={styles.link}
          hitSlop={6}
        >
          <Text style={styles.linkText}>{own ? 'Change' : 'Plan'}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.accentText} />
        </Pressable>
      </View>

      <View style={styles.verdict} accessible>
        <View style={[styles.dot, { backgroundColor: TONE[check.tone] }]} />
        <Text style={styles.title}>{check.title}</Text>
      </View>
      {check.fact ? <Text style={styles.fact}>{check.fact}</Text> : null}

      {own ? <Way own={own} when={check.when} /> : <Phases bar={phaseBar(state, today)} next={comingUp(state, today)} />}

      <Text style={styles.advice}>{check.advice}</Text>
      {check.fix ? (
        <Button
          label={`${check.fix > 0 ? 'Add' : 'Take off'} ${Math.abs(check.fix)} kcal a day`}
          outline={check.tone === 'close'}
          color={check.tone === 'close' ? colors.accentText : colors.accent}
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            const goal = state.nutrition.goal;
            setNutritionGoal({ ...goal, adjusts: [...(goal.adjusts || []), { day: today, kcal: check.fix }] });
          }}
          style={{ marginTop: 12 }}
        />
      ) : null}
      {check.weigh ? <Button label="Weigh in" outline color={colors.accentText} onPress={onWeigh} style={{ marginTop: 12 }} /> : null}

      {offer ? <Offer change={offer} onPress={() => setChanging(true)} /> : null}
      {notes.map(({ text, color = colors.text }) => (
        <Pressable key={text} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityHint="Opens the plan">
          <Text style={[styles.note, { color }]}>{text}</Text>
        </Pressable>
      ))}
      {own ? null : (
        <Pressable onPress={onChange} accessibilityRole="button" style={styles.change}>
          <Text style={styles.changeText}>Use a goal of my own instead</Text>
        </Pressable>
      )}

      <PlanSheet visible={open} onClose={() => setOpen(false)} />
      <PhaseSheet
        visible={changing}
        onClose={() => {
          setChanging(false);
          if (offer?.way === 'began') setPref('phaseSeen', offer.id);
        }}
      />
    </Card>
  );
}

/** From the weight you started at to the one you want, with you on the way. Holding has no way to go: only where you are. */
function Way({ own, when }) {
  if (own.done == null) return <Text style={styles.fact}>{fmtKg(own.now)} kg this week</Text>;
  const left = Math.abs(own.to - own.now);
  return (
    <View
      style={styles.way}
      accessible
      accessibilityLabel={`From ${fmtKg(own.from)} to ${fmtKg(own.to)} kilograms. Your week's average is ${fmtKg(own.now)}.${when ? ` You get there ${when}.` : ''}`}
    >
      <View style={styles.track}>
        <View style={[styles.gone, { width: `${own.done * 100}%` }]} />
        <View style={[styles.me, { left: `${own.done * 100}%` }]} />
      </View>
      <View style={styles.ends}>
        <Text style={styles.end}>{fmtKg(own.from)}</Text>
        <Text style={styles.now}>{fmtKg(own.now)} kg average</Text>
        <Text style={styles.end}>{fmtKg(own.to)}</Text>
      </View>
      {own.reached ? null : (
        <Text style={styles.fact}>
          {fmtKg(left)} kg to go{when ? `, ${when}` : ''}
        </Text>
      )}
    </View>
  );
}

/** The phases, each as long as it lasts, filled up to today, and what comes after this one. */
function Phases({ bar, next }) {
  const total = bar.reduce((n, p) => n + p.days, 0);
  return (
    <View style={styles.way} accessible accessibilityLabel={`${bar.map((p) => `${p.name} until ${shortDate(p.until)}`).join(', ')}.${next ? ` Next: ${next}` : ''}`}>
      <View style={styles.phases}>
        {bar.map((p, i) => (
          // A short phase stays wide enough to see.
          <View key={`${p.key}${i}`} style={{ flex: Math.max(p.days, total / (bar.length > 3 ? 12 : 5)) }}>
            <View style={[styles.phase, { backgroundColor: `${p.color}40` }]}>
              <View style={{ width: `${p.part * 100}%`, height: '100%', backgroundColor: p.color }} />
            </View>
            {bar.length > 3 ? null : (
              <Text style={[styles.phaseName, { color: p.part > 0 && p.part < 1 ? p.color : colors.muted }]} numberOfLines={1}>
                {p.name}
              </Text>
            )}
          </View>
        ))}
      </View>
      {next ? <Text style={styles.fact}>Next: {next}</Text> : null}
    </View>
  );
}

function planKicker(t, custom, today) {
  const name = custom ? 'YOUR PLAN' : 'YEAR PLAN';
  if (t.phase.pending) return `${name} · STARTS ${shortDate(t.phase.cycle.start).toUpperCase()}`;
  if (t.phase.after) return `${name} · COMPLETE`;
  return `${name} · ${t.info.name.toUpperCase()} · DAY ${Math.max(1, daysBetween(t.phase.since, today) + 1)}`;
}

const CHANGE_ICON = { cut: '✂️', maintain: '🌞', build: '🏗️' };
const CHANGE_TEXT = { cut: ' Keep lifting heavy.', maintain: '', build: ' Eat for muscle.' };

const BEGAN = { cut: 'The cut started', maintain: 'Maintenance started', build: 'The build started' };

/** The way into the screen of a new phase: when it is time to start it, or once after it began by itself. */
function Offer({ change, onPress }) {
  const { color } = PHASE_INFO[change.key];
  const title = change.way === 'start' ? 'Time to start the cut' : change.after ? 'Your plan is complete' : BEGAN[change.key];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. See what changes`} style={({ pressed }) => [styles.offer, { backgroundColor: `${color}1F` }, pressed && { opacity: 0.7 }]}>
      <Text style={styles.offerIcon}>{change.after ? '🏁' : CHANGE_ICON[change.key]}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.offerTitle, { color }]}>{title}</Text>
        <Text style={styles.offerSub}>See what changes</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={color} />
    </Pressable>
  );
}

/** What the next phase does to the calories. From one cut to a softer one they go up. */
function nextCalories(state, change, now, today) {
  const { kcal } = phasePreview(state, change.index ?? change.key, today);
  if (Math.abs(kcal - now) < 50) return 'Calories stay about the same.';
  return `Calories go ${kcal > now ? 'up' : 'down'} to about ${fmt(kcal)}.`;
}

/** What the plan asks of you these days: [{ text, color? }]. Most days nothing. */
function planNotes(state, t, today) {
  const notes = [];
  const change = nextPhaseChange(state, today);
  const days = change ? daysBetween(today, change.day) : 0;
  if (change && !change.due && days > 0 && days <= SOON) {
    const when = `in ${days} ${days === 1 ? 'day' : 'days'}`;
    notes.push({
      color: PHASE_INFO[change.key].color,
      text: change.end ? `🏁 Your plan ends ${when}. After it, calories stay at maintenance.` : `${CHANGE_ICON[change.key]} ${PHASE_INFO[change.key].name} ${change.sure ? 'starts' : 'is planned'} ${when}. ${nextCalories(state, change, t.kcal, today)}${CHANGE_TEXT[change.key]}`,
    });
  }
  const moved = t.changes.find((c) => c.day === today);
  if (moved && !t.lightest) notes.push({ text: `📅 New calories from today: ${moved.step > 0 ? '+' : ''}${moved.step} a day, because of the scale.` });
  const inbody = nextInbody(state, today);
  // Only for who already uses one: the plan has a place for the first.
  if (inbody.last && inbody.due <= today) notes.push({ text: '📏 InBody due' });
  return notes;
}

const styles = accentStyles(() => ({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: -8 },
  kicker: { flex: 1, color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  link: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, paddingLeft: 12, gap: 2 },
  linkText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  title: { flex: 1, color: colors.text, fontSize: 22, fontWeight: '800' },
  fact: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 6, ...num },
  way: { marginTop: 16 },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.cardAlt },
  gone: { height: 10, borderRadius: 5, backgroundColor: colors.accentText },
  // You, on the way.
  me: { position: 'absolute', top: -4, width: 18, height: 18, marginLeft: -9, borderRadius: 9, borderWidth: 4, borderColor: colors.accentText, backgroundColor: colors.card },
  ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 },
  end: { color: colors.muted, fontSize: 13, ...num },
  now: { color: colors.text, fontSize: 14, fontWeight: '700', ...num },
  phases: { flexDirection: 'row', gap: 4 },
  phase: { height: 10, borderRadius: 5, overflow: 'hidden' },
  phaseName: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  advice: { color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: '600', marginTop: 14 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, marginTop: 14 },
  offerIcon: { fontSize: 20 },
  offerTitle: { fontSize: 16, fontWeight: '700' },
  offerSub: { color: colors.muted, fontSize: 13, marginTop: 1 },
  note: { fontSize: 14, lineHeight: 20, marginTop: 12 },
  change: { minHeight: MIN_TAP, justifyContent: 'center', marginTop: 6, marginBottom: -10 },
  changeText: { color: colors.muted, fontSize: 13, textDecorationLine: 'underline' },
}));
