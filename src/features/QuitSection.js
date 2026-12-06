import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Card, IconButton, ProgressBar, PromptModal, showActions } from './components';
import { colors, pixelBold } from './theme';
import { useStore } from './store';
import { moneySaved } from './life';
import { parseNumber } from './planUi';

const DAY = 24 * 60 * 60 * 1000;
const MILESTONES = [
  { days: 1, label: '1 day' },
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 30, label: '1 month' },
  { days: 90, label: '3 months' },
  { days: 180, label: '6 months' },
  { days: 365, label: '1 year' },
];

function splitDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

function shortDuration(ms) {
  const { d, h, m } = splitDuration(ms);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function QuitCard({ quit, now, onReset, onMenu, onSetCost }) {
  const elapsed = now - quit.startedAt;
  const saved = moneySaved(quit, now);
  const { d, h, m, s } = splitDuration(elapsed);
  const next = MILESTONES.find((x) => x.days * DAY > elapsed);
  const prevDays = [...MILESTONES].reverse().find((x) => x.days * DAY <= elapsed)?.days ?? 0;
  const progress = next ? (elapsed - prevDays * DAY) / ((next.days - prevDays) * DAY) : 1;
  const reached = MILESTONES.filter((x) => x.days * DAY <= elapsed);

  return (
      <Card>
        <View style={styles.header}>
          <Text style={[styles.quitName, { flex: 1 }]} accessibilityRole="header">
            {quit.name}
          </Text>
          <IconButton icon="ellipsis-horizontal" label={`More options for ${quit.name}`} onPress={onMenu} />
        </View>
        <Text style={styles.free}>free for</Text>
        <View
          style={styles.timeRow}
          accessible
          accessibilityLabel={`${d} days, ${h} hours, ${m} minutes`}
        >
          {[
            [d, 'days'],
            [h, 'hrs'],
            [m, 'min'],
            [s, 'sec'],
          ].map(([v, l]) => (
            <View key={l} style={styles.timeBox}>
              <Text style={styles.timeValue} maxFontSizeMultiplier={1.4} numberOfLines={1} adjustsFontSizeToFit>
                {String(v).padStart(2, '0')}
              </Text>
              <Text style={styles.timeLabel} maxFontSizeMultiplier={1.4}>
                {l}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.rowBetween}>
          <Text style={styles.meta}>{next ? `Next: ${next.label}` : 'All milestones reached 👑'}</Text>
          <Text style={styles.meta}>{Math.floor(progress * 100)}%</Text>
        </View>
        <View style={{ marginTop: 8 }}>
          <ProgressBar value={progress} color={colors.fire} />
        </View>

        {reached.length ? (
          <View style={styles.badges}>
            {reached.map((x) => (
              <View key={x.days} style={styles.badge}>
                <Text style={styles.badgeText}>🏅 {x.label}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {saved != null ? (
          <Text style={styles.money} accessibilityLabel={`${saved.toFixed(2)} euros saved`}>
            💶 €{saved.toFixed(saved % 1 ? 2 : 0)} saved <Text style={styles.meta}>(€{quit.perDay}/day)</Text>
          </Text>
        ) : (
          <Button label="💶 What did it cost you a day?" outline color={colors.muted} onPress={onSetCost} style={{ marginTop: 12 }} />
        )}

        <View style={[styles.rowBetween, { marginTop: 14 }]}>
          <Text style={styles.meta}>Best: {shortDuration(Math.max(quit.bestMs, elapsed))}</Text>
          <Text style={styles.meta}>Resets: {quit.resets}</Text>
        </View>
        <Button label="I slipped — reset" outline color={colors.danger} onPress={onReset} style={{ marginTop: 14 }} />
      </Card>
  );
}

/** Quit trackers (live timers since your last slip), shown on the Progress tab. */
export default function QuitSection() {
  const { state, addQuit, resetQuit, deleteQuit, setQuitCost } = useStore();
  const [costFor, setCostFor] = useState(null); // the quit whose daily cost is being set
  const [now, setNow] = useState(() => Date.now());
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const confirmReset = (q) =>
    Alert.alert('Reset the timer?', "It's okay — what matters is starting again. Your best run is saved.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          resetQuit(q.id);
        },
      },
    ]);

  const confirmDelete = (q) =>
    Alert.alert('Delete tracker?', `Stop tracking "${q.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteQuit(q.id) },
    ]);

  return (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.section} accessibilityRole="header">
        Quit
      </Text>
      <Text style={[styles.meta, { marginBottom: 12 }]}>Break bad habits, one day at a time.</Text>

      {state.quits.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>Nothing tracked yet</Text>
          <Text style={styles.meta}>
            Add a habit you want to quit, such as social media, junk food or smoking. A live timer counts every second
            you stay free.
          </Text>
        </Card>
      ) : null}

      {state.quits.map((q) => (
        <QuitCard
          key={q.id}
          quit={q}
          now={now}
          onReset={() => confirmReset(q)}
          onSetCost={() => setCostFor(q)}
          onMenu={() =>
            showActions(q.name, [
              { label: q.perDay ? 'Change the daily cost' : 'Set a daily cost', onPress: () => setCostFor(q) },
              { label: 'Delete tracker', destructive: true, onPress: () => confirmDelete(q) },
            ])
          }
        />
      ))}

      <Button label="+ Quit something new" outline color={colors.accentText} onPress={() => setAdding(true)} />

      <PromptModal
        visible={!!costFor}
        title={costFor ? `What did ${costFor.name.toLowerCase()} cost you a day? (€)` : ''}
        placeholder="e.g. 4.50"
        submitLabel="Save"
        initial={costFor?.perDay ? { text: String(costFor.perDay) } : undefined}
        onSubmit={(text) => {
          const v = parseNumber(text, 0, 1000);
          if (costFor && v != null) setQuitCost(costFor.id, v);
        }}
        onClose={() => setCostFor(null)}
      />

      <PromptModal
        visible={adding}
        title="What do you want to quit?"
        placeholder="e.g. Social media scrolling"
        onSubmit={(name) => addQuit(name)}
        onClose={() => setAdding(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { color: colors.text, fontSize: 22, fontWeight: '800', ...pixelBold },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quitName: { color: colors.text, fontSize: 20, fontWeight: '800' },
  free: { color: colors.muted, marginTop: 2, marginBottom: 12 },
  timeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  timeBox: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  timeValue: { color: colors.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'], ...pixelBold },
  timeLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  meta: { color: colors.muted, fontSize: 14 },
  money: { color: colors.accent2, fontSize: 18, fontWeight: '800', marginTop: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  badge: { backgroundColor: '#2A2010', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: colors.fire, fontSize: 12, fontWeight: '700' },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'center', marginRight: -10, marginTop: -8 },
});
