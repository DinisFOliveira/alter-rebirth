import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, LinkList, ProgressBar, PromptModal, showActions } from './components';
import HardMoment from './HardMoment';
import { autoSaved, eur } from './money';
import { parseNumber } from './planUi';
import QuitHero from './QuitHero';
import { stripesOf } from './QuitLight';
import QuitPlan from './QuitPlan';
import { CARE, boatsText, inTime, isRough, keptBuys, needsCare, quitLook } from './quitRules';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, num, numBold } from './theme';
import { SUPPORT_LINES } from './wellbeing';

const DAY = 24 * 60 * 60 * 1000;

/** The way to what comes next in this run. */
export function NextBar({ look }) {
  return (
    <View accessible accessibilityLabel={`Next: ${look.next.label}, ${inTime(look.next.left)}`}>
      <View style={styles.row}>
        <Text style={styles.next}>Next: {look.next.label}</Text>
        <Text style={styles.muted}>{inTime(look.next.left)}</Text>
      </View>
      <ProgressBar value={look.next.value} color={colors.gold} />
    </View>
  );
}

const NO_QUIT = { id: null, name: '', startedAt: 0 };

/** What a quit can be asked in words: ask is { kind: 'start' | 'cost' | 'name', quit } or null. */
export function QuitPrompt({ ask, onClose }) {
  const { setQuitCost, setQuitStart, resetQuit, updateQuit } = useStore();
  // Never without a quit: the compiler reads its id on every render, also with nothing asked.
  const { kind, quit = NO_QUIT } = ask || {};
  const start = (text) => {
    const days = parseNumber(text, 0, 20000);
    if (days == null) return;
    // Fewer days than this run has: a slip nobody logged, or a date typed wrong. Only the first one ends a run.
    if (Date.now() - quit.startedAt - days * DAY < DAY / 2) {
      setQuitStart(quit.id, days);
      return;
    }
    // After the question has slid away: the iPhone drops an alert that comes up over a closing window.
    setTimeout(
      () =>
        Alert.alert('Did you slip back then?', 'If you did, the days before it stay yours.', [
          { text: 'Yes, count from there', onPress: () => resetQuit(quit.id, days) },
          { text: 'No, just fix the date', onPress: () => setQuitStart(quit.id, days) },
          { text: 'Cancel', style: 'cancel' },
        ]),
      500
    );
  };
  return (
    <>
      <PromptModal
        visible={kind === 'cost'}
        title={kind === 'cost' ? `What did ${quit.name.toLowerCase()} cost you a day? (€)` : ''}
        placeholder="e.g. 4.50"
        submitLabel="Save"
        keyboardType="decimal-pad"
        initial={quit.perDay ? { text: String(quit.perDay) } : undefined}
        onSubmit={(text) => {
          const v = parseNumber(text, 0, 1000);
          if (v != null) setQuitCost(quit.id, v);
        }}
        onClose={onClose}
      />
      <PromptModal
        visible={kind === 'start'}
        title={kind === 'start' ? `How many days ago did you stop? (${quit.name})` : ''}
        placeholder="e.g. 14"
        submitLabel="Save"
        keyboardType="number-pad"
        onSubmit={start}
        onClose={onClose}
      />
      <PromptModal
        visible={kind === 'name'}
        title="A name only you need to understand"
        placeholder="e.g. The old habit"
        submitLabel="Save"
        initial={{ text: quit.name }}
        onSubmit={(name) => updateQuit(quit.id, { name: name.slice(0, 40) })}
        onClose={onClose}
      />
    </>
  );
}

/** One quit's own page. `open` is { id, breathe } (breathe goes straight to the hard moment) or null. */
export default function QuitPage({ open, now, onClose }) {
  const { state } = useStore();
  const quit = open ? state.quits.find((q) => q.id === open.id) : null;
  return (
    <PageSheet visible={!!quit} onClose={onClose}>
      {quit ? <QuitBody key={quit.id} quit={quit} now={now} breathe={open.breathe} onClose={onClose} /> : null}
    </PageSheet>
  );
}

/** Stopping some things all at once can hurt. This comes before everything else. */
function Care() {
  const line = SUPPORT_LINES.find((l) => l.name === 'SNS 24');
  return (
    <View style={styles.care} accessibilityRole="alert">
      <Text style={styles.careText}>{CARE}</Text>
      <Button label={`Call SNS 24 · ${line.show}`} outline color={colors.fire} onPress={() => Linking.openURL(`tel:${line.tel}`).catch(() => {})} style={{ marginTop: 12 }} />
    </View>
  );
}

export function QuitBody({ quit, now, breathe = false, onClose }) {
  const { state, resetQuit, deleteQuit, setPref } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(screen);
  const [hard, setHard] = useState(breathe);
  const [slip, setSlip] = useState(false); // a run has just ended: the plan asks what was going on
  const [ask, setAsk] = useState(null);
  // A run started a moment ago is ahead of the minute clock.
  const at = Math.max(now, quit.startedAt);
  const look = quitLook(quit, at);
  const color = stripesOf(state.quits)[quit.id];
  if (hard) return <HardMoment quit={quit} look={look} color={color} now={at} onBack={() => setHard(false)} onClose={onClose} />;

  const slipped = () =>
    Alert.alert('Start a new run?', `It happens, and it takes nothing down. ${look.home ? 'Every window in the town stays lit' : 'Your best run stays'}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start again',
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          resetQuit(quit.id);
          setPref('wave', null);
          setSlip(true);
        },
      },
    ]);
  const remove = () =>
    Alert.alert('Delete tracker?', `This removes "${quit.name}" and everything it has counted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onClose();
          deleteQuit(quit.id);
        },
      },
    ]);
  const edit = () =>
    showActions(quit.name, [
      { label: 'Change when I stopped', onPress: () => setAsk({ kind: 'start', quit }) },
      { label: 'Rename', onPress: () => setAsk({ kind: 'name', quit }) },
      { label: 'Delete tracker', destructive: true, onPress: remove },
    ]);
  // What hasn't gone to a savings goal yet.
  const buys = look.saved ? keptBuys(state.money?.wishes, Math.min(look.saved, autoSaved(state, at).free)) : null;

  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{quit.name}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
      <QuitHero quit={quit} look={look} color={color} rough={isRough(state, quit, new Date(at))} page width={width} height={250} />
      <View style={styles.body}>
        {needsCare(quit.name) && look.ms < 30 * DAY ? <Care /> : null}
        <Text style={styles.boats}>{boatsText(look, new Date(at))}</Text>
        <NextBar look={look} />
        <QuitPlan key={slip ? 'slip' : 'plan'} quit={quit} now={new Date(at)} slip={slip} onDone={() => setSlip(false)} />
        <Button label="Hard moment?" color={colors.gold} onPress={() => setHard(true)} accessibilityHint="A minute of breathing, then ten minutes of your plan" style={{ marginTop: 14 }} />
        {look.saved ? (
          <Text style={styles.kept}>
            <Text style={styles.sum}>{eur(look.saved)} kept.</Text>
            {buys ? (buys.left ? ` ${eur(buys.left)} more and it pays for ${buys.name}, from your wish list.` : ` It pays for ${buys.name}, from your wish list.`) : null}
          </Text>
        ) : null}
        <LinkList
          style={{ marginTop: 20 }}
          items={[
            { key: 'slip', icon: 'refresh', color: colors.muted, label: 'I slipped', sub: 'Nothing you built is lost', onPress: slipped },
            { key: 'cost', icon: 'cash', color: colors.accent2, label: 'What it cost a day', value: quit.perDay ? eur(quit.perDay) : null, onPress: () => setAsk({ kind: 'cost', quit }) },
            { key: 'edit', icon: 'ellipsis-horizontal', color: colors.muted, label: 'Start date, name, delete', onPress: edit },
          ]}
        />
      </View>
      <QuitPrompt ask={ask} onClose={() => setAsk(null)} />
    </SheetScroll>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 },
  next: { color: colors.text, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, ...num },
  body: { padding: 20, paddingTop: 16, paddingBottom: 40 },
  boats: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 16 },
  kept: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 16 },
  sum: { color: colors.gold, fontSize: 15, ...numBold },
  care: { marginBottom: 18, padding: 14, borderRadius: 16, backgroundColor: '#2A2010', borderWidth: 1, borderColor: colors.fire },
  careText: { color: colors.text, fontSize: 15, lineHeight: 21 },
});
