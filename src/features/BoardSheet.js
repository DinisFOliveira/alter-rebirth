import React, { useState } from 'react';
import { ActivityIndicator, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles, Safe, updatedText } from './AccountFrame';
import { codeText, invitation, liftTable, progressTable, readCode, sharedLifts, weekTable } from './board';
import { joinGroup, leaveGroup, startGroup } from './boardApi';
import { Button, Card, Segments } from './components';
import { askDelete, Chip, moneyStyles as ui } from './moneyUi';
import { useStore } from './store';
import { accentStyles, colors, num, numBold, pixel } from './theme';

const VIEWS = [
  ['week', 'This week'],
  ['lifts', 'Strength'],
  ['up', 'Progress'],
];
const NOTES = {
  week: 'By workouts, then by sets. Every Monday starts at zero.',
  lifts: 'By estimated max: a good set of five counts, so nobody has to risk a single.',
  up: 'How much stronger than before, over your last four weeks. Here the strongest has no head start.',
};
const MOST_LIFTS = 6;
const MEDALS = ['🥇', '🥈', '🥉'];

/** The leaderboard: the tables of your group, or how to start one. */
export default function BoardSheet({ mine, live, today, onClose }) {
  const { state } = useStore();
  const { board } = state;
  const out = live.code === 'out';
  return board && !out ? <Group board={board} live={live} today={today} onClose={onClose} /> : <Join mine={mine} old={board} error={out ? live.error : null} onClose={onClose} />;
}

function Join({ mine, old, error: why, onClose }) {
  const { enterBoard, exitBoard } = useStore();
  const [name, setName] = useState(old?.name || '');
  const [typed, setTyped] = useState(old ? codeText(old.code) : '');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(why);
  const code = readCode(typed);
  const called = name.trim();

  const enter = async (what, ask) => {
    setBusy(what);
    setError(null);
    try {
      const group = await ask();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      enterBoard({ ...group, name: called }, JSON.stringify(mine));
    } catch (e) {
      setError(e.message);
      setBusy(null);
    }
  };
  const field = { placeholderTextColor: colors.muted, autoCorrect: false, spellCheck: false, autoComplete: 'off', textContentType: 'none', style: ui.input };
  return (
    <Frame title="Friends" onClose={onClose}>
      <Card>
        <Text style={accountStyles.label}>Your name in the group</Text>
        <TextInput value={name} onChangeText={setName} placeholder="What your friends call you" accessibilityLabel="Your name in the group" maxLength={20} {...field} />
      </Card>
      <Card>
        <Text style={accountStyles.label}>A friend sent you a code?</Text>
        <TextInput value={typed} onChangeText={setTyped} placeholder="ABCD-EFGH" accessibilityLabel="Code of the group" autoCapitalize="characters" {...field} />
        <Button label={busy === 'join' ? 'Joining…' : 'Join'} onPress={() => enter('join', () => joinGroup(code, called, mine))} disabled={!!busy || !called || !code} style={{ marginTop: 12 }} />
      </Card>
      {error ? (
        <Text style={accountStyles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={busy === 'start' ? 'Starting…' : 'Start a new group'} outline color={colors.accentText} onPress={() => enter('start', () => startGroup(called, mine))} disabled={!!busy || !called} />
      {old ? <Button label="Forget the old group" outline color={colors.danger} onPress={exitBoard} disabled={!!busy} style={{ marginTop: 10 }} /> : null}
      <Safe>
        Only people with the code see it: your name here, your best sets, how much you improved and this week&apos;s workouts. Your weight, food, habits and money are never shared. It gives no XP.
      </Safe>
    </Frame>
  );
}

function Group({ board, live, today, onClose }) {
  const { exitBoard } = useStore();
  const [view, setView] = useState('week');
  const [picked, setPicked] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const lifts = sharedLifts(board);
  const lift = lifts.includes(picked) ? picked : lifts[0];
  const rows = view === 'week' ? weekTable(board, today) : view === 'up' ? progressTable(board) : lift ? liftTable(board, lift) : [];
  const alone = board.members.length < 2;

  const gone = () => {
    exitBoard();
    onClose();
  };
  const leave = async () => {
    if (board.sample) return gone();
    setLeaving(true);
    try {
      await leaveGroup(board.code);
      gone();
    } catch {
      setLeaving(false);
      askDelete('Leave without an answer?', 'The leaderboard didn’t answer, so your name stays there until 90 days have passed.', 'Leave anyway', gone);
    }
  };

  return (
    <Frame title="Friends" onClose={onClose}>
      {alone ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={ui.line}>Your group’s code</Text>
          <Text style={styles.code} selectable>
            {codeText(board.code)}
          </Text>
          <Text style={[ui.small, { textAlign: 'center' }]}>Send it to your friends. The tables start when one of them joins.</Text>
        </Card>
      ) : (
        <>
          <Segments options={VIEWS} value={view} onChange={setView} />
          {view === 'lifts' && lifts.length ? (
            <View style={[ui.chips, { marginTop: 0, marginBottom: 14 }]} accessibilityRole="radiogroup" accessibilityLabel="Exercise">
              {lifts.slice(0, MOST_LIFTS).map((name) => {
                const lead = liftTable(board, name)[0]?.me;
                return <Chip key={name} role="radio" on={name === lift} label={`${lead ? '👑 ' : ''}${name}`} a11y={lead ? `${name}, you lead` : name} onPress={() => setPicked(name)} />;
              })}
            </View>
          ) : null}
          <Card style={styles.table}>
            {rows.map((r) => (
              <Row key={r.id} row={r} />
            ))}
            {rows.length ? null : <Text style={[ui.line, { padding: 12 }]}>No exercise in common yet. Lifts that two of you have done show up here.</Text>}
          </Card>
          <Text style={styles.note}>{NOTES[view]}</Text>
        </>
      )}
      {live.error ? (
        <Text style={accountStyles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Button label="Invite a friend" onPress={() => Share.share({ message: invitation(board.code) }).catch(() => {})} />
      {live.busy || leaving ? (
        <ActivityIndicator color={colors.muted} style={{ height: 50, marginTop: 10 }} />
      ) : (
        <Button
          label="Leave the group"
          outline
          color={colors.danger}
          onPress={() => askDelete('Leave the group?', 'Your name and scores are deleted for everyone. Your workouts stay here.', 'Leave', leave)}
          style={{ marginTop: 10 }}
        />
      )}
      <Text style={[styles.note, { marginTop: 14, marginBottom: 0 }]}>
        {alone ? '' : `Code ${codeText(board.code)} · `}
        {updatedText(board.at, today)}
      </Text>
    </Frame>
  );
}

function Row({ row: { rank, name, me, value, sub } }) {
  return (
    <View style={[styles.row, me && styles.mine]} accessible accessibilityLabel={`${rank ? `${rank}. ` : ''}${me ? `You, ${name}` : name}, ${value}, ${sub}`}>
      <Text style={MEDALS[rank - 1] ? styles.medal : styles.rank} maxFontSizeMultiplier={1.2}>
        {MEDALS[rank - 1] || rank || ''}
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
          {me ? <Text style={styles.you}> · you</Text> : null}
        </Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = accentStyles(() => ({
  table: { padding: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 13 },
  mine: { backgroundColor: colors.accentSoft },
  medal: { width: 32, fontSize: 22, textAlign: 'center' },
  rank: { width: 32, color: colors.muted, fontSize: 16, textAlign: 'center', ...numBold },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  you: { color: colors.muted, fontSize: 14, fontWeight: '500' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 1, ...num },
  value: { color: colors.text, fontSize: 16, ...numBold },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: 16, paddingHorizontal: 8 },
  code: { color: colors.text, fontSize: 30, marginVertical: 10, ...pixel },
}));
