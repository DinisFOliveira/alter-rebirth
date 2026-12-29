import React, { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appInfo } from './accountApps';
import Frame, { accountStyles, Safe } from './AccountFrame';
import { Button, Card, LinkList } from './components';
import { dayKey } from './dates';
import GotRow from './GotRow';
import { catInfo, eur, monthName } from './money';
import { askDelete, Chip, dayName, moneyStyles as ui } from './moneyUi';
import { TabContext } from './nav';
import { useNow } from './now';
import { accountOf, payable } from './payFrom';
import { HAS_SHORTCUTS } from './phone';
import { ShortcutSteps } from './PaySheet';
import { NEW_SHORTCUTS } from './shortcutsApp';
import { useStore } from './store';
import { colors, numBold } from './theme';
import { movedIn, wayOf } from './transferNotes';

/** The only one whose notifications the app can read, so far. */
const READS = 'mbway';

const STEPS = [
  'Tap *New shortcut* below. If it asks what it should do, tap *Edit* at the top.',
  'Tap *Automation*, type *notification* and tap *Notification*.',
  'Tap *App* and pick *MB WAY*.',
  'In the search at the bottom type *transfer*, and tap *Read a transfer*.',
  'Tap *Title*, then *Select Variable*, then the blue *Notification*. Now tap that *Notification* and pick *Title*.',
  'Do the same with *Message*, but pick *Body*.',
  'Tap *ⓘ*, open *Privacy* and turn on *Allow Running When Locked*.',
  'Tap *▶\uFE0E* once. If it asks, choose *Always Allow*. Come back here: the app says when it arrived.',
];

/** An app that moves money but has none of its own, like MB WAY: the account it is linked to, and what it sent and received. */
export default function WayAccount({ app, onClose, onBack, onAccount }) {
  const { state, setWay } = useStore();
  const openTab = useContext(TabContext);
  const today = dayKey(useNow());
  const [setUp, setSetUp] = useState(false);
  const info = appInfo(app);
  const way = wayOf(state.money, app);
  const linked = accountOf(state.money, way?.acc);
  const list = payable(state.money);
  const { sent, got, list: moves } = movedIn(state.money, app, today.slice(0, 7));

  if (setUp) return <SetUp onClose={onClose} onBack={() => setSetUp(false)} />;
  const remove = () =>
    askDelete(`Remove ${info.name}?`, 'What it sent and received stays in your spends.', 'Remove', () => {
      setWay(app, null);
      onClose();
    });
  const add = (kind) => openTab?.(kind, { src: app, ...(linked ? { acc: linked.id } : {}) });

  return (
    <Frame title={info.name} onClose={onClose} onBack={onBack}>
      <Card>
        <Text style={accountStyles.label}>Linked to</Text>
        <View style={ui.chips}>
          {list.map((a) => (
            <Chip key={a.id} role="radio" on={a.id === linked?.id} label={a.name} onPress={() => setWay(app, { acc: a.id })} />
          ))}
          <Chip label="＋ Account" a11y="Add the account it is linked to" onPress={onAccount} />
        </View>
        <Text style={[ui.small, { marginTop: 10 }]}>
          {linked ? `What you send leaves ${linked.name}, and what you receive goes in.` : 'The bank account or card behind it. The money is counted there, once.'}
        </Text>
      </Card>

      <Card>
        <Text style={ui.kicker}>{monthName(today).toUpperCase()}</Text>
        <View style={styles.sums}>
          <Sum label="Sent" value={eur(sent)} />
          <Sum label="Received" value={eur(got)} color={got ? colors.accent2 : undefined} />
        </View>
        <View style={styles.actions}>
          <Button label="↑ Sent" outline color={colors.accentText} onPress={() => add('spend')} style={{ flex: 1 }} />
          <Button label="↓ Received" outline color={colors.accent2} onPress={() => add('got')} style={{ flex: 1 }} />
        </View>
      </Card>

      {app !== READS || !HAS_SHORTCUTS ? null : NEW_SHORTCUTS ? (
        <LinkList
          items={[
            {
              key: 'auto',
              icon: 'flash',
              color: colors.gold,
              label: `Log ${info.name} by itself`,
              sub: way?.heard ? `Works. The last one came ${heardText(way.heard, today)}` : 'Set up once, in Shortcuts',
              onPress: () => setSetUp(true),
            },
          ]}
        />
      ) : (
        <Text style={[ui.small, styles.note]}>With iOS 27 or later, {info.name} can log itself.</Text>
      )}

      {moves.length ? (
        <Card>
          {moves.map((e) =>
            e.way === 'in' ? (
              <GotRow key={e.id} e={e} when={dayName(e.day, today)} onPress={() => openTab?.('got', { entry: e })} />
            ) : (
              <Sent key={e.id} e={e} today={today} onPress={() => openTab?.('spend', { entry: e })} />
            )
          )}
        </Card>
      ) : null}
      {way ? <Button label={`Remove ${info.name}`} outline color={colors.danger} onPress={remove} style={{ marginTop: 10 }} /> : null}
    </Frame>
  );
}

function heardText(at, today) {
  const day = dayKey(new Date(at));
  const time = new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return day === today ? `today at ${time}` : `${dayName(day, today).replace(/^Y/, 'y')} at ${time}`;
}

const Sum = ({ label, value, color = colors.text }) => (
  <View style={{ flex: 1 }} accessible>
    <Text style={[styles.sum, { color }]} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </Text>
    <Text style={ui.small}>{label}</Text>
  </View>
);

function Sent({ e, today, onPress }) {
  const c = catInfo(e.cat);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${e.note || c.label}, ${eur(e.amount)} sent`}
      accessibilityHint="Change or delete it"
      style={({ pressed }) => [ui.listRow, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ fontSize: 20 }}>{c.emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {e.note || c.label}
        </Text>
        <Text style={accountStyles.sub}>{dayName(e.day, today)}</Text>
      </View>
      <Text style={ui.listValue}>−{eur(e.amount)}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

function SetUp({ onClose, onBack }) {
  return (
    <Frame title="Log MB WAY by itself" onClose={onClose} onBack={onBack}>
      <ShortcutSteps
        lead="A friend pays you back and it is already here, without opening the app. You set it up once, in about 2 minutes."
        steps={STEPS}
        label="Two blocks: when I receive a notification from MB WAY, and read title and body"
        blocks={[
          { icon: 'notifications', tint: '#FF3B30', text: 'When I receive a notification from *MB WAY*' },
          { icon: 'flash', tint: '#7B4DFF', text: 'Read *Title* *Body*' },
        ]}
        note="MB WAY has to be allowed to send you notifications. When the app isn’t sure what one says, it asks you."
      />
      <Safe>The words of a notification are read on your iPhone and then forgotten. Only the amount, the name and the day stay, in your money page.</Safe>
    </Frame>
  );
}

const styles = StyleSheet.create({
  sums: { flexDirection: 'row', gap: 14, marginTop: 6 },
  sum: { fontSize: 26, ...numBold },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  note: { textAlign: 'center', marginTop: 0, marginBottom: 14 },
});
