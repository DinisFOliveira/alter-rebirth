import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { appInfo } from './accountApps';
import AccountSheet from './AccountSheet';
import Blurred from './Blurred';
import { Button, Card, IconButton, KEYBOARD_DONE, ProgressBar, PromptModal, showActions } from './components';
import { addDays, dayKey, parseDay } from './dates';
import { WISH_WAIT, autoSaved, eur, goalStatus, keptFor, parseEuros, wishStatus } from './money';
import { hideMoney, showMoney, useMoneyShown } from './moneyLock';
import MoneyPop from './MoneyPop';
import { askDelete, Chip, dayName, moneyStyles as ui, TextLink } from './moneyUi';
import { celebrate } from './Party';
import { accountOf } from './payFrom';
import { shortDate } from './plan';
import { useStore } from './store';
import { colors, MIN_TAP, num, numBold } from './theme';
import SavingsJar from './SavingsJar';
import { showToast } from './toast';
import { movedIn } from './transferNotes';
import { accountChange, accountInfo, amountIn, counts, rangeOf, shares, staleDays, stepFor, stepReached, walletTotal } from './wallet';
import WorthChart, { percent } from './WorthChart';

/** Money › Wallet: what you have, what you are saving for, and what you kept without trying. `live`: see walletLive.js. */
export default function MoneyWallet({ now, today, live }) {
  const { state, setPref, markStep } = useStore();
  const { accounts, ways } = state.money;
  const [open, setOpen] = useState(null); // {} to add an account, { id } for one of yours, { way } for MB WAY and the like
  const [pop, setPop] = useState(null); // { n, amount } while what a wish let go kept you comes up
  const blurs = !!state.prefs?.hideMoney;
  const shown = useMoneyShown();
  const hide = blurs && !shown;
  const onHide = async () => {
    if (hide) {
      if (await showMoney()) showToast('Shown for now', { label: 'Always show', onPress: () => setPref('hideMoney', false) });
      return;
    }
    hideMoney();
    if (blurs) return;
    setPref('hideMoney', true);
    showToast('Blurred here and on the widget');
  };
  // An account says how much is in it, so it asks too.
  const openAccount = async (which) => {
    if (!hide || (await showMoney())) setOpen(which);
  };

  const range = rangeOf(state);
  const split = shares(state.money);

  // A round number in the wallet, once.
  const step = stepReached(state.money);
  useEffect(() => {
    if (!step || hide) return;
    markStep(step);
    celebrate({ key: `step-${step}`, text: `${eur(step)} in your wallet` });
  }, [step, hide, markStep]);

  return (
    <>
      <Total money={state.money} today={today} hide={hide} onHide={onHide} onAdd={() => setOpen({})} />
      {accounts.length || ways.length ? (
        <Card>
          <View style={ui.rowBetween}>
            <Text style={ui.cardTitle}>
              Accounts{hide ? '' : <Text style={styles.range}>{`   ${range.name}`}</Text>}
            </Text>
            <TextLink label="＋ Account" onPress={() => setOpen({})} />
          </View>
          {split.length ? (
            <View style={styles.split} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {split.map((x) => (
                <View key={x.id} style={{ flexGrow: x.part, flexBasis: 0, minWidth: 4, backgroundColor: x.color }} />
              ))}
            </View>
          ) : null}
          {accounts.map((a) => (
            <AccountRow
              key={a.id}
              account={a}
              today={today}
              live={live[a.kind]}
              hide={hide}
              part={split.find((x) => x.id === a.id)?.part}
              change={accountChange(a, today, range.key, now.getTime())}
              onPress={() => openAccount({ id: a.id })}
            />
          ))}
          {ways.filter((w) => appInfo(w.app)).map((w) => (
            <WayRow key={w.app} way={w} info={appInfo(w.app)} money={state.money} month={today.slice(0, 7)} hide={hide} onPress={() => openAccount({ way: w.app })} />
          ))}
        </Card>
      ) : null}
      <Goals today={today} nowMs={now.getTime()} />
      <Wishes today={today} onKept={(amount) => setPop((p) => (amount ? { n: (p?.n || 0) + 1, amount } : null))} />
      <Kept nowMs={now.getTime()} today={today} pop={pop} onPopped={() => setPop(null)} />
      <AccountSheet open={open} live={live} onClose={() => setOpen(null)} />
    </>
  );
}

/** Everything you have, how it moved, and the next round number. */
function Total({ money, today, hide, onHide, onAdd }) {
  if (!money.accounts.length) {
    return (
      <Card>
        <Text style={ui.kicker}>YOUR WALLET</Text>
        <Text style={[ui.line, { fontSize: 16, lineHeight: 23 }]}>See everything you have in one number, and watch it grow.</Text>
        <Text style={ui.small}>Trading 212, Kraken and Tangem update by themselves. In a bank account, Revolut or cash, the spends that leave it come off.</Text>
        <Button label="＋ Add an account" onPress={onAdd} style={{ marginTop: 14 }} />
      </Card>
    );
  }
  const total = walletTotal(money);
  const step = stepFor(total);
  const left = money.accounts.filter((a) => !counts(a));
  return (
    <Card>
      <View style={[ui.rowBetween, { marginVertical: -8 }]}>
        <Text style={ui.kicker}>YOUR WALLET</Text>
        <IconButton icon={hide ? 'eye-outline' : 'eye-off-outline'} label={hide ? 'Show the amounts' : 'Blur the amounts, on the widget too'} size={20} onPress={onHide} />
      </View>
      {hide ? (
        <Pressable onPress={onHide} accessibilityRole="button" accessibilityLabel="Amounts hidden" accessibilityHint="Shows them" style={({ pressed }) => [styles.hidden, pressed && { opacity: 0.6 }]}>
          <Blurred text="€8,888" size={36} />
          <Text style={ui.small}>Tap to show</Text>
        </Pressable>
      ) : (
        <WorthChart money={money} today={today} />
      )}
      {!hide && step.next ? (
        <View style={{ marginTop: 14 }}>
          <ProgressBar value={step.progress} color={colors.gold} height={8} />
          <Text style={ui.small}>
            {eur(step.next - total)} to {eur(step.next)}
          </Text>
        </View>
      ) : null}
      {left.length ? <Text style={ui.small}>Not in the total: {left.map((a) => `${a.name} (${a.demo ? 'practice money' : a.currency})`).join(', ')}.</Text> : null}
    </Card>
  );
}

const FRESH = 3; // days an amount typed by hand goes without saying how old it is

/** `part`: how much of the total it is. `change`: how much it moved in the range of the chart above. */
function AccountRow({ account: a, today, live, hide, part, change, onPress }) {
  const kind = accountInfo(a);
  const amount = amountIn(a, a.value);
  const stale = staleDays(a, today);
  const share = part && !(stale > FRESH) ? `${part < 0.01 ? '<1' : Math.round(part * 100)}%` : null;
  // What a practice account made is the only change it has.
  const moved = change ?? (a.result ? { by: a.result, part: 0 } : null);
  const updated = live?.error ? live.error : live?.busy ? 'Updating…' : (share ?? (stale > 1 ? `Updated ${stale} days ago` : `Updated ${dayName(dayKey(new Date(a.at)), today).replace(/^[TY]/, (c) => c.toLowerCase())}`));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${hide ? 'amount hidden' : amount}, ${updated}${share === updated ? ' of the total' : ''}`}
      style={({ pressed }) => [ui.listRow, { minHeight: 56 }, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.icon, { backgroundColor: `${kind.color}1F` }]}>
        <Ionicons name={kind.icon} size={18} color={kind.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={2}>
          {a.name}
        </Text>
        <Text style={[styles.sub, (live?.error || stale > 14) && { color: colors.fire }]} numberOfLines={2}>
          {updated}
        </Text>
      </View>
      {live?.busy ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      <View style={{ alignItems: 'flex-end' }}>
        {hide ? <Blurred right /> : <Text style={ui.listValue}>{amount}</Text>}
        {moved?.by && !hide ? (
          <Text style={[styles.result, { color: moved.by > 0 ? colors.accent2 : colors.danger }]}>
            {moved.by > 0 ? '+' : '−'}
            {amountIn(a, Math.abs(moved.by))}
            {percent(moved.part)}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

/** An app that moves money, like MB WAY: it has none, so it shows what went and came this month. */
function WayRow({ way, info, money, month, hide, onPress }) {
  const linked = accountOf(money, way.acc);
  const { sent, got } = movedIn(money, way.app, month);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${info.name}, ${linked ? `linked to ${linked.name}` : 'not linked yet'}${hide ? '' : `, ${eur(sent)} sent and ${eur(got)} received this month`}`}
      style={({ pressed }) => [ui.listRow, { minHeight: 56 }, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.icon, { backgroundColor: `${info.color}1F` }]}>
        <Ionicons name="swap-horizontal" size={18} color={info.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{info.name}</Text>
        <Text style={[styles.sub, !linked && { color: colors.fire }]}>{linked ? `Linked to ${linked.name}` : 'Pick its account'}</Text>
      </View>
      {hide ? (
        <Blurred right />
      ) : sent || got ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.result, { color: colors.accent2 }]}>+{eur(got)}</Text>
          <Text style={[styles.result, { color: colors.muted }]}>−{eur(sent)}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const MONTHS = [null, 3, 6, 12];

/** Savings goals: a target, an optional date, and what to put aside each week. */
function Goals({ today, nowMs }) {
  const { state, addGoal, updateGoal, addToGoal, moveKept, deleteGoal } = useStore();
  const goals = state.money.goals;
  const kept = Math.floor(autoSaved(state, nowMs).free);
  const [form, setForm] = useState(null); // { id?, name, target, by, months } while adding or changing one
  const [topUp, setTopUp] = useState(null); // the goal getting a custom amount
  const [pop, setPop] = useState(null); // { id, n, amount } while what you put in one comes up out of it
  const t = form ? parseEuros(form.target, 1, 10000000) : null;
  const ready = !!form?.name.trim() && t != null;

  const save = () => {
    if (!ready) return;
    const by = form.months === 'keep' ? form.by : form.months ? dayKey(addDays(parseDay(today), Math.round(form.months * 30.44))) : null;
    const goal = { name: form.name.trim().slice(0, 30), target: t, by };
    if (form.id) updateGoal(form.id, goal);
    else addGoal(goal);
    setForm(null);
  };
  const add = (g, amount, move = false) => {
    const put = move ? moveKept : addToGoal;
    put(g.id, amount);
    // Taking out more than it has stops at 0, so only what really moved is put back.
    const real = Math.max(amount, -g.saved);
    const undo = () => {
      setPop(null);
      put(g.id, -real);
    };
    if (g.saved < g.target && g.saved + amount >= g.target) celebrate({ key: `goal-${g.id}` }); // the jar says the rest
    else if (amount > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setPop({ id: g.id, n: (pop?.n || 0) + 1, amount });
    }
    showToast(`${eur(Math.abs(real))} ${real < 0 ? 'out of' : 'in'} ${g.name}`, { label: 'Undo', onPress: undo });
  };

  return (
    <Card>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Savings goals</Text>
        {form ? null : <TextLink label="＋ Goal" onPress={() => setForm({ name: '', target: '', months: null })} />}
      </View>
      {!goals.length && !form ? <Text style={ui.small}>A trip, a driving licence, an emergency fund: give it a number.</Text> : null}
      {goals.map((g) => {
        const s = goalStatus(g, today);
        const mine = keptFor(g, kept);
        return (
          <View key={g.id} style={styles.goal}>
            <View style={ui.rowBetween}>
              <Text style={styles.goalName}>
                {s.done ? '✅ ' : '🎯 '}
                {g.name}
              </Text>
              <IconButton
                icon="ellipsis-horizontal"
                label={`More options for ${g.name}`}
                size={18}
                onPress={() =>
                  showActions(g.name, [
                    { label: 'Edit', onPress: () => setForm({ id: g.id, name: g.name, target: String(g.target), by: g.by, months: g.by ? 'keep' : null }) },
                    { label: 'Delete', destructive: true, onPress: () => askDelete('Delete this goal?', `"${g.name}" and its progress are removed.`, 'Delete', () => {
                      deleteGoal(g.id);
                      setForm((f) => (f?.id === g.id ? null : f));
                    }) },
                  ])
                }
              />
            </View>
            <View style={styles.goalRow}>
              <SavingsJar saved={g.saved} target={g.target} />
              <View style={{ flex: 1 }}>
                <View style={{ alignSelf: 'flex-start' }}>
                  <Text style={styles.goalPart}>{s.done ? '100%' : `${Math.min(99, Math.floor((g.saved / g.target) * 100))}%`}</Text>
                  {pop?.id === g.id ? <MoneyPop key={pop.n} amount={pop.amount} step={Math.max(2, pop.amount / 7)} seed={`${g.id}${pop.n}`} onDone={() => setPop(null)} /> : null}
                </View>
                <Text style={ui.small}>
                  {eur(g.saved)} of {eur(g.target)}
                </Text>
                {s.done ? null : (
                  <Text style={[ui.small, { marginTop: 0 }]}>
                    {s.late
                      ? `The date passed, ${eur(s.left)} to go`
                      : s.perWeek != null
                        ? `${eur(Math.ceil(s.perWeek))} a week until ${shortDate(g.by)}`
                        : `${eur(s.left)} to go`}
                  </Text>
                )}
              </View>
            </View>
            {!s.done ? (
              <View style={[ui.chips, { marginTop: 4, gap: 6 }]}>
                {kept >= 1 ? <Chip label={`+${eur(mine)} kept`} a11y={`Move ${eur(mine)} of what you kept to ${g.name}`} color={colors.accent2} onPress={() => add(g, mine, true)} /> : null}
                {[10, 50].map((v) => (
                  <Chip key={v} label={`+${eur(v)}`} a11y={`Add ${v} euros to ${g.name}`} onPress={() => add(g, v)} />
                ))}
                <Chip label="Other" a11y={`Add another amount to ${g.name}`} onPress={() => setTopUp(g)} />
              </View>
            ) : form || goals.some((x) => !goalStatus(x, today).done) ? null : (
              // A party and then nothing is how a good habit ends.
              <View style={[ui.chips, { marginTop: 4 }]}>
                <Chip label="What is the next one?" color={colors.accent2} onPress={() => setForm({ name: '', target: '', months: null })} />
              </View>
            )}
          </View>
        );
      })}
      {form ? (
        <View style={{ marginTop: 6 }}>
          <TextInput
            value={form.name}
            onChangeText={(name) => setForm((f) => ({ ...f, name }))}
            placeholder="What for? (e.g. Driving licence)"
            placeholderTextColor={colors.muted}
            maxLength={30}
            accessibilityLabel="Goal name"
            style={ui.input}
          />
          <TextInput
            value={form.target}
            onChangeText={(target) => setForm((f) => ({ ...f, target }))}
            placeholder="€ target"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            accessibilityLabel="Target in euros"
            style={ui.input}
          />
          <Text style={ui.small}>By when? (optional)</Text>
          <View style={ui.chips}>
            {(form.by ? ['keep', ...MONTHS] : MONTHS).map((mo) => (
              <Chip
                key={String(mo)}
                role="radio"
                on={form.months === mo}
                label={mo === 'keep' ? shortDate(form.by) : mo ? `${mo} months` : 'No date'}
                onPress={() => setForm((f) => ({ ...f, months: mo }))}
              />
            ))}
          </View>
          <View style={ui.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setForm(null)} style={{ flex: 1 }} />
            <Button label={form.id ? 'Save' : 'Add goal'} onPress={save} disabled={!ready} style={{ flex: 1 }} />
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
          const v = parseEuros(text, -10000000, 10000000);
          if (topUp && v) add(topUp, v);
        }}
        onClose={() => setTopUp(null)}
      />
    </Card>
  );
}

/** Want something? Wait 30 days. Skipping it counts as money kept: `onKept` gets how much, or 0 when it is undone. */
function Wishes({ today, onKept }) {
  const { state, addWish, resolveWish, reopenWish, deleteWish } = useStore();
  const wishes = state.money.wishes.filter((w) => !w.done);
  const [form, setForm] = useState(null); // { name, price } while adding one
  const p = form ? parseEuros(form.price, 0.01, 1000000) : null;
  const ready = !!form?.name.trim() && p != null;

  const save = () => {
    if (!ready) return;
    addWish({ name: form.name.trim().slice(0, 30), price: p }, today);
    setForm(null);
  };
  const undo = (w) => ({
    label: 'Undo',
    onPress: () => {
      onKept(0);
      reopenWish(w.id);
    },
  });
  const buy = (w) => {
    resolveWish(w.id, 'bought', today);
    showToast(`${w.name} · ${eur(w.price)} logged`, undo(w));
  };
  const skip = (w) => {
    resolveWish(w.id, 'skipped', today);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onKept(w.price);
    showToast(`${w.name} is off the list`, undo(w));
  };

  return (
    <Card>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Wish list · {WISH_WAIT}-day rule</Text>
        {form ? null : <TextLink label="＋ Wish" onPress={() => setForm({ name: '', price: '' })} />}
      </View>
      {!wishes.length && !form ? <Text style={ui.small}>Want something? Write it here and wait {WISH_WAIT} days before buying.</Text> : null}
      {wishes.map((w) => {
        const s = wishStatus(w, today);
        return (
          <View key={w.id} style={styles.goal}>
            <View style={ui.rowBetween}>
              <Text style={styles.goalName}>
                {s.ready ? '✨ ' : '⏳ '}
                {w.name} · {eur(w.price)}
              </Text>
              <IconButton
                icon="trash-outline"
                label={`Remove ${w.name}`}
                size={18}
                onPress={() => askDelete('Remove this wish?', `"${w.name}" leaves the list without counting as money kept.`, 'Remove', () => deleteWish(w.id))}
              />
            </View>
            {s.ready ? null : <ProgressBar value={1 - s.wait / WISH_WAIT} color={colors.gold} height={6} />}
            <Text style={ui.small}>{s.ready ? `${WISH_WAIT} days passed. Still want it?` : `Wait ${s.wait} more day${s.wait === 1 ? '' : 's'} (until ${shortDate(s.readyOn)})`}</Text>
            <View style={[ui.chips, { marginTop: 4 }]}>
              {s.ready ? <Chip label="🛍️ Bought it" a11y={`Bought ${w.name}`} onPress={() => buy(w)} /> : null}
              <Chip label={`👋 Don't need it (+${eur(w.price)} kept)`} a11y={`Don't need ${w.name}`} color={colors.accent2} onPress={() => skip(w)} />
            </View>
          </View>
        );
      })}
      {form ? (
        <View style={{ marginTop: 6 }}>
          <TextInput
            value={form.name}
            onChangeText={(name) => setForm((f) => ({ ...f, name }))}
            placeholder="What is it?"
            placeholderTextColor={colors.muted}
            maxLength={30}
            accessibilityLabel="Wish name"
            style={ui.input}
          />
          <TextInput
            value={form.price}
            onChangeText={(price) => setForm((f) => ({ ...f, price }))}
            placeholder="€ price"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            accessibilityLabel="Price in euros"
            style={ui.input}
          />
          <View style={ui.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setForm(null)} style={{ flex: 1 }} />
            <Button label="Start waiting" onPress={save} disabled={!ready} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** Money kept without effort: quit trackers and skipped wishes. `pop`: what just came in, up out of the total. */
function Kept({ nowMs, today, pop, onPopped }) {
  const { state } = useStore();
  const kept = autoSaved(state, nowMs);
  if (!kept.total) return null;
  const moved = Math.min(kept.total, state.money.movedKept || 0);
  // What it paid for, the latest ones by name.
  const all = state.money.treats || [];
  const spent = all.reduce((n, t) => n + t.amount, 0);
  const treats = all.slice(-3).reverse();
  return (
    <Card>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Kept without trying</Text>
        {kept.total ? (
          <View>
            <Text style={[ui.listValue, { color: colors.accent2 }]}>{eur(kept.total)}</Text>
            {pop ? (
              <View style={styles.pop} pointerEvents="none">
                <MoneyPop key={pop.n} amount={pop.amount} step={pop.amount / 7} big seed={`kept${pop.n}`} onDone={onPopped} />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      {kept.quits.map((q) => (
        <View key={q.name} style={ui.listRow}>
          <Text style={ui.listText}>🛡️ Not spent on {q.name.toLowerCase()}</Text>
          <Text style={ui.listValue}>{eur(q.saved)}</Text>
        </View>
      ))}
      {kept.wishes ? (
        <View style={ui.listRow}>
          <Text style={ui.listText}>
            👋 {kept.skippedCount} wish{kept.skippedCount === 1 ? '' : 'es'} you let go
          </Text>
          <Text style={ui.listValue}>{eur(kept.wishes)}</Text>
        </View>
      ) : null}
      {treats.map((t) => (
        <View key={t.id} style={ui.listRow}>
          <Text style={ui.listText}>
            🎁 {t.name} · {dayName(t.day, today)}
          </Text>
          <Text style={ui.listValue}>−{eur(t.amount)}</Text>
        </View>
      ))}
      {moved > spent ? <Text style={ui.small}>{eur(moved - spent)} of it already went to your goals.</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hidden: { alignSelf: 'flex-start', minHeight: MIN_TAP, marginTop: 6 },
  // The total sits at the edge of the screen: what comes up out of it leans in.
  pop: { ...StyleSheet.absoluteFill, left: -80 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  range: { color: colors.muted, fontSize: 13, fontWeight: '400' },
  split: { flexDirection: 'row', gap: 2, height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 10, marginBottom: 4 },
  result: { fontSize: 12, marginTop: 2, fontWeight: '600', ...num },
  goal: { marginTop: 12, gap: 6 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  goalPart: { color: colors.text, fontSize: 26, ...numBold },
  goalName: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1, minHeight: MIN_TAP / 2 },
});
