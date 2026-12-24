import React, { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BackupCard from './BackupCard';
import ChallengesCard from './ChallengesCard';
import { GuidePicker, WhyInput } from './CoachCard';
import { Button, Card, IconButton, KEYBOARD_DONE, KeyboardDoneBar, PageSheet } from './components';
import { addDays, dayKey } from './dates';
import { guideOf } from './guide';
import { haircutStatus } from './life';
import { useNow } from './now';
import { parseNumber } from './planUi';
import { currentVacation } from './wellbeing';
import LevelsCard from './LevelsCard';
import PlanFields from './PlanFields';
import PlanSetupSheet from './PlanSetupSheet';
import { isCustomPlan, planDays, shortDate } from './plan';
import RemindersCard from './RemindersCard';
import { useStore } from './store';
import { SheetScroll, SheetTitle } from './sheets';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { SOUND_CHOICES, playSound, soundOf } from './tickSound';

const DemoCard = __DEV__ ? require('./DemoCard').default : null; // never in a build

const DENIZ_SITE = 'https://nutrition.denizlg24.com/';

/** Everything you set once: your plan, the Alter's name, meals, Today, reminders and your data. */
export default function SettingsSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <SettingsBody onClose={onClose} />
    </PageSheet>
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
  const [why, setWhy] = useState(null); // the same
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
      <SheetScroll header={<SheetTitle onClose={onClose}>Settings</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body} keyboardDismissMode="on-drag">
        {DemoCard ? <Text style={styles.section}>DEMO DATA</Text> : null}
        {DemoCard ? <DemoCard /> : null}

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
              {custom ? <Text style={styles.small}>{planDays(state.plan)} days</Text> : null}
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
          <View style={styles.divider} />
          <Text style={[styles.label, { marginBottom: 10 }]}>How it treats you</Text>
          <GuidePicker value={guideOf(state)} onPick={(key) => setPref('guide', key)} />
          <Text style={[styles.label, { marginTop: 16, marginBottom: 10 }]}>Why you are doing this</Text>
          <WhyInput value={why ?? state.prefs?.why ?? ''} onChange={setWhy} onDone={() => why != null && setPref('why', why.trim() || null)} />
        </Card>

        <Text style={styles.section}>LEVELS</Text>
        <LevelsCard />

        <Text style={styles.section}>CHALLENGES</Text>
        <ChallengesCard />

        <Text style={styles.section}>TODAY</Text>
        <Card>
          <View style={styles.switchRow}>
            <Text style={[styles.label, { flex: 1 }]}>Core habits only</Text>
            <Switch
              value={!!state.prefs?.coreOnly}
              onValueChange={(v) => setPref('coreOnly', v)}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Core habits only"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Hold to tick a habit</Text>
              <Text style={styles.small}>So a stray tap never ticks one. Off, a tap on the circle is enough.</Text>
            </View>
            <Switch
              value={state.prefs?.holdTick !== false}
              onValueChange={(v) => setPref('holdTick', v)}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Hold to tick a habit"
            />
          </View>
          <View style={styles.divider} />
          <Text style={styles.label}>Sound when you tick</Text>
          <Text style={styles.small}>Quiet while the iPhone is on silent.</Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Sound when you tick">
            {SOUND_CHOICES.map(({ key, label }) => {
              const on = soundOf(state) === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    setPref('tickSound', key);
                    playSound(key);
                  }}
                  accessibilityRole="radio"
                  aria-checked={on}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: colors.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Text style={styles.section}>REMINDERS</Text>
        <RemindersCard />

        <Text style={styles.section}>LIFE</Text>
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>🏖️ Vacation mode</Text>
              {vacation ? <Text style={styles.small}>Since {vacation.from === today ? 'today' : shortDate(vacation.from)}</Text> : null}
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
          {hair ? (
            <Text style={styles.small}>{hair.since === 0 ? 'Today' : `${hair.since} day${hair.since === 1 ? '' : 's'} ago`}</Text>
          ) : null}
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

        {meals.length ? (
          <>
            <Text style={styles.section}>FAVOURITE MEALS</Text>
            <Card>
              {meals.map((m) => (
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
                ))}
            </Card>
          </>
        ) : null}

        <Text style={styles.section}>{custom ? 'YOUR PLAN' : 'YEAR PLAN'} · STARTING POINT</Text>
        <Card>
          <PlanFields />
        </Card>

        <Text style={styles.section}>FOOD DATABASES</Text>
        <Card>
          <Text style={styles.label}>🇵🇹 Open Food Facts</Text>

          <View style={styles.divider} />
          <Text style={styles.label}>🥗 Deniz Nutrition API</Text>
          <Pressable onPress={() => Linking.openURL(DENIZ_SITE).catch(() => {})} accessibilityRole="link" style={styles.linkRow} hitSlop={4}>
            <Text style={styles.link}>nutrition.denizlg24.com ›</Text>
          </Pressable>
        </Card>

        <Text style={styles.section}>YOUR DATA</Text>
        <BackupCard />
        <Button
          label="Erase all data"
          outline
          color={colors.danger}
          onPress={() =>
            ask(
              'Erase everything?',
              'Habits, food, workouts, money, reviews and XP will be deleted, and Trading 212 disconnected. This cannot be undone.',
              'Erase',
              () => {
                resetAll();
                onClose();
              }
            )
          }
          style={{ marginTop: 10 }}
        />
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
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
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP },
  planIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
}));
