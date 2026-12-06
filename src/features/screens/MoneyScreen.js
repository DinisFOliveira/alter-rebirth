import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, IconButton, KEYBOARD_DONE, KeyboardDoneBar, ProgressBar, PromptModal, Title } from '../components';
import { addDays, dayKey, parseDay } from '../dates';
import { costPerWorkout } from '../life';
import {
  CATEGORIES,
  WISH_WAIT,
  autoSaved,
  catInfo,
  eur,
  goalStatus,
  lastMonthReview,
  monthSummary,
  moneyTip,
  spendsBetween,
  subsTotals,
  weeklyTotals,
  wishStatus,
} from '../money';
import { useNow } from '../now';
import { shortDate } from '../plan';
import { parseNumber } from '../planUi';
import { useStore } from '../store';
import { colors, MIN_TAP, pixel, pixelBold } from '../theme';

/** Confirm on the phone, confirm() in the browser (where Alert does nothing). */
function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${text}`)) onOk();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

const pct = (r) => `${Math.round(r * 100)}%`;

export default function MoneyScreen() {
  const { state, setMoney } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const [editing, setEditing] = useState(null); // 'budget' | 'income' while its prompt is open
  const m = monthSummary(state, today);
  const review = lastMonthReview(state, today);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Title sub="Where your money goes. No XP, just clarity.">Money</Title>

        {review ? <LastMonth review={review} /> : null}
        <MonthCard m={m} onEdit={setEditing} />
        <QuickSpend today={today} />
        <Categories m={m} />
        <Weeks today={today} />
        <Goals today={today} />
        <Wishes today={today} />
        <Subscriptions today={today} />
        <Kept nowMs={now.getTime()} today={today} />

        <View style={styles.tip}>
          <Text style={styles.tipKicker}>💡 MONEY TIP OF THE WEEK</Text>
          <Text style={styles.tipText}>{moneyTip(today)}</Text>
        </View>
      </ScrollView>
      <KeyboardDoneBar />

      <PromptModal
        visible={!!editing}
        title={editing === 'income' ? 'What comes in a month? (€)' : 'Your monthly budget (€)'}
        placeholder={editing === 'income' ? 'e.g. 600 (allowance, salary)' : 'e.g. 300'}
        submitLabel="Save"
        keyboardType="decimal-pad"
        initial={editing && state.money?.[editing] ? { text: String(state.money[editing]) } : undefined}
        onSubmit={(text) => {
          const v = parseNumber(text, 0, 100000);
          if (editing && v !== undefined) setMoney(editing, v || null);
        }}
        onClose={() => setEditing(null)}
      />
    </View>
  );
}

/** Shown in the first week of a month: how last month went. */
function LastMonth({ review: r }) {
  const top = r.top ? catInfo(r.top.cat) : null;
  return (
    <Card style={{ borderColor: colors.accentText }}>
      <Text style={styles.kicker}>📅 {r.name.toUpperCase()} IN REVIEW</Text>
      <Text style={styles.big}>{eur(r.spent)} spent</Text>
      {r.underBudget != null ? (
        <Text style={[styles.line, { color: r.underBudget >= 0 ? colors.accent2 : colors.danger }]}>
          {r.underBudget >= 0 ? `✓ ${eur(r.underBudget)} under budget` : `${eur(-r.underBudget)} over budget`}
        </Text>
      ) : null}
      {r.before ? (
        <Text style={styles.line}>
          {r.spent <= r.before ? '↓' : '↑'} {eur(Math.abs(r.spent - r.before))} {r.spent <= r.before ? 'less' : 'more'} than the month before
        </Text>
      ) : null}
      {top ? (
        <Text style={styles.line}>
          Biggest: {top.emoji} {top.label} ({eur(r.top.total)})
        </Text>
      ) : null}
      {r.rate != null ? <Text style={styles.line}>Saved {pct(Math.max(0, r.rate))} of what came in</Text> : null}
    </Card>
  );
}

function MonthCard({ m, onEdit }) {
  const over = m.left != null && m.left < 0;
  const barColor = over ? colors.danger : m.pace != null && m.pace > 0.05 ? colors.fire : colors.accent2;
  return (
    <Card>
      <Text style={styles.kicker}>{m.name.toUpperCase()}</Text>
      <View style={styles.rowBetween}>
        <Text style={styles.big} accessibilityLabel={`${eur(m.spent)} spent this month`}>
          {eur(m.spent)}
          <Text style={styles.bigUnit}> spent</Text>
        </Text>
        <Text style={styles.muted}>{eur(m.today)} today</Text>
      </View>
      {m.budget ? (
        <>
          <View style={{ marginVertical: 10 }}>
            <ProgressBar value={m.spent / m.budget} color={barColor} />
          </View>
          <Text style={[styles.line, over && { color: colors.danger }]}>
            {over
              ? `${eur(-m.left)} over the budget of ${eur(m.budget)}`
              : `${eur(m.left)} left · about ${eur(Math.floor(m.perDay * 100) / 100)} a day for ${m.daysLeft} day${m.daysLeft === 1 ? '' : 's'}`}
          </Text>
          {!over && m.pace != null && m.pace > 0.05 ? <Text style={styles.small}>Spending faster than the month is going. Slow down a little.</Text> : null}
        </>
      ) : null}
      {m.comingSubs ? <Text style={styles.small}>🔁 {eur(m.comingSubs)} of subscriptions still to come this month (already counted).</Text> : null}
      {m.rate != null ? (
        <Text style={styles.line}>
          {m.saved >= 0 ? `On track to keep ${eur(m.saved)} (${pct(m.rate)}) of ${eur(m.income)}` : `Spending ${eur(-m.saved)} more than comes in`}
        </Text>
      ) : null}
      <View style={styles.editRow}>
        <Pressable onPress={() => onEdit('budget')} accessibilityRole="button" style={styles.editBtn}>
          <Text style={styles.link}>{m.budget ? `Budget ${eur(m.budget)} ✎` : '＋ Set a monthly budget'}</Text>
        </Pressable>
        <Pressable onPress={() => onEdit('income')} accessibilityRole="button" style={styles.editBtn}>
          <Text style={styles.link}>{m.income ? `Income ${eur(m.income)} ✎` : '＋ Income'}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

/** Type the amount, tap the category: logged. */
function QuickSpend({ today }) {
  const { state, addSpend, deleteSpend } = useStore();
  const [amount, setAmount] = useState('');
  const value = parseNumber(amount, 0.01, 100000);
  const todays = (state.money?.log || []).filter((e) => e.day === today);

  const log = (cat) => {
    if (value == null) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    addSpend(today, Math.round(value * 100) / 100, cat);
    setAmount('');
  };

  return (
    <Card>
      <Text style={styles.cardTitle}>Log a spend</Text>
      <TextInput
        value={amount}
        onChangeText={setAmount}
        placeholder="€ amount, then tap a category"
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        inputAccessoryViewID={KEYBOARD_DONE}
        accessibilityLabel="Amount spent in euros"
        style={styles.input}
      />
      <View style={styles.chips}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.key}
            onPress={() => log(c.key)}
            disabled={value == null}
            accessibilityRole="button"
            accessibilityLabel={`Log ${value != null ? eur(value) : ''} as ${c.label}`}
            accessibilityState={{ disabled: value == null }}
            style={[styles.chip, value == null && { opacity: 0.45 }]}
          >
            <Text style={styles.chipText}>
              {c.emoji} {c.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {todays.length ? (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.small}>Today</Text>
          {todays.map((e) => {
            const c = catInfo(e.cat);
            return (
              <View key={e.id} style={styles.listRow}>
                <Text style={styles.listText}>
                  {c.emoji} {c.label}
                </Text>
                <Text style={styles.listValue}>{eur(e.amount)}</Text>
                <IconButton icon="close" label={`Delete ${eur(e.amount)} ${c.label}`} size={18} onPress={() => deleteSpend(e.id)} />
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

/** This month, by category: one bar each, biggest first. */
function Categories({ m }) {
  if (!m.cats.length) return null;
  const max = m.cats[0].total;
  return (
    <Card>
      <Text style={styles.cardTitle}>This month by category</Text>
      {m.cats.map(({ cat, total }) => {
        const c = catInfo(cat);
        return (
          <View key={cat} style={styles.catRow} accessible accessibilityLabel={`${c.label}: ${eur(total)}`}>
            <Text style={styles.catLabel} numberOfLines={1}>
              {c.emoji} {c.label}
            </Text>
            <View style={styles.catTrack}>
              <View style={[styles.catFill, { width: `${Math.max(3, (total / max) * 100)}%` }]} />
            </View>
            <Text style={styles.catValue}>{eur(total)}</Text>
          </View>
        );
      })}
    </Card>
  );
}

const CHART_H = 110;

/** The last 8 weeks, one bar each. Tap a bar to see its total. */
function Weeks({ today }) {
  const { state } = useStore();
  const weeks = weeklyTotals(state, today, 8);
  const [sel, setSel] = useState(weeks.length - 1);
  if (!weeks.some((w) => w.total > 0)) return null;
  const max = Math.max(...weeks.map((w) => w.total));
  const picked = weeks[Math.min(sel, weeks.length - 1)];
  const avg = weeks.slice(0, -1).reduce((n, w) => n + w.total, 0) / (weeks.length - 1);
  return (
    <Card>
      <Text style={styles.cardTitle}>Spent per week</Text>
      <Text style={styles.small}>
        {picked === weeks[weeks.length - 1] ? 'This week' : `Week of ${shortDate(picked.from)}`}: {eur(picked.total)} · average {eur(avg)}
      </Text>
      <View style={styles.bars}>
        {weeks.map((w, i) => {
          const on = w === picked;
          return (
            <Pressable
              key={w.from}
              onPress={() => setSel(i)}
              accessibilityRole="button"
              accessibilityLabel={`Week of ${shortDate(w.from)}: ${eur(w.total)}`}
              style={styles.barCol}
            >
              <View
                style={[
                  styles.bar,
                  { height: Math.max(3, (w.total / max) * CHART_H), backgroundColor: on ? colors.accent2 : colors.accentText, opacity: on ? 1 : 0.55 },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.rowBetween}>
        <Text style={styles.axis}>{shortDate(weeks[0].from)}</Text>
        <Text style={styles.axis}>This week</Text>
      </View>
    </Card>
  );
}

/** Savings goals: a target, an optional date, and what to put aside each week. */
function Goals({ today }) {
  const { state, addGoal, addToGoal, deleteGoal } = useStore();
  const goals = state.money?.goals || [];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [months, setMonths] = useState(null);
  const [topUp, setTopUp] = useState(null); // the goal getting a custom amount
  const t = parseNumber(target, 1, 10000000);

  const save = () => {
    if (!name.trim() || t == null) return;
    addGoal({ name: name.trim().slice(0, 30), target: t, by: months ? dayKey(addDays(parseDay(today), Math.round(months * 30.44))) : null });
    setName('');
    setTarget('');
    setMonths(null);
    setAdding(false);
  };

  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>Savings goals</Text>
        {!adding ? (
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={styles.editBtn}>
            <Text style={styles.link}>＋ Goal</Text>
          </Pressable>
        ) : null}
      </View>
      {!goals.length && !adding ? <Text style={styles.small}>A trip, a car, driving lessons, an emergency fund (3 months of costs).</Text> : null}
      {goals.map((g) => {
        const s = goalStatus(g, today);
        return (
          <View key={g.id} style={styles.goal}>
            <View style={styles.rowBetween}>
              <Text style={styles.goalName}>
                {s.done ? '✅ ' : '🎯 '}
                {g.name}
              </Text>
              <IconButton
                icon="trash-outline"
                label={`Delete ${g.name}`}
                size={18}
                onPress={() => ask('Delete this goal?', `"${g.name}" and its progress are removed.`, 'Delete', () => deleteGoal(g.id))}
              />
            </View>
            <ProgressBar value={g.saved / g.target} color={s.done ? colors.accent2 : colors.accent} height={8} />
            <Text style={styles.small}>
              {eur(g.saved)} of {eur(g.target)}
              {s.done
                ? ' · done!'
                : s.late
                ? ` · the date passed, ${eur(s.left)} to go`
                : s.perWeek != null
                ? ` · ${eur(Math.ceil(s.perWeek))} a week until ${shortDate(g.by)}`
                : ` · ${eur(s.left)} to go`}
            </Text>
            {!s.done ? (
              <View style={styles.chips}>
                {[10, 50].map((v) => (
                  <Pressable key={v} onPress={() => addToGoal(g.id, v)} accessibilityRole="button" accessibilityLabel={`Add ${v} euros to ${g.name}`} style={styles.chip}>
                    <Text style={styles.chipText}>+{eur(v)}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => setTopUp(g)} accessibilityRole="button" accessibilityLabel={`Add another amount to ${g.name}`} style={styles.chip}>
                  <Text style={styles.chipText}>+ other</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })}
      {adding ? (
        <View style={styles.form}>
          <TextInput value={name} onChangeText={setName} placeholder="What for? (e.g. Driving licence)" placeholderTextColor={colors.muted} maxLength={30} accessibilityLabel="Goal name" style={styles.input} />
          <TextInput
            value={target}
            onChangeText={setTarget}
            placeholder="€ target"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            accessibilityLabel="Target in euros"
            style={styles.input}
          />
          <Text style={styles.small}>By when? (optional)</Text>
          <View style={styles.chips}>
            {[null, 3, 6, 12].map((mo) => (
              <Pressable
                key={String(mo)}
                onPress={() => setMonths(mo)}
                accessibilityRole="radio"
                aria-selected={months === mo}
                style={[styles.chip, months === mo && styles.chipOn]}
              >
                <Text style={[styles.chipText, months === mo && { color: colors.text }]}>{mo ? `${mo} months` : 'No date'}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setAdding(false)} style={{ flex: 1 }} />
            <Button label="Add goal" onPress={save} disabled={!name.trim() || t == null} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      <PromptModal
        visible={!!topUp}
        title={topUp ? `Add to ${topUp.name} (€)` : ''}
        placeholder="e.g. 25 (a minus takes money out)"
        submitLabel="Add"
        keyboardType="numbers-and-punctuation"
        onSubmit={(text) => {
          const v = parseNumber(text, -10000000, 10000000);
          if (topUp && v) addToGoal(topUp.id, v);
        }}
        onClose={() => setTopUp(null)}
      />
    </Card>
  );
}

/** Want something? Wait 30 days. Skipping it counts as money kept. */
function Wishes({ today }) {
  const { state, addWish, resolveWish, deleteWish } = useStore();
  const wishes = (state.money?.wishes || []).filter((w) => !w.done);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const p = parseNumber(price, 0.01, 1000000);

  const save = () => {
    if (!name.trim() || p == null) return;
    addWish({ name: name.trim().slice(0, 30), price: p }, today);
    setName('');
    setPrice('');
    setAdding(false);
  };

  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>Wish list · {WISH_WAIT}-day rule</Text>
        {!adding ? (
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={styles.editBtn}>
            <Text style={styles.link}>＋ Wish</Text>
          </Pressable>
        ) : null}
      </View>
      {!wishes.length && !adding ? (
        <Text style={styles.small}>Want to buy something that isn&apos;t a need? Put it here and wait {WISH_WAIT} days. If you still want it, buy it guilt-free.</Text>
      ) : null}
      {wishes.map((w) => {
        const s = wishStatus(w, today);
        return (
          <View key={w.id} style={styles.goal}>
            <View style={styles.rowBetween}>
              <Text style={styles.goalName}>
                {s.ready ? '✨ ' : '⏳ '}
                {w.name} · {eur(w.price)}
              </Text>
              <IconButton icon="trash-outline" label={`Remove ${w.name}`} size={18} onPress={() => deleteWish(w.id)} />
            </View>
            <Text style={styles.small}>{s.ready ? `${WISH_WAIT} days passed. Still want it?` : `Wait ${s.wait} more day${s.wait === 1 ? '' : 's'} (until ${shortDate(s.readyOn)})`}</Text>
            <View style={styles.chips}>
              {s.ready ? (
                <Pressable onPress={() => resolveWish(w.id, 'bought', today)} accessibilityRole="button" accessibilityLabel={`Bought ${w.name}`} style={styles.chip}>
                  <Text style={styles.chipText}>🛍️ Bought it</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => resolveWish(w.id, 'skipped', today)} accessibilityRole="button" accessibilityLabel={`Don't need ${w.name}`} style={styles.chip}>
                <Text style={[styles.chipText, { color: colors.accent2 }]}>👋 Don&apos;t need it (+{eur(w.price)} kept)</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
      {adding ? (
        <View style={styles.form}>
          <TextInput value={name} onChangeText={setName} placeholder="What is it?" placeholderTextColor={colors.muted} maxLength={30} accessibilityLabel="Wish name" style={styles.input} />
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder="€ price"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            accessibilityLabel="Price in euros"
            style={styles.input}
          />
          <View style={styles.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setAdding(false)} style={{ flex: 1 }} />
            <Button label="Start waiting" onPress={save} disabled={!name.trim() || p == null} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** Fixed monthly charges: counted in every total on their day, with a heads-up the evening before. */
function Subscriptions({ today }) {
  const { state, addSub, deleteSub } = useStore();
  const subs = state.money?.subs || [];
  const totals = subsTotals(state);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');
  const a = parseNumber(amount, 0.01, 100000);
  const d = parseNumber(day, 1, 31);

  const save = () => {
    if (!name.trim() || a == null || d == null) return;
    addSub({ name: name.trim().slice(0, 30), amount: a, dayOfMonth: Math.round(d) }, today);
    setName('');
    setAmount('');
    setDay('');
    setAdding(false);
  };

  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>Subscriptions & fixed costs</Text>
        {!adding ? (
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={styles.editBtn}>
            <Text style={styles.link}>＋ Add</Text>
          </Pressable>
        ) : null}
      </View>
      {subs.length ? (
        <Text style={styles.line}>
          {eur(totals.monthly)} a month · <Text style={{ color: colors.fire }}>{eur(totals.yearly)} a year</Text>
        </Text>
      ) : !adding ? (
        <Text style={styles.small}>Spotify, Netflix, the gym, your phone plan. They count by themselves on their day each month, and you get a heads-up the evening before.</Text>
      ) : null}
      {subs.map((s) => (
        <View key={s.id} style={styles.listRow}>
          <Text style={styles.listText}>
            🔁 {s.name} <Text style={styles.small}>· day {s.dayOfMonth}</Text>
          </Text>
          <Text style={styles.listValue}>{eur(s.amount)}</Text>
          <IconButton
            icon="trash-outline"
            label={`Delete ${s.name}`}
            size={18}
            onPress={() => ask('Cancelled it?', `"${s.name}" stops counting from now. Past charges stay in your history.`, 'Remove', () => deleteSub(s.id))}
          />
        </View>
      ))}
      {subs.length ? <Text style={styles.small}>Once a month, ask of each one: did I use it enough to pay for it again?</Text> : null}
      {adding ? (
        <View style={styles.form}>
          <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Spotify)" placeholderTextColor={colors.muted} maxLength={30} accessibilityLabel="Subscription name" style={styles.input} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="€ a month"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              accessibilityLabel="Cost per month in euros"
              style={[styles.input, { flex: 1 }]}
            />
            <TextInput
              value={day}
              onChangeText={setDay}
              placeholder="Day (1–31)"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              accessibilityLabel="Day of the month it is charged"
              style={[styles.input, { flex: 1 }]}
            />
          </View>
          <View style={styles.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setAdding(false)} style={{ flex: 1 }} />
            <Button label="Add" onPress={save} disabled={!name.trim() || a == null || d == null} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** Money kept without effort: quit trackers, skipped wishes, and the gym's cost per workout. */
function Kept({ nowMs, today }) {
  const { state } = useStore();
  const kept = autoSaved(state, nowMs);
  const gym = costPerWorkout(state, today);
  const monthSpends = spendsBetween(state, `${today.slice(0, 7)}-01`, today).filter((e) => e.cat === 'gym');
  const supps = monthSpends.reduce((n, e) => n + e.amount, 0);
  if (!kept.quits.length && !kept.wishes && !gym) return null;
  return (
    <Card>
      <Text style={styles.cardTitle}>Kept automatically</Text>
      {kept.quits.map((q) => (
        <View key={q.name} style={styles.listRow}>
          <Text style={styles.listText}>🛡️ Not spent on {q.name.toLowerCase()}</Text>
          <Text style={[styles.listValue, { color: colors.accent2 }]}>{eur(q.saved)}</Text>
        </View>
      ))}
      {kept.wishes ? (
        <View style={styles.listRow}>
          <Text style={styles.listText}>
            👋 {kept.skippedCount} wish{kept.skippedCount === 1 ? '' : 'es'} you let go
          </Text>
          <Text style={[styles.listValue, { color: colors.accent2 }]}>{eur(kept.wishes)}</Text>
        </View>
      ) : null}
      {kept.total ? <Text style={[styles.line, { color: colors.accent2 }]}>{eur(kept.total)} kept in total. Move it to a goal?</Text> : null}
      {gym ? (
        <Text style={styles.small}>
          🏋️ Gym {eur(gym.fee)}/month{gym.each != null ? ` · ${eur(gym.each)} per workout so far (${gym.workouts})` : ' · no workouts yet this month'}
          {supps ? ` · supplements and gym spends ${eur(supps)}` : ''}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  kicker: { color: colors.accentText, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...pixel },
  big: { color: colors.text, fontSize: 32, fontWeight: '800', marginTop: 4, ...pixelBold },
  bigUnit: { color: colors.muted, fontSize: 16, fontWeight: '600' },
  line: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  muted: { color: colors.muted, fontSize: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  editRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 },
  editBtn: { minHeight: MIN_TAP, justifyContent: 'center' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  input: { backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 12, padding: 12, fontSize: 16, marginTop: 10, minHeight: MIN_TAP },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: '#2A2350' },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  listText: { color: colors.text, fontSize: 14, flex: 1 },
  listValue: { color: colors.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  catLabel: { color: colors.text, fontSize: 13, width: 110 },
  catTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  catFill: { height: 10, borderRadius: 5, backgroundColor: colors.accentText },
  catValue: { color: colors.text, fontSize: 13, fontWeight: '700', width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: CHART_H + 10, marginTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  barCol: { flex: 1, height: CHART_H + 10, justifyContent: 'flex-end' },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { color: colors.muted, fontSize: 11, marginTop: 4 },
  goal: { marginTop: 12, gap: 6 },
  goalName: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 },
  form: { marginTop: 6 },
  formBtns: { flexDirection: 'row', gap: 10, marginTop: 12 },
  tip: { backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, marginTop: 2 },
  tipKicker: { color: colors.fire, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, ...pixel },
  tipText: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 },
});
