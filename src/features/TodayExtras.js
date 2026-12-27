import React, { useContext, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Card, LinkList } from './components';
import { shiftDay } from './dates';
import { gentleAsk } from './gentle';
import { weekToReview } from './insights';
import { TabContext } from './nav';
import { REVIEW_XP, isReviewed, lateReview } from './review';
import { focusMinutes, shortClean, socialThisWeek } from './life';
import { daySummary, leftText } from './money';
import { fmt } from './planUi';
import QuitPage from './QuitPage';
import { pullOf, roughNow, waveNow } from './quitRules';
import { celebrate } from './Party';
import { COMEBACK_XP, SOCIAL_MISS, SOCIAL_XP, progression, roughYesterday, rulesOn } from './progression';
import { shortDate } from './plan';
import { screenLine } from './screenTime';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { showToast } from './toast';
import { timeOffText } from './TimeOff';
import { weekStart } from './training';
import { TIME_OFF, timeOffNow } from './wellbeing';
import { WeekDoor } from './WeekDoor';

/** Under the date: your clean time, and what you scroll too much when the iPhone said so (screenTime.js). */
export function AlterNote({ now }) {
  const { state } = useStore();
  const scrolling = screenLine(state, dayKey(now));
  return (
    <>
      <QuitNote now={now} />
      {scrolling ? (
        <View style={styles.alterNote}>
          <Text style={styles.quitText}>📱 {scrolling}</Text>
        </View>
      ) : null}
    </>
  );
}

/**
 * How long you've been clean of your main vice; a tap opens its page. In the hours your plan is about it says the plan
 * instead, and opens the hard moment.
 */
function QuitNote({ now }) {
  const { state } = useStore();
  const [open, setOpen] = useState(null); // the quit whose page is open
  const rough = roughNow(state, now);
  const quit = rough ?? state.quits[0];
  if (!quit) return null;
  const clean = shortClean(Math.max(0, now.getTime() - quit.startedAt));
  return (
    <>
      <Pressable
        onPress={() => setOpen({ id: quit.id, breathe: !!rough })}
        accessibilityRole="button"
        accessibilityLabel={rough ? `Your plan. ${pullOf(quit).label}: ${quit.plan.instead}` : `${quit.name}: clean for ${clean}`}
        accessibilityHint={rough ? 'Opens help for a hard moment' : 'Opens its page'}
        style={({ pressed }) => [styles.alterNote, pressed && { opacity: 0.6 }]}
      >
        {rough ? (
          <Text style={styles.quitText} numberOfLines={1}>
            🌊 {pullOf(quit).label}: <Text style={{ color: colors.gold, fontWeight: '700' }}>{quit.plan.instead}</Text>
          </Text>
        ) : (
          <Text style={styles.quitText} numberOfLines={1}>
            🛡️ {quit.name}: <Text style={{ color: colors.fire, fontWeight: '700' }}>{clean}</Text> clean
          </Text>
        )}
      </Pressable>
      <QuitPage open={open} now={now.getTime()} onClose={() => setOpen(null)} />
    </>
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
      else celebrate({ key: `away-${gap.to}`, text: `Welcome back  ·  ${back > 0 ? `+${fmt(back)} XP back` : 'nothing lost'}` });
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

/** The day after a miss: don't let it become two (`quiet`: your coach says so already, or you want no pushing). Also shows a comeback or redemption in progress. */
export function NeverMissTwice({ prog, today, quiet, why }) {
  const { state, setBadDay, setGentle, setPref } = useStore();
  if (prog.todayVacation) return null;
  const rough = roughYesterday(state, today);
  const roughLink = (label) => (
    <Pressable onPress={() => setBadDay(rough.day, true)} accessibilityRole="button" style={styles.roughLink}>
      <Text style={styles.roughText}>{label}, don’t count it (once a week)</Text>
    </Pressable>
  );
  const falls = gentleAsk(state, prog.relapses, today)?.falls ?? 0;
  if (falls) {
    const accept = () => {
      setGentle(true, today);
      showToast('🌱 From today, nothing can be lost');
    };
    return (
      <View style={styles.missCard} accessibilityRole="summary">
        <Text style={styles.missTitle}>🌱 Too hard right now?</Text>
        <Text style={styles.missText}>
          You fell {falls} times in 3 weeks. You can play without losing: no strikes, no lost XP, no lost levels. Perfect days still count the same.
        </Text>
        <Text style={styles.missText}>You can change it back in Settings, under Levels.</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Button label="Nothing to lose" onPress={accept} style={{ flex: 1 }} />
          <Button label="Keep strikes" outline color={colors.muted} onPress={() => setPref('gentleAsked', today)} style={{ flex: 1 }} />
        </View>
        {rough ? roughLink('Yesterday was a rough day') : null}
      </View>
    );
  }
  const lines = [];
  const slipped = prog.missedYesterday && !prog.todayPerfect && !quiet;
  if (prog.restart) {
    lines.push(prog.todayNear ? 'Today is safe. Anything more is extra.' : `The way back starts small: ${prog.restart.need === 1 ? 'one core habit is' : 'two core habits are'} enough today.`);
  } else if (slipped) {
    lines.push('Yesterday slipped. Never miss twice: today is the day that counts. Start with the easiest core habit, now.');
  }
  if (prog.comebackWaiting) lines.push(`Comeback bonus: your next perfect day gives +${COMEBACK_XP} XP.`);
  if (prog.redemption) {
    lines.push(
      `Redemption: ${prog.redemption.run}/${prog.redemption.need} perfect days in a row win back ${prog.redemption.back} XP from the relapse.`
    );
  }
  if (!lines.length && !rough) return null;
  // The day after a relapse is the day your own reason is worth the most.
  if (prog.comebackWaiting && why) lines.push(`You said why: “${why}”.`);
  return (
    <View style={styles.missCard} accessibilityRole="summary">
      <Text style={styles.missTitle}>{slipped && !prog.restart ? '↩️ Never miss twice' : lines.length ? '↩️ Getting back up' : '🌧️ Was yesterday a rough day?'}</Text>
      {lines.map((l) => (
        <Text key={l} style={styles.missText}>
          {l}
        </Text>
      ))}
      {rough ? roughLink(lines.length ? 'It was a rough day' : 'Yes') : null}
    </View>
  );
}

/** From Sunday evening, and all Monday: your week is ready as a story, until you have looked at it. */
export function WeekSummaryCard({ today, now }) {
  const { state, setPref, reviewWeek } = useStore();
  const look = weekToReview(state, today, now);
  const [monday, setMonday] = useState(null); // the week whose door was here last: closing its story marks it seen
  if (look && look.monday !== monday) setMonday(look.monday);
  // What it picked for next week isn't said once and forgotten: your coach asks for it first (see guide.js).
  const onSeen = (story) => {
    setPref('weekSeen', monday);
    const { id } = story?.pages.find((p) => p.key === 'end')?.focus ?? {};
    setPref('weekHabit', id ? { id, from: shiftDay(monday, 7) } : null);
  };
  return <WeekDoor end={look ? shiftDay(look.monday, 6) : null} title="Your week is ready" onSeen={onSeen} onEnd={() => monday && reviewWeek(shiftDay(monday, 6))} />;
}

/** You are off: what for, until when, and a way out. */
export function VacationBanner() {
  const { state, endTimeOff } = useStore();
  const today = dayKey();
  const off = timeOffNow(state, today);
  if (!off || off.from > today) return null;
  const { icon, name } = TIME_OFF.find((t) => t.key === off.why);
  return (
    <View style={styles.vacation} accessibilityRole="summary">
      <View style={{ flex: 1 }}>
        <Text style={styles.vacationTitle}>
          {icon} {name}
          {off.to ? ` until ${off.to === today ? 'tonight' : shortDate(off.to)}` : ''}
        </Text>
        <Text style={styles.vacationText}>{timeOffText(state, off, today)}</Text>
      </View>
      <Pressable onPress={() => endTimeOff(today)} accessibilityRole="button" accessibilityLabel={`End ${name.toLowerCase()} now`} style={styles.endBtn}>
        <Text style={styles.link}>End</Text>
      </Pressable>
    </View>
  );
}

const IGNORED = 21; // days without one done: from then on the card is a line, until you open it

/**
 * One social challenge a week, from easy to hard, from your first Monday on: the first days have enough to set up. Going for
 * it is the win, whatever happens. It can be swapped for another as hard, but never two weeks in a row.
 */
export function SocialCard({ today }) {
  const { state, logSocial, swapSocial, undoSocial } = useStore();
  const [open, setOpen] = useState(false);
  const [asks, setAsks] = useState(null); // 'how' it went, or whether to 'swap' it
  const s = socialThisWeek(state, today);
  const since = shiftDay(today, -IGNORED);
  const ignored = (state.program?.judgeFrom ?? today) < since && !(state.social?.log || []).some((e) => e.day > since);
  if (!s.done && (state.program?.startDay ?? today) >= weekStart(today)) return null;
  if (ignored && !open) {
    return <LinkList items={[{ key: 'social', icon: 'chatbubbles', color: colors.accentText, label: 'This week’s challenge', onPress: () => setOpen(true) }]} />;
  }
  const log = (ok) => {
    setAsks(null);
    logSocial(today, s.challenge.key, ok);
    celebrate({ key: `social-${today}`, text: `+${SOCIAL_XP} XP  ·  ${ok ? 'Challenge done' : 'You went for it'}` });
  };
  if (s.done) {
    return (
      <View style={styles.socialDone}>
        <Text style={styles.socialDoneText}>
          🗣️ {s.done.ok ? 'Challenge done' : 'You went for it, and that is the whole point'} (+{SOCIAL_XP} XP). Next one on Monday.
        </Text>
        <Pressable onPress={() => undoSocial(s.done.day)} accessibilityRole="button" accessibilityLabel="Undo the challenge" style={styles.endBtn}>
          <Text style={styles.link}>Undo</Text>
        </Pressable>
      </View>
    );
  }
  const other = s.other?.key; // read here: inside the tap the compiler reads it on every render, also with none left
  const swap = () => {
    setAsks(null);
    swapSocial(today, other);
  };
  const costs = !rulesOn(state, today).gentle && weekStart(today) >= (state.social?.from ?? '9');
  const note = [s.rested ? 'You swapped last week, so this one stays.' : '', costs ? `Done by Sunday, or −${SOCIAL_MISS} XP.` : ''].filter(Boolean).join(' ');
  const half = { flex: 1 };
  return (
    <Card>
      <Text style={styles.kicker}>
        THIS WEEK&apos;S CHALLENGE · {s.of ? `${s.step}/${s.of}` : `No. ${s.step}`}
      </Text>
      <Text style={styles.socialText}>🗣️ {s.challenge.text}</Text>
      {asks ? (
        <Text style={styles.socialAsk} accessibilityLiveRegion="polite">
          {asks === 'how' ? 'How did it go?' : 'Swap it, and next week’s can’t be swapped.'}
        </Text>
      ) : note ? (
        <Text style={styles.socialNote}>{note}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        {asks === 'how' ? (
          <>
            <Button label="It went well" onPress={() => log(true)} style={half} />
            <Button label="It went badly" outline color={colors.accentText} onPress={() => log(false)} style={half} />
          </>
        ) : asks === 'swap' ? (
          <>
            <Button label="Swap it" onPress={swap} style={half} />
            <Button label="Keep it" outline color={colors.accentText} onPress={() => setAsks(null)} style={half} />
          </>
        ) : (
          <>
            <Button label="✓ Did it" onPress={() => setAsks('how')} style={half} />
            {other ? <Button label="Swap" outline color={colors.accentText} onPress={() => setAsks('swap')} style={half} /> : null}
          </>
        )}
      </View>
    </Card>
  );
}

/**
 * The day's tools in one list: a hand in a hard moment, the review (a sheet since it left the tab bar), the focus timer (or the
 * one running), the minimum day when it can be taken, and someone to talk to. `over`: the day is done, so only the
 * hard moment stays: evenings are when it comes.
 */
export function DayLinks({ today, now, over, onFocus, onMinimum, onSupport }) {
  const { state } = useStore();
  const openTab = useContext(TabContext);
  const [quit, setQuit] = useState(null); // the quit whose hard moment is open
  // The one whose ten minutes are going on, the one whose hard hours are now, or the youngest: that is the one that pulls.
  const wave = state.quits.find((q) => waveNow(state, q.id, now.getTime())?.left);
  const urge = wave ?? roughNow(state, now) ?? [...state.quits].sort((a, b) => b.startedAt - a.startedAt)[0];
  const late = lateReview(state, now);
  const reviewed = !late && isReviewed(state.journal[today]);
  const { money } = state;
  const safe = daySummary(state, today);
  const t = state.timer;
  const blocks = state.focus?.[dayKey(now)] || 0;
  // `now` is up to a minute old, and a 25 minute block never has 26 left.
  const left = t ? Math.max(0, Math.ceil(Math.min(t.endsAt - now.getTime(), t.endsAt - t.startedAt) / 60000)) : 0;
  return (
    <>
    <LinkList
      style={{ marginTop: 4 }}
      items={[
        {
          key: 'review',
          icon: reviewed ? 'checkmark-circle' : 'moon',
          color: reviewed ? colors.accent2 : colors.accentText,
          label: reviewed ? 'Day reviewed' : late ? 'Review yesterday' : 'Review your day',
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
        // An urge lasts minutes: the way out has to be here, not three taps away.
        urge
          ? { key: 'hard', icon: 'leaf', color: colors.gold, label: wave ? `Ten minutes: about ${Math.min(10, Math.ceil(waveNow(state, wave.id, now.getTime()).left / 60000))} min left` : 'Hard moment?', sub: [state.quits.length > 1 ? urge.name : null, urge.plan?.instead ?? 'A minute of slow breathing'].filter(Boolean).join(' · '), onPress: () => setQuit({ id: urge.id, breathe: true }) }
          : null,
        // Only when you use Money: the quickest way to log, with what today still has.
        money.log.length || money.budget
          ? {
              key: 'spend',
              icon: 'wallet',
              color: colors.accent2,
              label: 'Log a spend',
              value: safe.left == null ? null : leftText(safe),
              onPress: () => openTab?.('spend'),
            }
          : null,
        onMinimum
          ? { key: 'minimum', icon: 'rainy', color: colors.blue, label: 'Rough day?', sub: 'Nothing can be lost', onPress: onMinimum }
          : null,
        onSupport ? { key: 'support', icon: 'heart', color: colors.danger, label: 'Need to talk to someone?', onPress: onSupport } : null,
      ].filter((i) => !over || i?.key === 'hard')}
    />
    <QuitPage open={quit} now={now.getTime()} onClose={() => setQuit(null)} />
    </>
  );
}

const styles = accentStyles(() => ({
  alterNote: { marginTop: -23, minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'flex-start' },
  quitText: { color: colors.muted, fontSize: 13 },
  missCard: { backgroundColor: '#1F1A2E', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.accentText },
  missTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  roughLink: { minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'flex-start' },
  roughText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  missText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 4 },
  vacation: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#10282A', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#1F6B66' },
  vacationTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  vacationText: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 3 },
  endBtn: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'flex-end' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  kicker: { color: colors.accentText, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  socialText: { color: colors.text, fontSize: 16, fontWeight: '600', lineHeight: 22, marginTop: 6 },
  socialAsk: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 21, marginTop: 12 },
  socialNote: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  socialDone: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, paddingLeft: 14, paddingRight: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  socialDoneText: { color: colors.text, fontSize: 13, lineHeight: 19, flex: 1, paddingVertical: 10 },
}));
