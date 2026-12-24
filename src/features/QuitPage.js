import React, { useState } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, LinkList, ProgressBar, PromptModal } from './components';
import HardMoment from './HardMoment';
import { eur } from './money';
import { parseNumber } from './planUi';
import QuitHero from './QuitHero';
import { daysText, inTime, quitLook } from './quitRules';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, num, numBold } from './theme';

const DAY = 24 * 60 * 60 * 1000;

/** The way to the next milestone of this run. */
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

/** The two things a quit can be asked: ask is { kind: 'start' | 'cost', quit } or null. */
export function QuitPrompt({ ask, onClose }) {
  const { setQuitCost, setQuitStart, resetQuit } = useStore();
  const { kind, quit } = ask || {};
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
        initial={quit?.perDay ? { text: String(quit.perDay) } : undefined}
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

function Figure({ value, label }) {
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {value}
      </Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

export function QuitBody({ quit, now, breathe = false, onClose }) {
  const { resetQuit, deleteQuit } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(screen);
  const [hard, setHard] = useState(breathe);
  const [ask, setAsk] = useState(null);
  // A run started a moment ago is ahead of the minute clock.
  const look = quitLook(quit, Math.max(now, quit.startedAt));
  if (hard) return <HardMoment quit={quit} look={look} onBack={() => setHard(false)} onClose={onClose} />;

  const slipped = () =>
    Alert.alert('Start a new run?', `It happens. ${look.built ? 'The lighthouse, y' : 'Y'}our best run and all your clean days stay.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start again',
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          resetQuit(quit.id);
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

  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{quit.name}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
      <QuitHero quit={quit} look={look} width={width} height={250} alive showName={false} />
      <View style={styles.body}>
        <NextBar look={look} />
        <Button label="Hard moment? Breathe" outline color={colors.gold} onPress={() => setHard(true)} style={{ marginTop: 18 }} />
        <View style={styles.figures}>
          <Figure value={daysText(look.total)} label="clean in all" />
          <Figure value={daysText(look.best)} label={look.best === look.ms ? 'best run, this one' : 'best run'} />
        </View>
        {look.piece ? (
          <Text style={styles.piece}>
            Next on the rock: <Text style={styles.pieceName}>{look.piece.name.toLowerCase()}</Text>, {inTime(look.piece.left)}.{look.again ? ' All your clean days build it, not only this run.' : ''}
          </Text>
        ) : (
          <Text style={styles.piece}>The harbour is finished. You built all of it.</Text>
        )}
        <LinkList
          style={{ marginTop: 20 }}
          items={[
            { key: 'start', icon: 'calendar', label: 'Change when I stopped', onPress: () => setAsk({ kind: 'start', quit }) },
            { key: 'cost', icon: 'cash', color: colors.accent2, label: 'What it cost a day', value: quit.perDay ? eur(quit.perDay) : null, onPress: () => setAsk({ kind: 'cost', quit }) },
            { key: 'slip', icon: 'refresh', color: colors.muted, label: 'I slipped', sub: 'Nothing you built is lost', onPress: slipped },
            { key: 'delete', icon: 'trash', color: colors.muted, label: 'Delete tracker', onPress: remove },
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
  body: { padding: 20, paddingBottom: 40 },
  figures: { flexDirection: 'row', gap: 10, marginTop: 18 },
  figure: { flex: 1, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, padding: 14, gap: 2 },
  figureValue: { color: colors.text, fontSize: 24, ...numBold },
  piece: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 16 },
  pieceName: { color: colors.text, fontWeight: '700' },
});
