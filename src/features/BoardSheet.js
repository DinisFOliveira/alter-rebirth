import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles, Safe, updatedText } from './AccountFrame';
import { codeText, invitation, liftTable, readCode, sharedLifts, standing } from './board';
import { joinGroup, leaveGroup, startGroup } from './boardApi';
import { Button, Card, Segments } from './components';
import { askDelete, Chip, moneyStyles as ui, TextLink } from './moneyUi';
import { looks, raceOf } from './race';
import RaceChart, { Badge } from './RaceChart';
import { useStore } from './store';
import { accentStyles, colors, num, numBold, pixel } from './theme';

const VIEWS = [
  ['week', 'This week'],
  ['lifts', 'Strength'],
  ['up', 'Progress'],
];
const NOTES = {
  week: 'By sets, warm-ups left out. Every Monday starts at zero.',
  lifts: 'By estimated max: a good set of five counts, so nobody has to risk a single.',
  up: 'Over your last four weeks. Here the strongest has no head start.',
};
const TITLES = { week: 'Sets this week', up: 'Stronger than 4 weeks ago' };
const MOST_LIFTS = 10;
const MEDALS = [colors.gold, '#C9CEDA', '#D08B5B'];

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
        Only people with the code see it: your name here, your best sets, how they grew and this week&apos;s workouts. Your weight, food, habits and money are never shared. It gives no XP.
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
  const [one, setOne] = useState(null); // whose line stands out
  const { rows, lines } = view === 'lifts' && !lift ? { rows: [], lines: [] } : raceOf(board, view, lift, today);
  const look = looks(board);
  const { place, text } = standing(rows, view);
  const title = TITLES[view] || `${lift} · estimated max`;
  const unit = view === 'week' ? '' : view === 'up' ? '%' : rows[0]?.value.endsWith('kg') ? ' kg' : '';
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lifts} contentContainerStyle={styles.liftsIn} accessibilityRole="radiogroup" accessibilityLabel="Exercise">
              {lifts.slice(0, MOST_LIFTS).map((name) => {
                const lead = liftTable(board, name)[0]?.me;
                return <Chip key={name} role="radio" on={name === lift} label={`${lead ? '👑 ' : ''}${name}`} a11y={lead ? `${name}, you lead` : name} onPress={() => setPicked(name)} />;
              })}
            </ScrollView>
          ) : null}
          <Card>
            {lines.length ? (
              <>
                <View style={styles.head}>
                  {place ? <Text style={styles.place}>{place}</Text> : null}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gap}>{text}</Text>
                    <Text style={styles.sub}>{title}</Text>
                  </View>
                </View>
                <RaceChart lines={lines} look={look} view={view} about={`${view} ${lift}`} unit={unit} picked={lines.some((l) => l.id === one) ? one : null} label={`${title}. ${rows.filter((r) => r.rank).map((r) => `${r.rank}. ${r.name}, ${r.value}`).join('. ')}`} />
              </>
            ) : (
              <Text style={ui.line}>{view === 'week' ? 'Nobody trained this week yet. The first set takes the lead.' : view === 'up' ? 'The race starts when someone has two weeks of workouts.' : 'No exercise in common yet. Lifts that two of you have done show up here.'}</Text>
            )}
            <View style={styles.table}>
              {rows.map((r) => (
                <Row key={r.id} row={r} look={look[r.id]} picked={r.id === one} onPress={() => setOne(r.id === one ? null : r.id)} />
              ))}
            </View>
          </Card>
          <Text style={styles.note}>{NOTES[view]}</Text>
        </>
      )}
      {live.error ? (
        <Text style={accountStyles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Button label="Invite a friend" outline={!alone} color={alone ? undefined : colors.accentText} onPress={() => Share.share({ message: invitation(board.code) }).catch(() => {})} />
      {live.busy || leaving ? (
        <ActivityIndicator color={colors.muted} style={{ height: 44, marginTop: 6 }} />
      ) : (
        <View style={{ alignItems: 'center', marginTop: 6 }}>
          <TextLink
            label="Leave the group"
            color={colors.danger}
            onPress={() => askDelete('Leave the group?', 'Your name and scores are deleted for everyone. Your workouts stay here.', 'Leave', leave)}
          />
        </View>
      )}
      <Text style={[styles.note, { marginTop: 6, marginBottom: 0 }]}>
        {alone ? '' : `Code ${codeText(board.code)} · `}
        {updatedText(board.at, today)}
      </Text>
    </Frame>
  );
}

/** A place in the table. Tap it and that line stands out. */
function Row({ row: { rank, name, me, value, sub }, look, picked, onPress }) {
  return (
    <Pressable
      onPress={rank ? onPress : undefined}
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={`${rank ? `${rank}. ` : ''}${me ? `You, ${name}` : name}, ${value}, ${sub}`}
      accessibilityHint={rank ? 'Shows only this line' : undefined}
      style={({ pressed }) => [styles.row, me && styles.mine, picked && { borderColor: look.color }, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.rank, { color: MEDALS[rank - 1] || colors.muted }]} maxFontSizeMultiplier={1.2}>
        {rank || ''}
      </Text>
      <Badge look={look} size={34} ring="transparent" />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
          {me ? <Text style={styles.you}> · you</Text> : null}
        </Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Text style={styles.value}>{value}</Text>
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  lifts: { marginHorizontal: -20, marginBottom: 14, flexGrow: 0 },
  liftsIn: { paddingHorizontal: 20, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  // Not in the pixel font: its 2 looks like an 8.
  place: { color: colors.accentText, fontSize: 36, ...numBold },
  gap: { color: colors.text, fontSize: 18, ...numBold },
  table: { marginTop: 12, marginHorizontal: -8, marginBottom: -8, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 13, borderWidth: 1, borderColor: 'transparent' },
  mine: { backgroundColor: colors.accentSoft },
  rank: { width: 20, fontSize: 18, textAlign: 'center', ...numBold },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  you: { color: colors.muted, fontSize: 14, fontWeight: '500' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 1, ...num },
  value: { color: colors.text, fontSize: 16, ...numBold },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: 16, paddingHorizontal: 8 },
  code: { color: colors.text, fontSize: 30, marginVertical: 10, ...pixel },
}));
