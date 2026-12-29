import React, { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, PageSheet } from './components';
import { dayKey } from './dates';
import GotRow from './GotRow';
import { catInfo, dayAllowance, daySummary, eur, monthName, shiftMonth, spendDays } from './money';
import { dayName, moneyStyles, TextLink } from './moneyUi';
import { TabContext } from './nav';
import { accountOf } from './payFrom';
import { useNow } from './now';
import { SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, MIN_TAP, numBold } from './theme';

/**
 * What you spent, one row each; tap one to change it. `view` picks which: { day } a day, { cat } a
 * category, {} everything, the last two a month at a time. null keeps it closed.
 */
export default function SpendsSheet({ view, onClose }) {
  return (
    <PageSheet visible={!!view} onClose={onClose} half={view?.day ? 0.6 : false}>
      {view ? <SpendsBody {...view} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function SpendsBody({ day, cat, onClose }) {
  const { state, setNoSpend } = useStore();
  const openTab = useContext(TabContext);
  const today = dayKey(useNow());
  const [month, setMonth] = useState((day || today).slice(0, 7));
  const all = spendDays(state, today, { month, cat });
  // What you received is there too, on days with nothing spent as well, but never inside a category.
  const got = cat ? [] : (state.money.got || []).filter((e) => (day ? e.day === day : e.day.startsWith(month) && e.day <= today));
  const quiet = [...new Set(got.map((e) => e.day))].filter((d) => !all.some((x) => x.day === d)).map((d) => ({ day: d, total: 0, items: [] }));
  const days = [...all.filter((d) => !day || d.day === day), ...quiet].sort((a, b) => (a.day < b.day ? 1 : -1));
  const back = got.reduce((n, e) => (e.back ? n + e.amount : n), 0);
  const total = days.reduce((n, d) => n + d.total, 0);
  // Today has what its card says, also after days you forgot to log.
  const allowance = !day ? null : day === today ? daySummary(state, day).allowance : dayAllowance(state, day);
  // What a day has is after the fixed costs, so they aren't measured against it.
  const fixed = (day && days[0]?.items.reduce((n, e) => (e.cat === 'subs' ? n + e.amount : n), 0)) || 0;
  const c = cat ? catInfo(cat) : null;
  const claimed = !!state.money.noSpend?.[day];
  const logged = days[0]?.items.some((e) => e.cat !== 'subs');

  return (
    <SheetScroll
      header={<SheetTitle onClose={onClose}>{day ? dayName(day, today) : c ? `${c.emoji} ${c.label}` : 'All spends'}</SheetTitle>}
      headerStyle={{ backgroundColor: colors.bg }}
      contentStyle={styles.body}
    >
      {day ? null : (
        <View style={styles.month}>
          <Arrow icon="chevron-back" label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
          <Text style={styles.monthName}>
            {monthName(`${month}-01`)} {month.slice(0, 4)}
          </Text>
          <Arrow icon="chevron-forward" label="Next month" disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
        </View>
      )}
      <Text style={styles.total}>{eur(total)}</Text>
      {back ? <Text style={styles.sub}>{total ? `${eur(back)} of it was paid back` : `${eur(back)} was paid back to you`}</Text> : null}
      {allowance != null ? (
        <Text style={styles.sub}>
          {allowance > 0
            ? `${fixed ? `${eur(total - fixed)} ` : ''}of ${eur(allowance)} ${day === today ? 'today has' : 'that day had'}`
            : day === today
              ? 'The month has nothing left'
              : 'The month had nothing left that day'}
          {fixed ? `, plus ${eur(fixed)} of fixed costs` : ''}
        </Text>
      ) : null}

      {days.map((d) => (
        <View key={d.day} style={{ marginTop: 14 }}>
          {day ? null : (
            <View style={moneyStyles.rowBetween}>
              <Text style={styles.dayName}>{dayName(d.day, today)}</Text>
              <Text style={styles.dayTotal}>{eur(d.total)}</Text>
            </View>
          )}
          {d.items.map((e) => (
            <SpendRow key={e.id || `${e.name}${e.day}`} e={e} within={cat} onPress={() => openTab?.('spend', { entry: e })} />
          ))}
          {got
            .filter((e) => e.day === d.day)
            .map((e) => (
              <GotRow key={e.id} e={e} onPress={() => openTab?.('got', { entry: e })} />
            ))}
        </View>
      ))}
      {!days.length ? <Text style={[styles.sub, { marginTop: 18 }]}>{claimed ? '★ A no-spend day' : 'Nothing logged here.'}</Text> : null}

      {day ? (
        <View style={{ marginTop: 18, gap: 4 }}>
          <Button label="＋ Add a spend" onPress={() => openTab?.('spend', { day })} />
          {!logged ? (
            <View style={{ alignItems: 'center' }}>
              <TextLink label={claimed ? 'Undo the no-spend day' : day === today ? 'Nothing today ✓' : 'I spent nothing that day ✓'} onPress={() => setNoSpend(day, !claimed)} />
            </View>
          ) : null}
        </View>
      ) : null}
    </SheetScroll>
  );
}

/** One spend. A subscription's charge is worked out, so there is nothing to change on it here. `within`: the category the page is about. */
function SpendRow({ e, within, onPress }) {
  const { state } = useStore();
  const c = catInfo(e.cat);
  const fixed = e.cat === 'subs';
  const name = e.name || e.note || c.label;
  const sub = [name !== c.label && !within ? c.label : null, { pay: 'Apple Pay', watch: 'Apple Watch', mbway: 'MB WAY' }[e.src], accountOf(state.money, e.acc)?.name].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      disabled={fixed}
      accessibilityRole={fixed ? 'text' : 'button'}
      accessibilityLabel={`${name}, ${eur(e.amount)}`}
      accessibilityHint={fixed ? undefined : 'Change or delete it'}
      style={({ pressed }) => [moneyStyles.listRow, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ fontSize: 20 }}>{c.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <Text style={moneyStyles.listValue}>{eur(e.amount)}</Text>
      {fixed ? null : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
    </Pressable>
  );
}

function Arrow({ icon, label, onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.arrow, disabled && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40 },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  arrow: { width: MIN_TAP, height: MIN_TAP, borderRadius: MIN_TAP / 2, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  total: { color: colors.text, fontSize: 36, textAlign: 'center', ...numBold },
  sub: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 2 },
  dayName: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  dayTotal: { color: colors.muted, fontSize: 13, ...numBold },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: colors.muted, fontSize: 12, marginTop: 1 },
});
