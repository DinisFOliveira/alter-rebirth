import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, KEYBOARD_DONE } from './components';
import { eur, goalStatus, parseEuros, wishStatus } from './money';
import MoneyPop from './MoneyPop';
import { Chip, moneyStyles as ui } from './moneyUi';
import { celebrate } from './Party';
import { asksKept, keptBuys, keptOf } from './quitRules';
import { useStore } from './store';
import { colors, num, numBold } from './theme';
import { showToast } from './toast';

/**
 * What a quit kept you, and what to do with it: put it in a goal, get something from the wish list, treat yourself, or
 * keep it, and then it comes up in gold. It asks once in a while (asksKept), and is one tap away the rest of the time.
 */
export default function KeptMoney({ quit, at, today }) {
  const { state, moveKept, spendKept, keepKept } = useStore();
  const kept = keptOf(state, quit, at);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null); // { name, price } of something else
  const [pop, setPop] = useState(null); // { n, amount } while it comes up
  const { goals, wishes } = state.money;
  const asks = asksKept(quit, kept);
  const choosing = kept.free >= 1 && (open || asks);
  const price = form ? parseEuros(form.price, 0.01, 1000000) : null;
  const ready = !!form?.name.trim() && price != null && price <= kept.free;
  const buys = keptBuys(wishes, kept.free);

  const close = () => {
    setOpen(false);
    setForm(null);
  };
  const toGoal = (g) => {
    const amount = Math.min(kept.free, Math.max(0, Math.round((g.target - g.saved) * 100) / 100));
    moveKept(g.id, amount, quit.id);
    close();
    if (g.saved + amount >= g.target) celebrate({ key: `goal-${g.id}`, emoji: '🎯', title: `${g.name}: done!`, sub: `${eur(g.target)} saved. That was all you.` });
    showToast(`+${eur(amount)} · ${g.name}`, { label: 'Undo', onPress: () => moveKept(g.id, -amount, quit.id) });
  };
  const spend = (name, amount, wish) => {
    const undo = spendKept({ name, amount, wish, quitId: quit.id, day: today });
    close();
    showToast(`🎁 ${name} · ${eur(amount)}, already paid for`, { label: 'Undo', onPress: undo });
  };
  const keep = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    keepKept(quit.id, kept.free);
    setPop({ n: (pop?.n || 0) + 1, amount: kept.free });
    close();
  };

  return (
    <View style={styles.box}>
      <View style={ui.rowBetween}>
        <View>
          <Text style={styles.sum}>
            {eur(kept.free)}
            <Text style={styles.kept}> kept</Text>
          </Text>
          {pop ? <MoneyPop key={pop.n} amount={pop.amount} step={Math.max(quit.perDay || 1, pop.amount / 7)} big seed={`${quit.id}${pop.n}`} onDone={() => setPop(null)} /> : null}
        </View>
        <Text style={styles.side}>
          {[quit.perDay ? `+${eur(quit.perDay)} a day` : null, kept.used ? `${eur(kept.total)} in all` : null].filter(Boolean).join('\n')}
        </Text>
      </View>
      {choosing && !form ? (
        <>
          <Text style={styles.ask}>Spend it on something?</Text>
          <View style={[ui.chips, { marginTop: 8 }]}>
            {goals
              .filter((g) => !goalStatus(g, today).done)
              .map((g) => (
                <Chip key={g.id} label={`🎯 ${g.name}`} a11y={`Put it in ${g.name}`} onPress={() => toGoal(g)} />
              ))}
            {wishes
              .filter((w) => !w.done && w.price <= kept.free && wishStatus(w, today).ready)
              .map((w) => (
                <Chip key={w.id} label={`✨ ${w.name} · ${eur(w.price)}`} onPress={() => spend(w.name, w.price, w.id)} />
              ))}
            <Chip label="🎁 Something else" onPress={() => setForm({ name: '', price: '' })} />
            <Chip label="No, keep it" color={colors.gold} onPress={keep} />
          </View>
        </>
      ) : null}
      {form ? (
        <View>
          <TextInput value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="What is it? (e.g. Cinema)" placeholderTextColor={colors.muted} maxLength={30} accessibilityLabel="What you spend it on" style={ui.input} />
          <TextInput value={form.price} onChangeText={(text) => setForm((f) => ({ ...f, price: text }))} placeholder={`€, up to ${eur(kept.free)}`} placeholderTextColor={colors.muted} keyboardType="decimal-pad" inputAccessoryViewID={KEYBOARD_DONE} accessibilityLabel="How much, in euros" style={ui.input} />
          <View style={ui.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setForm(null)} style={{ flex: 1 }} />
            <Button label="Treat myself" onPress={() => spend(form.name.trim().slice(0, 30), price)} disabled={!ready} style={{ flex: 1 }} />
          </View>
          <Text style={ui.small}>Paid with what you kept, so it leaves your budget alone.</Text>
        </View>
      ) : null}
      {!choosing && kept.free >= 1 ? (
        <View style={styles.foot}>
          <Chip label="Spend it" a11y={`Spend the ${eur(kept.free)} you kept`} onPress={() => setOpen(true)} />
          {buys?.left ? (
            <Text style={[ui.small, { flex: 1, marginTop: 0 }]}>
              {eur(buys.left)} more and it pays for {buys.name}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 18, padding: 16, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  sum: { color: colors.gold, fontSize: 34, lineHeight: 40, ...numBold },
  kept: { color: colors.muted, fontSize: 17 },
  side: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'right', flexShrink: 1, ...num },
  ask: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 12 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
});
