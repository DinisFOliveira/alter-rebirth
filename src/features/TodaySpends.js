import React, { useContext, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import HoldMenu, { NativeHold } from './HoldMenu';
import { catInfo, eur, loggedOn } from './money';
import { leftToday, moneyStyles, TextLink } from './moneyUi';
import { TabContext } from './nav';
import GotRow from './GotRow';
import { accountOf } from './payFrom';
import { cheerControl } from './SpendSheet';
import { useStore } from './store';
import SwipeRow, { swipeA11y, useDeferredDelete } from './SwipeRow';
import { colors, MIN_TAP } from './theme';
import { showToast } from './toast';

/** Up to this many boxes; with more, the last three and a way to all of them. */
const ROOM = 4;
const FROM = { pay: 'Apple Pay', watch: 'Apple Watch', mbway: 'MB WAY' };

/**
 * What you spent today, a box each, like the foods in the diary: tap it to change it, ＋ to log it again, hold it or
 * swipe it left to delete it. Nothing logged, nothing here.
 */
export default function TodaySpends({ today, onAll }) {
  const { state, addSpend, deleteSpend } = useStore();
  const openTab = useContext(TabContext);
  const [menu, setMenu] = useState(null); // the menu you opened by holding a box
  const deletes = useDeferredDelete((_, id) => deleteSpend(id));
  const all = loggedOn(state, today);
  const got = (state.money.got || []).filter((e) => e.day === today).reverse();
  if (!all.length && !got.length) return null;
  const shown = all.length > ROOM ? all.slice(0, ROOM - 1) : all;

  const again = (e) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const id = addSpend(today, e.amount, e.cat, { note: e.note, acc: e.acc });
    const after = { ...state, money: { ...state.money, log: [...state.money.log, { id, day: today, amount: e.amount, cat: e.cat }] } };
    showToast(`${catInfo(e.cat).emoji} ${eur(e.amount)}${leftToday(after, today)}`, { label: 'Undo', onPress: () => deleteSpend(id) });
    cheerControl(state, after, today);
  };

  return (
    <View style={styles.list}>
      {shown.map((e) => {
        const c = catInfo(e.cat);
        const name = e.note || c.label;
        if (deletes.pending.has(e.id)) {
          return (
            <View key={e.id} style={[styles.box, styles.undo]}>
              <Text style={styles.gone} numberOfLines={1}>
                {name}
              </Text>
              <TextLink label="Undo" a11y={`Undo deleting ${name}`} onPress={() => deletes.undo(e.id)} />
            </View>
          );
        }
        const edit = () => openTab?.('spend', { entry: e });
        const items = [
          { label: 'Edit', icon: 'pencil-outline', sf: 'pencil', onPress: edit },
          { label: 'Log it again', icon: 'duplicate-outline', sf: 'plus.square.on.square', onPress: () => again(e) },
          { label: 'Delete', icon: 'trash-outline', sf: 'trash', destructive: true, onPress: () => deletes.schedule(today, e.id) },
        ];
        const swipe = [{ label: 'Delete', icon: 'trash', destructive: true, onPress: () => deletes.schedule(today, e.id) }];
        const sub = [name !== c.label ? c.label : null, FROM[e.src], accountOf(state.money, e.acc)?.name].filter(Boolean).join(' · ');
        return (
          <View key={e.id} style={styles.box}>
            <SwipeRow actions={swipe} bg={colors.cardAlt}>
              <View style={styles.row}>
                {/* The menu's own wrapper on the iPhone takes the width of this box. */}
                <View style={{ flex: 1 }}>
                  <NativeHold title={name} items={items}>
                    <Pressable
                      {...swipeA11y(swipe)}
                      onPress={edit}
                      // On the iPhone holding opens the system's own menu (NativeHold).
                      onLongPress={
                        Platform.OS === 'ios'
                          ? undefined
                          : (ev) => setMenu({ title: name, anchor: { y: (ev?.nativeEvent?.pageY ?? 300) - 24, height: 48 }, items })
                      }
                      delayLongPress={350}
                      accessibilityRole="button"
                      accessibilityLabel={`${name}, ${eur(e.amount)}`}
                      accessibilityHint="Tap to change it, hold for more"
                      style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
                    >
                      <Text style={styles.emoji}>{c.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name} numberOfLines={1}>
                          {name}
                        </Text>
                        {sub ? (
                          <Text style={styles.sub} numberOfLines={1}>
                            {sub}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={moneyStyles.listValue}>{eur(e.amount)}</Text>
                    </Pressable>
                  </NativeHold>
                </View>
                <Pressable
                  onPress={() => again(e)}
                  accessibilityRole="button"
                  accessibilityLabel={`Log ${name}, ${eur(e.amount)}, again`}
                  style={({ pressed }) => [styles.again, pressed && { opacity: 0.6 }]}
                >
                  <View style={styles.plus}>
                    <Ionicons name="add" size={20} color={colors.text} />
                  </View>
                </Pressable>
              </View>
            </SwipeRow>
          </View>
        );
      })}
      {all.length > shown.length ? <TextLink label={`All ${all.length} of today`} onPress={onAll} /> : null}
      {got.slice(0, ROOM - 1).map((e) => (
        <GotRow key={e.id} box e={e} onPress={() => openTab?.('got', { entry: e })} />
      ))}
      <HoldMenu menu={menu} onClose={() => setMenu(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 12, gap: 6 },
  box: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.cardAlt },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 8, paddingLeft: 12, paddingVertical: 6 },
  emoji: { fontSize: 20 },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 1 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 8, paddingLeft: 42, paddingRight: 16 },
  gone: { flex: 1, color: colors.muted, fontSize: 15, textDecorationLine: 'line-through' },
  again: { width: MIN_TAP + 8, minHeight: MIN_TAP + 8, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
