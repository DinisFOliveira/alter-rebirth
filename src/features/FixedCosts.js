import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Button, Card, IconButton, KEYBOARD_DONE } from './components';
import { daysBetween } from './dates';
import { WEEKDAYS, everyOf, nextTwo, weekdayOf } from './costDays';
import { MONTHS, eur, nextCharges, parseEuros, subsTotals } from './money';
import { askDelete, moneyStyles as ui, TextLink } from './moneyUi';
import { shortDate } from './plan';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

const when = (s) => (s.inDays === 0 ? 'today' : s.inDays === 1 ? 'tomorrow' : s.inDays <= 7 ? `in ${s.inDays} days` : shortDate(s.next));
/** "Every Friday · in 3 days"; by the month, only the day: that's what most are. */
const rhythm = (s) => (s.weeks === 1 ? `Every ${WEEKDAYS[weekdayOf(s.from)]} · ` : everyOf(s) === 'month' ? '' : `Every ${everyOf(s)} · `) + when(s);

const EVERY = [['week', 'Week'], ['2 weeks', '2 weeks'], ['month', 'Month'], ['year', 'Year']];
const DAYS = WEEKDAYS.map((name, i) => [i, name[0], name]);
const YEAR = MONTHS.map((name, i) => [i + 1, name.slice(0, 3), name]);

/** One of a few, side by side. options: [[key, label, spoken label]] */
function Pick({ label, options, value, onChange }) {
  return (
    <View style={styles.pick} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([key, text, a11y]) => (
        <Pressable
          key={key}
          onPress={() => onChange(key)}
          accessibilityRole="radio"
          accessibilityLabel={a11y || text}
          aria-checked={value === key}
          style={({ pressed }) => [styles.option, value === key && styles.optionOn, pressed && { opacity: 0.6 }]}
        >
          <Text style={[styles.optionText, value === key && { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {text}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const EMPTY = { name: '', amount: '', every: 'month', day: '', month: null, weekday: null, next: null };

/** What the form starts with when you change one. */
function formOf(s, today) {
  const weekday = s.weeks ? weekdayOf(s.from) : null;
  return {
    ...EMPTY,
    id: s.id,
    name: s.name,
    amount: String(s.amount),
    every: everyOf(s),
    day: s.weeks ? '' : String(s.dayOfMonth),
    month: s.month || null,
    weekday,
    next: s.weeks === 2 ? nextTwo(weekday, today).find((day) => daysBetween(day, s.next) % 14 === 0) : null,
  };
}

/** When the form says it is charged, as costDays.js wants it; null while something is missing. */
function whenOf({ every, day, month, weekday, next }, today) {
  if (every === 'week') return weekday == null ? null : { weeks: 1, from: nextTwo(weekday, today)[0] };
  if (every === '2 weeks') return next ? { weeks: 2, from: next } : null;
  const d = parseEuros(day, 1, 31);
  if (d == null || (every === 'year' && !month)) return null;
  return { dayOfMonth: Math.round(d), ...(every === 'year' ? { month } : {}) };
}

/** Fixed costs: counted in every total on their day, with a heads-up the evening before. */
export default function FixedCosts({ today }) {
  const { state, addSub, updateSub, deleteSub } = useStore();
  const subs = nextCharges(state, today);
  const totals = subsTotals(state);
  const [form, setForm] = useState(null); // while adding or changing one
  const amount = form ? parseEuros(form.amount, 0.01, 100000) : null;
  const charged = form ? whenOf(form, today) : null;
  const ready = !!form?.name.trim() && amount != null && !!charged;
  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v }));
  const weekly = form?.every === 'week' || form?.every === '2 weeks';

  const save = () => {
    if (!ready) return;
    const sub = { name: form.name.trim().slice(0, 30), amount, ...charged };
    if (form.id) updateSub(form.id, sub, today);
    else addSub(sub, today);
    setForm(null);
  };

  return (
    <Card>
      <View style={ui.rowBetween}>
        <Text style={ui.cardTitle}>Subscriptions & fixed costs</Text>
        {form ? null : <TextLink label="＋ Add" a11y="Add a subscription" onPress={() => setForm(EMPTY)} />}
      </View>
      {subs.length ? (
        <Text style={ui.line}>
          {totals.average ? 'About ' : ''}
          {eur(totals.monthly)} a month · <Text style={{ color: colors.fire }}>{eur(totals.yearly)} a year</Text>
        </Text>
      ) : null}
      {subs.map((s) => (
        <View key={s.id} style={ui.listRow}>
          <Pressable
            onPress={() => setForm(formOf(s, today))}
            accessibilityRole="button"
            accessibilityLabel={`${s.name}, ${eur(s.amount)}, ${rhythm(s)}`}
            accessibilityHint="Change it"
            style={({ pressed }) => [styles.sub, pressed && { opacity: 0.6 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.subName}>{s.name}</Text>
              <Text style={[styles.subWhen, s.inDays <= 2 && { color: colors.fire }]}>{rhythm(s)}</Text>
            </View>
            <Text style={ui.listValue}>{eur(s.amount)}</Text>
          </Pressable>
          <IconButton
            icon="trash-outline"
            label={`Cancel ${s.name}`}
            size={18}
            onPress={() => askDelete('Cancelled it?', `"${s.name}" stops counting from tomorrow. Past charges stay in your history.`, 'Yes, cancelled', () => {
              deleteSub(s.id, today);
              // Its form may be open below: saved from there it would come back.
              setForm((f) => (f?.id === s.id ? null : f));
            })}
          />
        </View>
      ))}
      {form ? (
        <View style={{ marginTop: 6 }}>
          <TextInput value={form.name} onChangeText={set('name')} placeholder="Name (e.g. Spotify)" placeholderTextColor={colors.muted} maxLength={30} accessibilityLabel="Subscription name" style={ui.input} />
          <Pick label="How often it is paid" options={EVERY} value={form.every} onChange={set('every')} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput
              value={form.amount}
              onChangeText={set('amount')}
              placeholder={weekly ? '€ each time' : `€ a ${form.every}`}
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              inputAccessoryViewID={KEYBOARD_DONE}
              accessibilityLabel={weekly ? 'Euros each time' : `Cost per ${form.every} in euros`}
              style={[ui.input, { flex: 1 }]}
            />
            {weekly ? null : (
              <TextInput
                value={form.day}
                onChangeText={set('day')}
                placeholder="Day (1–31)"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel="Day of the month it is charged"
                style={[ui.input, { flex: 1 }]}
              />
            )}
          </View>
          {weekly ? <Pick label="Day of the week it is paid" options={DAYS} value={form.weekday} onChange={(weekday) => setForm((f) => ({ ...f, weekday, next: null }))} /> : null}
          {form.every === '2 weeks' && form.weekday != null ? (
            <>
              <Text style={ui.line}>Which {WEEKDAYS[form.weekday]} is next?</Text>
              <Pick label={`The next ${WEEKDAYS[form.weekday]} it is paid`} options={nextTwo(form.weekday, today).map((day) => [day, day === today ? 'Today' : shortDate(day)])} value={form.next} onChange={set('next')} />
            </>
          ) : null}
          {form.every === 'year' ? [YEAR.slice(0, 6), YEAR.slice(6)].map((half) => <Pick key={half[0][0]} label="Month it is charged" options={half} value={form.month} onChange={set('month')} />) : null}
          <View style={ui.formBtns}>
            <Button label="Cancel" outline color={colors.muted} onPress={() => setForm(null)} style={{ flex: 1 }} />
            <Button label={form.id ? 'Save' : 'Add'} onPress={save} disabled={!ready} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  sub: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 6 },
  subName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  subWhen: { color: colors.muted, fontSize: 12, marginTop: 1 },
  pick: { flexDirection: 'row', gap: 6, marginTop: 10 },
  option: { flex: 1, minHeight: MIN_TAP, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, backgroundColor: colors.cardAlt },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  optionText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
}));
