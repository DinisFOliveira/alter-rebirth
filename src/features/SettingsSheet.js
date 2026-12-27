import React, { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { nativeApplicationVersion, nativeBuildVersion } from 'expo-application';
import { forgetCopies } from './backup';
import BackupCard, { wantsBackup } from './BackupCard';
import ChallengesCard from './ChallengesCard';
import { GuidePicker, WhyInput } from './CoachCard';
import { Button, Card, IconButton, KEYBOARD_DONE, KeyboardDoneBar, LinkList, PageSheet } from './components';
import { addDays, dayKey } from './dates';
import { GUIDES, guideOf } from './guide';
import { disconnectHealth } from './health';
import HealthRow from './HealthSheet';
import { haircutStatus } from './life';
import { eur, gymFee } from './money';
import { hideMoney, showMoney } from './moneyLock';
import { useNow } from './now';
import { followsPlan } from './nutrition';
import { parseNumber } from './planUi';
import LevelsCard from './LevelsCard';
import PlanSetupSheet from './PlanSetupSheet';
import { isCustomPlan } from './plan';
import RemindersCard from './RemindersCard';
import ScreenTimeCard from './ScreenTimeCard';
import { useStore } from './store';
import { SheetScroll, SheetTitle } from './sheets';
import TimeOff from './TimeOff';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { SOUND_CHOICES, playSound, soundOf } from './tickSound';
import { timeOffNow } from './wellbeing';

const DemoCard = __DEV__ ? require('./DemoCard').default : null; // never in a build

const DENIZ_SITE = 'https://nutrition.denizlg24.com/';

const PAGES = { alter: 'Your alter', levels: 'Levels and challenges', reminders: 'Reminders and night mode', ticks: 'Ticks and sound', scroll: 'Scrolling', food: 'Food', life: 'Life', data: 'Your data' };

/** Everything you set once, as a short list with a page for each part. `start`: the page to open on. */
export default function SettingsSheet({ visible, onClose, start = null }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <SettingsBody onClose={onClose} start={start} />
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

/** TestFlight sends the screenshot with a comment, and which iPhone and build it came from. */
function tellWhatIsWrong() {
  const title = 'Something wrong?';
  const how = 'Take a screenshot of it and tap the small picture in the corner. Then Done, and Share Beta Feedback.';
  if (Platform.OS === 'web') return window.alert(`${title}\n\n${how}`);
  return Alert.alert(title, how, [
    { text: 'Open TestFlight', onPress: () => Linking.openURL('itms-beta://').catch(() => {}) },
    { text: 'OK', style: 'cancel' },
  ]);
}

function SettingsBody({ onClose, start }) {
  const { state, setPref, deleteMeal, resetAll, setHaircut } = useStore();
  const [page, setPage] = useState(start); // a key of PAGES, or null for the list of them
  const [why, setWhy] = useState(null); // draft while typing
  const [gym, setGym] = useState(null); // draft of the gym fee
  const [planOpen, setPlanOpen] = useState(false);
  const custom = isCustomPlan(state.plan);
  const meals = state.meals || [];
  const now = useNow();
  const today = dayKey(now);
  const hair = haircutStatus(state, today);

  const fee = gymFee(state);
  const saveGym = () => {
    if (gym == null) return;
    const v = parseNumber(gym, 0, 1000);
    if (v !== undefined) setPref('gymMonthly', v || null);
    setGym(null);
  };
  // Turning it off shows everything, so it asks like the Wallet does.
  const blurMoney = async (on) => {
    if (on) hideMoney();
    if (on || (await showMoney())) setPref('hideMoney', on);
  };


  return (
    <View style={styles.screen}>
      <SheetScroll key={page} header={<SheetTitle onClose={onClose}>{PAGES[page] || 'Settings'}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body} keyboardDismissMode="on-drag">
        {page ? (
          <Pressable onPress={() => setPage(null)} accessibilityRole="button" style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
            <Ionicons name="chevron-back" size={20} color={colors.accentText} />
            <Text style={styles.link}>All settings</Text>
          </Pressable>
        ) : (
          <>
            <LinkList
              items={[
                { key: 'plan', icon: 'compass', label: 'Your plan', value: custom ? state.plan.name : followsPlan(state) ? 'Year plan' : 'Make one', onPress: () => setPlanOpen(true) },
                { key: 'alter', icon: 'sparkles', color: '#B57CFF', label: 'Your alter', value: GUIDES.find((g) => g.key === guideOf(state))?.name, onPress: () => setPage('alter') },
                { key: 'levels', icon: 'trophy', color: colors.gold, label: 'Levels and challenges', onPress: () => setPage('levels') },
              ]}
            />
            <LinkList
              items={[
                { key: 'reminders', icon: 'notifications', color: colors.danger, label: 'Reminders and night mode', value: state.reminders?.on ? 'On' : 'Off', onPress: () => setPage('reminders') },
                { key: 'ticks', icon: 'checkmark-circle', color: colors.accent2, label: 'Ticks and sound', value: SOUND_CHOICES.find((s) => s.key === soundOf(state))?.label, onPress: () => setPage('ticks') },
                { key: 'scroll', icon: 'phone-portrait', color: '#B57CFF', label: 'Scrolling', onPress: () => setPage('scroll') },
                { key: 'food', icon: 'restaurant', color: colors.fire, label: 'Food', sub: 'Favourite meals, databases', onPress: () => setPage('food') },
                { key: 'life', icon: 'calendar', color: '#5CA8FF', label: 'Life', sub: 'Time off, money, haircut', value: timeOffNow(state, today) ? 'Time off' : undefined, onPress: () => setPage('life') },
              ]}
            />
            <HealthRow />
            <LinkList
              items={[
                { key: 'data', icon: 'cloud-upload', label: 'Your data', sub: 'Backup, restore, erase', value: wantsBackup(state) ? 'No recent backup' : undefined, onPress: () => setPage('data') },
                { key: 'wrong', icon: 'chatbubble-ellipses', color: colors.muted, label: 'Something wrong?', onPress: tellWhatIsWrong },
              ]}
            />
            {DemoCard ? <Text style={styles.section}>DEMO DATA</Text> : null}
            {DemoCard ? <DemoCard /> : null}
            {nativeBuildVersion ? (
              <Text style={styles.version}>
                Version {nativeApplicationVersion} · build {nativeBuildVersion.split('.')[0]}
              </Text>
            ) : null}
          </>
        )}
        <PlanSetupSheet visible={planOpen} onClose={() => setPlanOpen(false)} />

        {page === 'alter' ? (
          <Card>
            <Text style={[styles.label, { marginBottom: 10 }]}>How it treats you</Text>
            <GuidePicker value={guideOf(state)} onPick={(key) => setPref('guide', key)} />
            <Text style={[styles.label, { marginTop: 16, marginBottom: 10 }]}>Why you are doing this</Text>
            <WhyInput value={why ?? state.prefs?.why ?? ''} onChange={setWhy} onDone={() => why != null && setPref('why', why.trim() || null)} />
          </Card>
        ) : null}
        {page === 'levels' ? (
          <>
            <LevelsCard />
            <Text style={styles.section}>CHALLENGES</Text>
            <ChallengesCard />
          </>
        ) : null}
        {page === 'reminders' ? <RemindersCard /> : null}
        {page === 'scroll' ? <ScreenTimeCard /> : null}
        {page === 'ticks' ? (
          <Card>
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
        ) : null}
        {page === 'life' ? (
          <Card>
            <TimeOff today={today} />

            <View style={styles.divider} />
            <Text style={styles.label}>🏋️ Gym fee per month (€)</Text>
            {fee?.fixed ? (
              <Text style={styles.small}>
                {eur(fee.fee)}, from {fee.fixed} in your fixed costs.
              </Text>
            ) : (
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
            )}

            <View style={styles.divider} />
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>👁️ Blur my money</Text>
                <Text style={styles.small}>In the Wallet and on its widget. A tap and Face ID show it.</Text>
              </View>
              <Switch value={!!state.prefs?.hideMoney} onValueChange={blurMoney} trackColor={{ true: colors.accent }} accessibilityLabel="Blur my money" />
            </View>

            <View style={styles.divider} />
            <Text style={styles.label}>💇 Last haircut</Text>
            {hair ? (
              <Text style={styles.small}>{hair.since === 0 ? 'Today' : `${hair.since} day${hair.since === 1 ? '' : 's'} ago`}</Text>
            ) : null}
            <View style={styles.chips}>
              {[0, 1, 2, 3].map((w) => {
                const day = dayKey(addDays(now, -7 * w));
                const on = hair?.last === day;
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
        ) : null}
        {page === 'food' ? (
          <>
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
            <Text style={styles.section}>FOOD DATABASES</Text>
            <Card>
              <Text style={styles.label}>🇵🇹 Open Food Facts</Text>

              <View style={styles.divider} />
              <Text style={styles.label}>🥗 Deniz Nutrition API</Text>
              <Pressable onPress={() => Linking.openURL(DENIZ_SITE).catch(() => {})} accessibilityRole="link" style={styles.linkRow} hitSlop={4}>
                <Text style={styles.link}>nutrition.denizlg24.com ›</Text>
              </Pressable>
            </Card>
          </>
        ) : null}
        {page === 'data' ? (
          <>
            <BackupCard />
            <Button
              label="Erase all data"
              outline
              color={colors.danger}
              onPress={() =>
                ask(
                  'Erase everything?',
                  `Habits, food, workouts, money, reviews and XP will be deleted, and Trading 212 and Kraken disconnected.${state.board ? ' You also leave your group of friends.' : ''} This cannot be undone.`,
                  'Erase',
                  () => {
                    // Otherwise Health would fill the empty app again.
                    disconnectHealth({ forget: true });
                    forgetCopies();
                    resetAll();
                    onClose();
                  }
                )
              }
              style={{ marginTop: 10 }}
            />
          </>
        ) : null}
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
  version: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: MIN_TAP, alignSelf: 'flex-start', marginTop: -10, marginBottom: 6 },
}));
