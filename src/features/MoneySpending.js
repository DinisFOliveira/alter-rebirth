import React, { useContext, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, LinkList, ProgressBar, PromptModal } from './components';
import { parseDay } from './dates';
import FixedCosts from './FixedCosts';
import {
  catInfo,
  checkupPrompt,
  controlRun,
  daySummary,
  leftText,
  eur,
  lastMonthReview,
  monthDays,
  monthSummary,
  parseEuros,
} from './money';
import { moneyStyles as ui, pct, TextLink } from './moneyUi';
import { TabContext } from './nav';
import PaySheet from './PaySheet';
import { HAS_SHORTCUTS } from './phone';
import { shortDate } from './plan';
import { cheerControl } from './SpendSheet';
import SpendsSheet from './SpendsSheet';
import TodaySpends from './TodaySpends';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';
import { showToast } from './toast';

/** Money › Spending: what today can still spend, how the month is going, and the fixed costs. */
export default function MoneySpending({ today }) {
  const { state, setMoney, setPref } = useStore();
  const [editing, setEditing] = useState(null); // 'budget' | 'income' while its prompt is open
  const [view, setView] = useState(null); // which spends the list shows, see SpendsSheet
  const [pay, setPay] = useState(false);
  const review = lastMonthReview(state, today);
  const m = monthSummary(state, today);
  const spends = state.money.log.length > 0;
  // With nothing in it the month is a second €0.
  const monthly = spends || !!state.money.budget || !!m.income || !!m.spent || !!m.comingSubs;

  const copyCheckup = async () => {
    const ok = await Clipboard.setStringAsync(checkupPrompt(state, today)).catch(() => false);
    showToast(ok === false ? "Couldn't copy it" : 'Copied: paste it in an AI chat');
  };

  return (
    <>
      <SafeCard today={today} onBudget={() => setEditing('budget')} onDay={(day) => setView({ day })} />
      {HAS_SHORTCUTS && offersPay(state) ? (
        <View style={styles.offer}>
          <Pressable onPress={() => { setPref('payOffered', true); setPay(true); }} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="flash" size={20} color={colors.gold} />
            <Text style={styles.offerText}>Tired of typing these? Apple Pay can log them by itself.</Text>
          </Pressable>
          <Pressable onPress={() => setPref('payOffered', true)} accessibilityRole="button" accessibilityLabel="No, thanks" style={styles.offerClose}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>
      ) : null}
      {review ? <LastMonth review={review} /> : null}
      <ControlCard today={today} onDay={(day) => setView({ day })} />
      {monthly ? <MonthCard m={m} budget={state.money.budget} onEdit={setEditing} onCat={(cat) => setView({ cat })} /> : null}
      <FixedCosts today={today} />

      <LinkList
        items={[
          spends && { key: 'all', icon: 'list', label: 'All spends', onPress: () => setView({}) },
          HAS_SHORTCUTS && { key: 'pay', icon: 'flash', color: colors.gold, label: 'Log Apple Pay by itself', sub: 'Set up once, in Shortcuts', onPress: () => setPay(true) },
          monthly && { key: 'ai', icon: 'sparkles', color: '#B57CFF', label: 'Check-up with an AI', sub: 'Copies a prompt with your totals', onPress: copyCheckup },
        ]}
      />

      <SpendsSheet view={view} onClose={() => setView(null)} />
      <PaySheet visible={pay} onClose={() => setPay(false)} />
      <PromptModal
        visible={!!editing}
        title={editing === 'income' ? 'What comes in a month? (€)' : 'Your monthly budget (€)'}
        placeholder={editing === 'income' ? 'e.g. 600 (allowance, salary)' : 'e.g. 300, fixed costs included'}
        submitLabel="Save"
        keyboardType="decimal-pad"
        initial={editing && state.money?.[editing] ? { text: String(state.money[editing]) } : undefined}
        onSubmit={(text) => {
          const v = parseEuros(text, 0, 100000);
          if (editing && v !== undefined) setMoney(editing, v || null);
        }}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

const TYPED = 3;
/** Once, when you have typed a few spends by hand and none has come from Apple Pay. */
const offersPay = ({ money, prefs }) => !prefs?.payOffered && money.log.length >= TYPED && !money.log.some((e) => e.src === 'pay');

const RING = 104;
const STROKE = 10;

/** What is left of today's share, as a ring that empties. */
function Ring({ value, color, children }) {
  const r = (RING - STROKE) / 2;
  const around = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={styles.ring}>
      <Svg width={RING} height={RING} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={colors.cardAlt} strokeWidth={STROKE} fill="none" />
        {v > 0 ? (
          <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={color} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={`${around * v} ${around}`} fill="none" />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/** The number that matters today, how to log a spend, and the ones of today. */
function SafeCard({ today, onBudget, onDay }) {
  const { state, setNoSpend, fillDays } = useStore();
  const [filling, setFilling] = useState(false);
  const openTab = useContext(TabContext);
  const d = daySummary(state, today);
  const forgot = d.silent.length;
  const fill = (total) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const undo = fillDays(d.silent, total);
    showToast(total ? `${eur(total)} over ${forgot} days` : `★ ${forgot} no-spend days`, { label: 'Undo', onPress: undo });
  };
  const over = d.left != null && d.left < 0;
  const share = d.allowance > 0 ? d.left / d.allowance : 0;
  const color = over ? colors.danger : share < 0.35 ? colors.fire : colors.accent2;

  const nothing = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setNoSpend(today, true);
    cheerControl(state, { ...state, money: { ...state.money, noSpend: { ...state.money.noSpend, [today]: true } } }, today);
  };

  return (
    <Card style={d.allowance != null ? { borderColor: `${color}66` } : undefined}>
      {d.allowance == null ? (
        <>
          <Text style={ui.kicker}>TODAY</Text>
          <Text style={ui.big}>
            {eur(d.spent)}
            <Text style={styles.unit}> spent</Text>
          </Text>
          <Text style={ui.small}>Set a budget and every day starts with what is safe to spend.</Text>
          <TextLink label="＋ Set a monthly budget" onPress={onBudget} />
        </>
      ) : (
        <View
          style={styles.safe}
          accessible
          accessibilityLabel={`${over || d.gone ? leftText(d) : `${eur(d.left)} safe to spend today`}. ${eur(d.spent)} spent today.`}
        >
          <View style={{ flex: 1 }}>
            <Text style={ui.kicker}>{d.gone && d.over ? 'OVER THIS MONTH' : over ? 'OVER TODAY' : 'SAFE TO SPEND TODAY'}</Text>
            <Text style={styles.hero} numberOfLines={1} adjustsFontSizeToFit>
              {eur(over || d.gone ? d.over : d.left)}
            </Text>
            <Text style={ui.small}>
              {d.gone
                ? `${d.noSpend ? '★ No-spend day. ' : ''}${d.after ? `A new budget starts in ${d.after + 1} days.` : 'A new budget starts tomorrow.'}`
                : d.noSpend
                ? '★ No-spend day. It all goes to the next days.'
                : over
                  ? d.tomorrow > 0
                    ? `Stop here and tomorrow has ${eur(d.tomorrow)}.`
                    : 'That was the rest of the month.'
                  : d.tomorrow != null
                    ? `Stop here and tomorrow has ${eur(d.tomorrow)}.`
                    : 'Last day of the month. Finish it well.'}
            </Text>
          </View>
          <Ring value={share} color={color}>
            <Text style={styles.ringValue} maxFontSizeMultiplier={1.2}>
              {eur(d.spent)}
            </Text>
            <Text style={styles.ringLabel} maxFontSizeMultiplier={1.2}>
              spent
            </Text>
          </Ring>
        </View>
      )}

      {forgot ? (
        <View style={styles.forgot}>
          <Text style={ui.small}>{`Nothing logged for ${forgot} days, so they count as normal ones. About how much was it?`}</Text>
          <View style={styles.forgotRow}>
            <TextLink label="Add a total" onPress={() => setFilling(true)} />
            <TextLink label="I spent nothing" onPress={() => fill(0)} />
          </View>
        </View>
      ) : null}
      <PromptModal
        visible={filling}
        title={`About how much in those ${forgot} days? (€)`}
        placeholder="e.g. 60, subscriptions aside"
        submitLabel="Save"
        keyboardType="decimal-pad"
        onSubmit={(text) => {
          const v = parseEuros(text, 0, 100000);
          if (v !== undefined) fill(v || 0);
        }}
        onClose={() => setFilling(false)}
      />

      <View style={styles.actions}>
        <Button label="＋ Spend" onPress={() => openTab?.('spend')} style={{ flex: 1 }} />
        {d.noSpend ? (
          <Button label="Undo ★" outline color={colors.muted} accessibilityHint="Takes back the no-spend day" onPress={() => setNoSpend(today, false)} style={{ flex: 1 }} />
        ) : !d.spent ? (
          <Button label="Nothing today ✓" outline color={colors.accent2} onPress={nothing} style={{ flex: 1 }} />
        ) : null}
      </View>

      <TodaySpends today={today} onAll={() => onDay(today)} />
    </Card>
  );
}

const KIND = {
  zero: { bg: '#4A3B12', mark: '★', color: colors.gold, label: 'no-spend day' },
  under: { bg: '#14463A', mark: '✓', color: colors.accent2, label: 'within the budget' },
  over: { bg: '#4A1A28', mark: '!', color: colors.danger, label: 'over the pace' },
  logged: { bg: '#1B3357', mark: '•', color: colors.blue, label: 'spent' },
  empty: { bg: colors.cardAlt, mark: '', color: colors.muted, label: 'nothing logged' },
  future: { bg: 'transparent', mark: '', color: colors.muted, label: 'to come' },
};
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Days in a row within budget, and the month at a glance. Tap a day to see or fix it. */
function ControlCard({ today, onDay }) {
  const { state } = useStore();
  const { run, best } = controlRun(state, today);
  const days = monthDays(state, today);
  if (!days.some((d) => d.kind !== 'empty' && d.kind !== 'future')) return null;
  const pad = (parseDay(days[0].day).getDay() + 6) % 7;
  const cells = [...Array(pad).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const shown = [...new Set(days.map((d) => d.kind))].filter((k) => KIND[k].mark);
  return (
    <Card>
      {state.money.budget ? (
        <View style={ui.rowBetween}>
          <Text style={ui.cardTitle}>
            {run > 0 ? `🔥 ${run} day${run === 1 ? '' : 's'} in control` : 'Start a new run today'}
          </Text>
          {best > 0 ? <Text style={ui.small}>Best {best}</Text> : null}
        </View>
      ) : (
        <Text style={ui.cardTitle}>Your month</Text>
      )}
      <View style={styles.week}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      {weeks.map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((d, k) => {
            if (!d) return <View key={k} style={styles.day} />;
            const kind = KIND[d.kind];
            return (
              <Pressable
                key={d.day}
                onPress={() => onDay(d.day)}
                disabled={d.kind === 'future'}
                accessibilityRole="button"
                accessibilityLabel={`${shortDate(d.day)}: ${kind.label}`}
                style={({ pressed }) => [styles.day, { backgroundColor: kind.bg }, d.day === today && styles.dayToday, pressed && { opacity: 0.6 }]}
              >
                <Text style={[styles.dayNum, kind.mark && { color: kind.color }]} maxFontSizeMultiplier={1.2}>
                  {kind.mark || Number(d.day.slice(8))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        {shown.map((k) => (
          <Text key={k} style={styles.legendText}>
            <Text style={{ color: KIND[k].color, fontWeight: '800' }}>{KIND[k].mark}</Text> {KIND[k].label}
          </Text>
        ))}
      </View>
    </Card>
  );
}

/** Shown in the first week of a month: how last month went. */
function LastMonth({ review: r }) {
  const top = r.top ? catInfo(r.top.cat) : null;
  return (
    <Card style={{ borderColor: colors.accentText }}>
      <Text style={ui.kicker}>📅 {r.name.toUpperCase()} IN REVIEW</Text>
      <Text style={ui.big}>{eur(r.spent)} spent</Text>
      {r.underBudget != null ? (
        <Text style={[ui.line, { color: r.underBudget >= 0 ? colors.accent2 : colors.danger }]}>
          {r.underBudget >= 0 ? `✓ ${eur(r.underBudget)} under budget` : `${eur(-r.underBudget)} over budget`}
        </Text>
      ) : null}
      {r.before ? (
        <Text style={ui.line}>
          {r.spent <= r.before ? '↓' : '↑'} {eur(Math.abs(r.spent - r.before))} {r.spent <= r.before ? 'less' : 'more'} than the month before
        </Text>
      ) : null}
      {top ? (
        <Text style={ui.line}>
          Biggest: {top.emoji} {top.label} ({eur(r.top.total)})
        </Text>
      ) : null}
      {r.rate != null ? <Text style={ui.line}>Saved {r.forgotten ? 'up to ' : ''}{pct(Math.max(0, r.rate))} of what came in</Text> : null}
      {r.forgotten ? <Text style={ui.small}>{r.forgotten} days had nothing logged. If you forgot some, you spent more than this.</Text> : null}
    </Card>
  );
}

function keepText({ amount, rate, by }, income) {
  if (by === 'budget') return amount > 0 ? `Within the budget you keep ${eur(amount)} (${pct(rate)}) of ${eur(income)}.` : 'Your budget is more than what comes in.';
  // A guess, so no cents.
  const about = eur(Math.abs(Math.round(amount)));
  return amount >= 0 ? `At this pace you keep about ${about} (${pct(rate)}) of ${eur(income)}.` : `At this pace you spend about ${about} more than comes in.`;
}

/** The month against its budget, and where it went. Tap a category to see its spends. */
function MonthCard({ m, budget, onEdit, onCat }) {
  const over = m.left != null && m.left < 0;
  const fast = !over && m.pace != null && m.pace > 0.05;
  const max = m.cats[0]?.total;
  // The columns grow with the iPhone's text size.
  const wider = Math.min(1.5, Math.max(1, useWindowDimensions().fontScale || 1));
  return (
    <Card>
      <Text style={ui.kicker}>{m.name.toUpperCase()}</Text>
      <Text style={ui.big} accessibilityLabel={`${eur(m.spent)} spent this month`}>
        {eur(m.spent)}
        <Text style={styles.unit}>{m.budget != null ? ` of ${eur(m.budget)}` : ' spent'}</Text>
      </Text>
      {m.budget != null ? (
        <View style={{ marginTop: 10 }}>
          <ProgressBar value={(m.spent - m.back) / (m.budget || 1)} color={over ? colors.danger : fast ? colors.fire : colors.accent2} />
          <Text style={[ui.line, over && { color: colors.danger }]}>
            {over ? `${eur(-m.left)} over the budget` : `${eur(m.left)} left for ${m.daysLeft} day${m.daysLeft === 1 ? '' : 's'}`}
            {fast ? ' · going faster than the month' : ''}
          </Text>
        </View>
      ) : null}
      {m.back ? <Text style={ui.small}>🤝 {eur(m.back)} of it was paid back to you{m.budget != null ? ', already counted' : ''}.</Text> : null}
      {m.comingSubs ? <Text style={ui.small}>🔁 {eur(m.comingSubs)} of fixed costs still to come, already counted.</Text> : null}
      {m.budgetFrom ? <Text style={ui.small}>Your {eur(budget)} a month, counted from {shortDate(m.budgetFrom)}, when you started.</Text> : null}
      {m.keep ? <Text style={ui.small}>{keepText(m.keep, m.income)}</Text> : null}
      {m.cats.length ? (
        <View style={{ marginTop: 8 }}>
          {m.cats.map(({ cat, total }) => {
            const c = catInfo(cat);
            return (
              <Pressable
                key={cat}
                onPress={() => onCat(cat)}
                accessibilityRole="button"
                accessibilityLabel={`${c.label}: ${eur(total)}`}
                accessibilityHint="Shows these spends"
                style={({ pressed }) => [styles.catRow, pressed && { opacity: 0.6 }]}
              >
                <Text style={[styles.catLabel, { width: 110 * wider }]} numberOfLines={1} maxFontSizeMultiplier={1.5}>
                  {c.emoji} {c.label}
                </Text>
                <View style={styles.catTrack}>
                  <View style={[styles.catFill, { width: `${Math.max(3, (total / max) * 100)}%` }]} />
                </View>
                <Text style={[styles.catValue, { width: 64 * wider }]} numberOfLines={1} maxFontSizeMultiplier={1.5}>
                  {eur(total)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <View style={styles.editRow}>
        {/* Without a budget, today's card has the button. */}
        {budget ? <TextLink label={`Budget ${eur(budget)} ✎`} onPress={() => onEdit('budget')} /> : null}
        <TextLink label={m.income ? `Income ${eur(m.income)} ✎` : '＋ Income'} onPress={() => onEdit('income')} />
      </View>
    </Card>
  );
}

const styles = accentStyles(() => ({
  unit: { color: colors.muted, fontSize: 16, fontWeight: '600' },
  safe: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hero: { color: colors.text, fontSize: 46, marginTop: 2, ...numBold },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringValue: { color: colors.text, fontSize: 17, ...numBold },
  ringLabel: { color: colors.muted, fontSize: 11 },
  forgot: { backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 12, paddingTop: 8, marginTop: 12 },
  forgotRow: { flexDirection: 'row', gap: 24 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  week: { flexDirection: 'row', gap: 6, marginTop: 6 },
  weekday: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 6 },
  day: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dayToday: { borderWidth: 1.5, borderColor: colors.accentText },
  dayNum: { color: colors.muted, fontSize: 14, ...numBold },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 10 },
  legendText: { color: colors.muted, fontSize: 12 },
  editRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  catLabel: { color: colors.text, fontSize: 13 },
  catTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  catFill: { height: 10, borderRadius: 5, backgroundColor: colors.accentText },
  catValue: { color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'right', ...num },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 16, paddingLeft: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.gold },
  offerText: { color: colors.text, fontSize: 15, lineHeight: 21, flex: 1, paddingVertical: 12 },
  offerClose: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
}));
