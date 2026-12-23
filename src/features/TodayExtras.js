import React, { useContext } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, LinkList } from './components';
import { weekToReview } from './insights';
import { TabContext } from './nav';
import { REVIEW_XP, isReviewed } from './review';
import { focusMinutes, haircutStatus, shortClean, socialThisWeek } from './life';
import { daySummary, eur } from './money';
import { fmt } from './planUi';
import { celebrate } from './Party';
import { COMEBACK_XP, SOCIAL_XP, progression } from './progression';
import { shortDate } from './plan';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { showToast } from './toast';
import { sessionsPerWeek } from './training';

/** How long you've been clean of your main vice. */
export function AlterNote({ now }) {
  const { state } = useStore();
  const quit = state.quits[0];
  if (!quit) return null;
  return (
    <View style={styles.alterNote}>
      {quit ? (
        <Text style={styles.quitText} accessibilityLabel={`${quit.name}: clean for ${shortClean(now.getTime() - quit.startedAt)}`}>
          🛡️ {quit.name}: <Text style={{ color: colors.fire, fontWeight: '700' }}>{shortClean(now.getTime() - quit.startedAt)}</Text> clean
        </Text>
      ) : null}
    </View>
  );
}

/** Back after days with nothing in them: was it a break? Then they weren't misses. */
export function AwayCard({ gap, today }) {
  const { state, answerAway } = useStore();
  const answer = (yes) => {
    if (yes) {
      const after = progression({ ...state, vacations: [...(state.vacations || []), gap] }, today);
      const before = progression(state, today);
      const back = after.xp - before.xp;
      // A level won back can bring its evolution, which is a party of its own.
      if (after.level > before.level) showToast(`👋 Welcome back · level ${after.level} again`);
      else celebrate({ key: `away-${gap.to}`, emoji: '👋', title: 'Welcome back', sub: back > 0 ? `+${fmt(back)} XP back` : 'Nothing lost. Pick up where you left off.' });
    }
    answerAway(gap, yes);
  };
  return (
    <View style={styles.missCard} accessibilityRole="summary">
      <Text style={styles.missTitle}>👋 Were you on a break?</Text>
      <Text style={styles.missText}>
        Nothing logged from {shortDate(gap.from)} to {shortDate(gap.to)}. Ill, away or resting: those {gap.days} days don&apos;t have to count as missed.
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button label="It was a break" onPress={() => answer(true)} style={{ flex: 1 }} />
        <Button label="Count them" outline color={colors.muted} onPress={() => answer(false)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** The day after a miss: don't let it become two. Also shows a comeback or redemption in progress. */
export function NeverMissTwice({ prog }) {
  if (prog.todayVacation) return null;
  const lines = [];
  if (prog.missedYesterday && !prog.todayPerfect) {
    lines.push('Yesterday slipped. Never miss twice: today is the day that counts. Start with the easiest core habit, now.');
  }
  if (prog.comebackWaiting) lines.push(`💪 Comeback bonus: your first perfect day after the relapse gives +${COMEBACK_XP} XP.`);
  if (prog.redemption) {
    lines.push(
      `🔁 Redemption: ${prog.redemption.run}/${prog.redemption.need} perfect days in a row win back ${prog.redemption.back} XP from the relapse.`
    );
  }
  if (!lines.length) return null;
  return (
    <View style={styles.missCard} accessibilityRole="summary">
      <Text style={styles.missTitle}>{prog.missedYesterday && !prog.todayPerfect ? '↩️ Never miss twice' : '↩️ Getting back up'}</Text>
      {lines.map((l) => (
        <Text key={l} style={styles.missText}>
          {l}
        </Text>
      ))}
    </View>
  );
}

/** From Sunday evening: the week in one card, next to the one before, until you tap "Got it". */
export function WeekSummaryCard({ today, now }) {
  const { state, setPref } = useStore();
  const look = weekToReview(state, today, now);
  if (!look) return null;
  const { monday, week: w, up } = look;
  const rows = [
    ['flame', 'Perfect days', `${w.perfect}/${w.days}`, up.perfect],
    ['barbell', 'Workouts', `${w.workouts}/${sessionsPerWeek(state.training)}`, up.workouts],
    // What you didn't log this week isn't news.
    w.avgKcal && state.nutrition?.goal ? ['nutrition', 'Protein hit', `${w.protein}/${w.days} days`, up.protein] : null,
    w.avgKcal ? ['restaurant', 'Calories', `${fmt(w.avgKcal)} avg${state.nutrition?.goal ? ` · target ${fmt(w.avgTarget)}` : ''}`] : null,
    w.weightChange != null ? ['scale', 'Weight', `${w.weightChange > 0 ? '+' : ''}${w.weightChange.toFixed(2)} kg vs last week`] : null,
    ['moon', 'Reviews', `${w.reviews}/${w.days}`, up.reviews],
    w.spent ? ['wallet', 'Money', `${eur(w.spent)}${w.control != null ? ` · ${w.control}/${w.days} days in control` : ' spent'}`] : null,
  ].filter(Boolean);
  return (
    <Card style={{ borderColor: colors.accentText, backgroundColor: colors.accentSoft }}>
      <View style={styles.titleRow}>
        <Ionicons name="stats-chart" size={16} color={colors.accentText} />
        <Text style={styles.kicker}>YOUR WEEK</Text>
      </View>
      {w.perfect === 7 ? <Text style={styles.weekBig}>Seven out of seven. A perfect week.</Text> : null}
      {rows.map(([icon, label, value, by]) => (
        <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${value}${by ? `, ${Math.abs(by)} ${by > 0 ? 'more' : 'fewer'} than last week` : ''}`}>
          <View style={styles.rowStart}>
            <Ionicons name={icon} size={15} color={colors.muted} />
            <Text style={styles.rowLabel}>{label}</Text>
          </View>
          <Text style={styles.rowValue}>
            {by ? <Text style={{ color: by > 0 ? colors.accent2 : colors.muted }}>{`${by > 0 ? '↑' : '↓'}${Math.abs(by)}  `}</Text> : null}
            {value}
          </Text>
        </View>
      ))}
      <Button label={now.getDay() === 0 ? 'Got it · new week tomorrow' : 'Got it · on to this week'} outline color={colors.accentText} onPress={() => setPref('weekSeen', monday)} style={{ marginTop: 12 }} />
    </Card>
  );
}

/** Vacation mode is on: say so, with a way out. */
export function VacationBanner({ prog }) {
  const { endVacation } = useStore();
  if (!prog.todayVacation) return null;
  return (
    <View style={styles.vacation} accessibilityRole="summary">
      <View style={{ flex: 1 }}>
        <Text style={styles.vacationTitle}>🏖️ Vacation mode</Text>
        <Text style={styles.vacationText}>Nothing can be lost: no strikes, no penalties. No multipliers either. Habits still give their XP.</Text>
      </View>
      <Pressable onPress={() => endVacation()} accessibilityRole="button" accessibilityLabel="End vacation mode" style={styles.endBtn}>
        <Text style={styles.link}>End</Text>
      </Pressable>
    </View>
  );
}

/** One social challenge a week, from easy to hard. Going for it is the win, whatever happens. */
export function SocialCard({ today }) {
  const { state, logSocial, undoSocial } = useStore();
  const s = socialThisWeek(state, today);
  const log = (ok) => {
    logSocial(today, s.challenge.key, ok);
    celebrate({ key: `social-${today}`, emoji: '🗣️', title: ok ? 'Challenge done' : 'You went for it', sub: ok ? `+${SOCIAL_XP} XP` : `That's the whole point. +${SOCIAL_XP} XP` });
  };
  if (s.done) {
    return (
      <View style={styles.socialDone}>
        <Text style={styles.socialDoneText}>
          🗣️ {s.done.ok ? 'Social challenge done' : 'You went for it, and that is the whole point'} (+{SOCIAL_XP} XP). Next one on Monday.
        </Text>
        <Pressable onPress={() => undoSocial(s.done.day)} accessibilityRole="button" accessibilityLabel="Undo the social challenge" style={styles.endBtn}>
          <Text style={styles.link}>Undo</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Card>
      <Text style={styles.kicker}>
        THIS WEEK&apos;S CHALLENGE · {s.of ? `${s.step}/${s.of}` : `No. ${s.step}`}
      </Text>
      <Text style={styles.socialText}>🗣️ {s.challenge.text}</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button label="✓ Did it" onPress={() => log(true)} style={{ flex: 1 }} />
        <Button label="Tried, went badly" outline color={colors.accentText} onPress={() => log(false)} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

/** Every 4 weeks: time for a haircut. */
export function HaircutNote({ today }) {
  const { state, setHaircut } = useStore();
  const h = haircutStatus(state, today);
  if (!h?.due) return null;
  return (
    <View style={styles.socialDone}>
      <Text style={styles.socialDoneText}>💇 {h.since} days since your last haircut. Book one?</Text>
      <Pressable onPress={() => setHaircut(today)} accessibilityRole="button" accessibilityLabel="I got a haircut today" style={styles.endBtn}>
        <Text style={styles.link}>Done today</Text>
      </Pressable>
    </View>
  );
}

/**
 * The day's tools in one list: the review (a sheet since it left the tab bar), the focus timer (or the
 * one running), the minimum day when it can be taken, and someone to talk to.
 */
export function DayLinks({ today, now, onFocus, onMinimum, onSupport }) {
  const { state } = useStore();
  const openTab = useContext(TabContext);
  const reviewed = isReviewed(state.journal[today]);
  const { money } = state;
  const safe = daySummary(state, today);
  const t = state.timer;
  const blocks = state.focus?.[dayKey(now)] || 0;
  const left = t ? Math.max(0, Math.ceil((t.endsAt - now.getTime()) / 60000)) : 0;
  return (
    <LinkList
      style={{ marginTop: 4 }}
      items={[
        {
          key: 'review',
          icon: reviewed ? 'checkmark-circle' : 'moon',
          color: reviewed ? colors.accent2 : colors.accentText,
          label: reviewed ? 'Day reviewed' : 'Review your day',
          labelColor: reviewed ? colors.accent2 : undefined,
          value: reviewed ? null : `+${REVIEW_XP} XP`,
          onPress: () => openTab?.('review'),
        },
        {
          key: 'focus',
          icon: 'timer',
          color: colors.fire,
          label: t ? `${t.mode === 'focus' ? 'Focus' : 'Break'}: about ${left} min left` : 'Focus timer',
          labelColor: t ? colors.fire : undefined,
          value: t ? null : `${focusMinutes(state)} min${blocks ? ` · ${blocks} today` : ''}`,
          onPress: onFocus,
        },
        // Only when you use Money: the quickest way to log, with what today still has.
        money.log.length || money.budget
          ? {
              key: 'spend',
              icon: 'wallet',
              color: colors.accent2,
              label: 'Log a spend',
              value: safe.left == null ? null : safe.left >= 0 ? `${eur(safe.left)} left today` : `${eur(-safe.left)} over today`,
              onPress: () => openTab?.('spend'),
            }
          : null,
        onMinimum
          ? { key: 'minimum', icon: 'rainy', color: colors.blue, label: 'Rough day?', sub: 'Nothing can be lost', onPress: onMinimum }
          : null,
        onSupport ? { key: 'support', icon: 'heart', color: colors.danger, label: 'Need to talk to someone?', onPress: onSupport } : null,
      ]}
    />
  );
}

const styles = accentStyles(() => ({
  alterNote: { marginTop: -10, marginBottom: 14, gap: 4 },
  quitText: { color: colors.muted, fontSize: 13 },
  missCard: { backgroundColor: '#1F1A2E', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.accentText },
  missTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  missText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, gap: 10 },
  weekBig: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  rowStart: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowValue: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  vacation: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#10282A', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#1F6B66' },
  vacationTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  vacationText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 3 },
  endBtn: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  kicker: { color: colors.accentText, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  socialText: { color: colors.text, fontSize: 16, fontWeight: '600', lineHeight: 22, marginTop: 6 },
  socialDone: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, paddingLeft: 14, paddingRight: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  socialDoneText: { color: colors.text, fontSize: 13, lineHeight: 19, flex: 1, paddingVertical: 10 },
}));
