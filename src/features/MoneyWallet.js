import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KEY_FRESH } from './accountKey';
import AccountSheet from './AccountSheet';
import { Button, Card, IconButton, KEYBOARD_DONE, ProgressBar, PromptModal, showActions } from './components';
import { checkWallet, CRYPTO_FRESH } from './crypto';
import { addDays, dayKey, parseDay } from './dates';
import { refreshKraken } from './kraken';
import { costPerWorkout } from './life';
import { WISH_WAIT, autoSaved, eur, goalStatus, parseEuros, wishStatus } from './money';
import { askDelete, Chip, dayName, moneyStyles as ui, TextLink } from './moneyUi';
import { celebrate } from './Party';
import { shortDate } from './plan';
import { useStore } from './store';
import { refreshT212 } from './t212';
import { colors, MIN_TAP, num, numBold } from './theme';
import SavingsJar from './SavingsJar';
import { showToast } from './toast';
import { amountIn, counts, kindInfo, staleDays, stepFor, stepReached, walletTotal, worthChange } from './wallet';
import WorthChart from './WorthChart';

/**
 * An account that updates itself, when you open the page or come back to the app: how the last time went and
 * refresh() to do it now. `at`: when its numbers are from. `load` may return a note about what didn't come.
 */
function useLive(at, fresh, load) {
  const [last, setLast] = useState(/** @type {{ busy: boolean, error: string | null, code?: string, at?: number, note?: string | null }} */ ({ busy: false, error: null }));
  const refresh = async () => {
    setLast({ busy: true, error: null });
    try {
      setLast({ busy: false, error: null, note: await load() });
    } catch (e) {
      setLast({ busy: false, error: e.message, code: e.code, at });
    }
  };
  useEffect(() => {
    if (!at) return undefined;
    const check = () => Date.now() - at > fresh && refresh();
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  // What went wrong is old news once there are newer numbers, like after connecting again with a new key.
  return { ...(last.error && last.at !== at ? { busy: last.busy, error: null } : last), refresh };
}

/** Money › Wallet: what you have, what you are saving for, and what you kept without trying. */
export default function MoneyWallet({ now, today }) {
  const { state, syncKeyed, syncCoins, markStep } = useStore();
  const { accounts } = state.money;
  const [open, setOpen] = useState(null); // {} to add an account, { id } for one of yours
  const tangem = accounts.find((a) => a.kind === 'tangem');
  // Made-up ones (see demo.js) have no key to ask with.
  const since = (kind) => accounts.find((a) => a.kind === kind && !a.sample)?.at;
  const live = {
    t212: useLive(since('t212'), KEY_FRESH, async () => syncKeyed('t212', await refreshT212())),
    kraken: useLive(since('kraken'), KEY_FRESH, async () => syncKeyed('kraken', await refreshKraken())),
    tangem: useLive(tangem?.at, CRYPTO_FRESH, async () => {
      const now = await checkWallet(tangem);
      syncCoins(now);
      return now.missed.length ? `No answer about ${now.missed.join(', ')}: that part is from before.` : null;
    }),
  };

  // A round number in the wallet, once.
  const step = stepReached(state.money);
  useEffect(() => {
    if (!step) return;
    markStep(step);
    celebrate({ key: `step-${step}`, emoji: '💰', title: `${eur(step)} in your wallet`, sub: 'You built that. Keep going.' });
  }, [step, markStep]);

  return (
    <>
      <Total money={state.money} today={today} onAdd={() => setOpen({})} />
      {accounts.length ? (
        <Card>
          <View style={ui.rowBetween}>
            <Text style={ui.cardTitle}>Accounts</Text>
            <TextLink label="＋ Account" onPress={() => setOpen({})} />
          </View>
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} today={today} live={live[a.kind]} onPress={() => setOpen({ id: a.id })} />
          ))}
        </Card>
      ) : null}
      <Goals today={today} nowMs={now.getTime()} />
      <Wishes today={today} />
      <Kept nowMs={now.getTime()} today={today} />
      <AccountSheet open={open} live={live} onClose={() => setOpen(null)} />
    </>
  );
}

/** Everything you have, how it moved, and the next round number. */
function Total({ money, today, onAdd }) {
  if (!money.accounts.length) {
    return (
      <Card>
        <Text style={ui.kicker}>YOUR WALLET</Text>
        <Text style={[ui.line, { fontSize: 16, lineHeight: 23 }]}>See everything you have in one number, and watch it grow.</Text>
        <Text style={ui.small}>Trading 212, Kraken and Tangem update by themselves. A bank account, Revolut or cash you update when you like.</Text>
        <Button label="＋ Add an account" onPress={onAdd} style={{ marginTop: 14 }} />
      </Card>
    );
  }
  const total = walletTotal(money);
  const change = worthChange(money, today);
  const step = stepFor(total);
  const left = money.accounts.filter((a) => !counts(a));
  return (
    <Card>
      <Text style={ui.kicker}>YOUR WALLET</Text>
      <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${eur(total)} in total`}>
        {eur(total)}
      </Text>
      {change && change.by !== 0 ? (
        <Text style={[ui.line, { color: change.by > 0 ? colors.accent2 : colors.text, marginTop: 2 }]}>
          {change.by > 0 ? '↑' : '↓'} {eur(Math.abs(change.by))} since {shortDate(change.since)}
        </Text>
      ) : null}
      <WorthChart money={money} today={today} />
      {step.next ? (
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

function AccountRow({ account: a, today, live, onPress }) {
  const kind = kindInfo(a.kind);
  const stale = staleDays(a, today);
  const updated = live?.error ? live.error : live?.busy ? 'Updating…' : stale === 0 ? 'Updated today' : stale != null ? `Updated ${stale} day${stale === 1 ? '' : 's'} ago` : dayName(dayKey(new Date(a.at)), today);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${amountIn(a, a.value)}, ${updated}`}
      style={({ pressed }) => [ui.listRow, { minHeight: 56 }, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.icon, { backgroundColor: `${kind.color}1F` }]}>
        <Ionicons name={kind.icon} size={18} color={kind.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {a.name}
        </Text>
        <Text style={[styles.sub, (live?.error || stale > 14) && { color: colors.fire }]} numberOfLines={2}>
          {updated}
        </Text>
      </View>
      {live?.busy ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={ui.listValue}>{amountIn(a, a.value)}</Text>
        {a.result ? (
          <Text style={[styles.result, { color: a.result > 0 ? colors.accent2 : colors.danger }]}>
            {a.result > 0 ? '+' : ''}
            {amountIn(a, a.result)}
          </Text>
        ) : null}
      </View>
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
    const undo = { label: 'Undo', onPress: () => put(g.id, -Math.max(amount, -g.saved)) };
    if (g.saved < g.target && g.saved + amount >= g.target) {
      celebrate({ key: `goal-${g.id}`, emoji: '🎯', title: `${g.name}: done!`, sub: `${eur(g.target)} saved. That was all you.` });
      showToast(`+${eur(amount)} · ${g.name}`, undo);
    } else showToast(`${amount > 0 ? '+' : ''}${eur(amount)} · ${g.name}`, undo);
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
                    { label: 'Delete', destructive: true, onPress: () => askDelete('Delete this goal?', `"${g.name}" and its progress are removed.`, 'Delete', () => deleteGoal(g.id)) },
                  ])
                }
              />
            </View>
            <View style={styles.goalRow}>
              <SavingsJar saved={g.saved} target={g.target} />
              <View style={{ flex: 1 }}>
                <Text style={styles.goalPart}>{s.done ? '100%' : `${Math.min(99, Math.floor((g.saved / g.target) * 100))}%`}</Text>
                <Text style={ui.small}>
                  {eur(g.saved)} of {eur(g.target)}
                  {s.done
                    ? ' · done!'
                    : s.late
                      ? ` · the date passed, ${eur(s.left)} to go`
                      : s.perWeek != null
                        ? ` · ${eur(Math.ceil(s.perWeek))} a week until ${shortDate(g.by)}`
                        : ` · ${eur(s.left)} to go`}
                </Text>
              </View>
            </View>
            {!s.done ? (
              <View style={[ui.chips, { marginTop: 4 }]}>
                {kept >= 1 ? <Chip label={`Move the ${eur(kept)} you kept`} color={colors.accent2} onPress={() => add(g, kept, true)} /> : null}
                {[10, 50].map((v) => (
                  <Chip key={v} label={`+${eur(v)}`} a11y={`Add ${v} euros to ${g.name}`} onPress={() => add(g, v)} />
                ))}
                <Chip label="+ other" a11y={`Add another amount to ${g.name}`} onPress={() => setTopUp(g)} />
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

/** Want something? Wait 30 days. Skipping it counts as money kept. */
function Wishes({ today }) {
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
  const undo = (w) => ({ label: 'Undo', onPress: () => reopenWish(w.id) });
  const buy = (w) => {
    resolveWish(w.id, 'bought', today);
    showToast(`🛍️ ${w.name} · ${eur(w.price)} logged`, undo(w));
  };
  const skip = (w) => {
    resolveWish(w.id, 'skipped', today);
    showToast(`👋 ${w.name} is off the list`, undo(w));
    celebrate({ key: `wish-${w.id}`, emoji: '👋', title: `${eur(w.price)} kept`, sub: `You didn't need "${w.name}".` });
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

/** Money kept without effort: quit trackers, skipped wishes, and the gym's cost per workout. */
function Kept({ nowMs, today }) {
  const { state } = useStore();
  const kept = autoSaved(state, nowMs);
  const gym = costPerWorkout(state, today);
  if (!kept.total && !gym) return null;
  const moved = Math.min(kept.total, state.money.movedKept || 0);
  return (
    <Card>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Kept without trying</Text>
        {kept.total ? <Text style={[ui.listValue, { color: colors.accent2 }]}>{eur(kept.total)}</Text> : null}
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
      {moved ? <Text style={ui.small}>{eur(moved)} of it already went to your goals.</Text> : null}
      {gym ? (
        <Text style={ui.small}>
          🏋️ Gym {eur(gym.fee)} a month{gym.each != null ? ` · ${eur(gym.each)} per workout so far (${gym.workouts})` : ' · no workouts yet this month'}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  total: { color: colors.text, fontSize: 44, marginTop: 2, ...numBold },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  result: { fontSize: 12, fontWeight: '600', ...num },
  goal: { marginTop: 12, gap: 6 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  goalPart: { color: colors.text, fontSize: 26, ...numBold },
  goalName: { color: colors.text, fontSize: 15, fontWeight: '600', flex: 1, minHeight: MIN_TAP / 2 },
});
