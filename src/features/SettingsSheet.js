import React, { useState } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BackupCard from './BackupCard';
import { Button, Card, IconButton, KEYBOARD_DONE, KeyboardDoneBar } from './components';
import { addDays, dayKey } from './dates';
import { HAIRCUT_EVERY, haircutStatus } from './life';
import { useNow } from './now';
import { parseNumber } from './planUi';
import { currentVacation } from './wellbeing';
import PlanFields from './PlanFields';
import PlanSetupSheet from './PlanSetupSheet';
import { isCustomPlan, planDays } from './plan';
import RemindersCard from './RemindersCard';
import { useStore } from './store';
import { colors, MIN_TAP, pixel } from './theme';

const DENIZ_SITE = 'https://nutrition.denizlg24.com/';

/** Everything you set once: your plan, the Alter's name, meals, Today, reminders and your data. */
export default function SettingsSheet({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <SettingsBody onClose={onClose} /> : null}
    </Modal>
  );
}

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

function SettingsBody({ onClose }) {
  const { state, setAlterName, setPref, deleteMeal, resetAll, startVacation, endVacation, setHaircut } = useStore();
  const [name, setName] = useState(null); // draft while typing
  const [gym, setGym] = useState(null); // draft of the gym fee
  const [planOpen, setPlanOpen] = useState(false);
  const custom = isCustomPlan(state.plan);
  const meals = state.meals || [];
  const now = useNow();
  const today = dayKey(now);
  const vacation = currentVacation(state);
  const hair = haircutStatus(state, today);

  const saveGym = () => {
    if (gym == null) return;
    const v = parseNumber(gym, 0, 1000);
    if (v !== undefined) setPref('gymMonthly', v || null);
    setGym(null);
  };

  const saveName = () => {
    const n = (name ?? '').trim().slice(0, 24);
    if (n) setAlterName(n);
    setName(null);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle} accessibilityRole="header">
          Settings
        </Text>
        <Pressable onPress={onClose} style={[styles.headerSide, styles.done]} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.section}>YOUR PLAN</Text>
        <Card>
          <Pressable
            onPress={() => setPlanOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={custom ? `Your plan: ${state.plan.name}` : 'Your plan: the year plan. Make one of your own'}
            style={styles.planRow}
          >
            <View style={styles.planIcon}>
              <Ionicons name="compass" size={22} color={colors.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{custom ? state.plan.name : 'Year plan'}</Text>
              <Text style={styles.small}>
                {custom
                  ? `Your own plan · ${planDays(state.plan)} days. Change it or make a new one.`
                  : 'Make a plan of your own with an AI: any length, your phases, training and habits.'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        </Card>
        <PlanSetupSheet visible={planOpen} onClose={() => setPlanOpen(false)} />

        <Text style={styles.section}>YOUR ALTER</Text>
        <Card>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name ?? state.alterName}
            onChangeText={setName}
            onBlur={saveName}
            onSubmitEditing={saveName}
            returnKeyType="done"
            maxLength={24}
            placeholder="e.g. Phoenix"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Your alter's name"
            style={styles.input}
          />
        </Card>

        <Text style={styles.section}>TODAY</Text>
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Core habits only</Text>
              <Text style={styles.small}>Hide the other habits on Today, so only what decides the day is left.</Text>
            </View>
            <Switch
              value={!!state.prefs?.coreOnly}
              onValueChange={(v) => setPref('coreOnly', v)}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Core habits only"
            />
          </View>
        </Card>

        <Text style={styles.section}>LIFE</Text>
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>🏖️ Vacation mode</Text>
              <Text style={styles.small}>
                {vacation
                  ? `On since ${vacation.from === today ? 'today' : vacation.from}. No penalties, no multipliers.`
                  : 'Days off from the program: nothing is lost, nothing is multiplied. Habits still give XP.'}
              </Text>
            </View>
            <Switch
              value={!!vacation}
              onValueChange={(v) => (v ? startVacation(today) : endVacation(today))}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Vacation mode"
            />
          </View>

          <View style={styles.divider} />
          <Text style={styles.label}>🏋️ Gym fee per month (€)</Text>
          <Text style={styles.small}>Shows what each workout costs you this month on Train.</Text>
          <TextInput
            value={gym ?? (state.prefs?.gymMonthly ? String(state.prefs.gymMonthly) : '')}
            onChangeText={setGym}
            onBlur={saveGym}
            onSubmitEditing={saveGym}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            placeholder="e.g. 30"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Gym fee per month in euros"
            style={styles.input}
          />

          <View style={styles.divider} />
          <Text style={styles.label}>💇 Last haircut</Text>
          <Text style={styles.small}>
            {hair
              ? `${hair.since === 0 ? 'Today' : `${hair.since} day${hair.since === 1 ? '' : 's'} ago`}. A reminder comes every ${HAIRCUT_EVERY / 7} weeks.`
              : `Set it once and Today reminds you every ${HAIRCUT_EVERY / 7} weeks.`}
          </Text>
          <View style={styles.chips}>
            {[0, 1, 2, 3].map((w) => {
              const day = dayKey(addDays(now, -7 * w));
              const on = state.haircut === day;
              return (
                <Pressable
                  key={w}
                  onPress={() => setHaircut(day)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: colors.text }]}>{w ? `${w} week${w > 1 ? 's' : ''} ago` : 'Today'}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Text style={styles.section}>FOOD DATABASES</Text>
        <Card>
          <Text style={styles.label}>🇵🇹 Open Food Facts</Text>
          <Text style={styles.small}>
            Barcodes and products sold in Portugal, free and without a key. The 615 most scanned ones also work offline.
          </Text>

          <View style={styles.divider} />
          <Text style={styles.label}>🥗 Deniz Nutrition API</Text>
          <Text style={styles.small}>
            Online search and barcodes, per 100 g: Portugal’s INSA food table (TCA 2025), other national tables and branded products. No key needed.
          </Text>
          <Pressable onPress={() => Linking.openURL(DENIZ_SITE).catch(() => {})} accessibilityRole="link" style={styles.linkRow} hitSlop={4}>
            <Text style={styles.link}>nutrition.denizlg24.com ›</Text>
          </Pressable>
        </Card>

        <Text style={styles.section}>FAVOURITE MEALS</Text>
        <Card>
          {meals.length ? (
            meals.map((m) => (
              <View key={m.id} style={styles.mealRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mealName}>{m.name}</Text>
                  <Text style={styles.small}>
                    {m.kcal} kcal · {m.protein} g protein
                  </Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  label={`Delete ${m.name}`}
                  onPress={() => ask('Delete this meal?', `"${m.name}" is removed from your favourites.`, 'Delete', () => deleteMeal(m.id))}
                />
              </View>
            ))
          ) : (
            <Text style={styles.small}>None yet. Save one from the plan card on Today with ＋ Meal.</Text>
          )}
        </Card>

        <Text style={styles.section}>{custom ? 'YOUR PLAN' : 'YEAR PLAN'} · STARTING POINT</Text>
        <Card>
          <PlanFields />
        </Card>

        <Text style={styles.section}>REMINDERS</Text>
        <RemindersCard />

        <Text style={styles.section}>YOUR DATA</Text>
        <BackupCard />
        <Button
          label="Erase all data"
          outline
          color={colors.danger}
          onPress={() =>
            ask(
              'Erase everything?',
              'All habits, logs, workouts, timers, reviews and XP will be deleted. This cannot be undone.',
              'Erase',
              () => {
                resetAll();
                onClose();
              }
            )
          }
          style={{ marginTop: 10 }}
        />
      </ScrollView>
      <KeyboardDoneBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerSide: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  done: { alignItems: 'flex-end' },
  doneText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 48 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  input: { backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 12, padding: 12, fontSize: 16, marginTop: 8, minHeight: MIN_TAP },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mealRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  mealName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 14 },
  linkRow: { minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 4 },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: '#2A2350' },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP },
  planIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
