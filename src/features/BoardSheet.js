import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Share, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles, Safe, updatedText } from './AccountFrame';
import { codeText, invitation, latestRecords, pastWeeks, readCode, standing } from './board';
import { joinGroup, leaveGroup, startGroup } from './boardApi';
import BoardBody from './BoardBody';
import { useBoardOpen } from './boardLive';
import { monthName } from './cardRules';
import { Button, Card, Segments } from './components';
import { metalOf } from './metals';
import { askDelete, dayName, moneyStyles as ui, TextLink } from './moneyUi';
import { ANDROID, NEWEST_APK } from './phone';
import { shortDate } from './plan';
import { looks, monthDays, raceOf } from './race';
import RaceChart, { Badge } from './RaceChart';
import { useStore } from './store';
import { accentStyles, colors, num, numBold, pixel } from './theme';

const VIEWS = [
  ['week', 'Week'],
  ['body', 'Body'],
  ['month', 'Records'],
];
const NOTES = {
  week: 'By sets, warm-ups left out. Every Monday starts at zero.',
  body: 'By your best sets of the last 12 weeks: stop training a muscle and someone else takes it. A coloured edge means that friend is close to taking it.',
  month: 'A record is beating your own best on an exercise, so the strongest has no head start. It starts again every month.',
};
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
        Only people with the code see it: your name here, your best sets, your records and how much you train. Your weight, food, habits and money are never shared. It gives no XP.
      </Safe>
    </Frame>
  );
}

function Group({ board, live, today, onClose }) {
  const { exitBoard } = useStore();
  const [view, setView] = useState('week');
  const [leaving, setLeaving] = useState(false);
  const [one, setOne] = useState(null); // whose line stands out
  useBoardOpen(live, !!board.sample);
  const look = looks(board);
  const table = (rows) => (
    <View style={styles.table}>
      {rows.map((r) => (
        <Row key={r.id} row={r} look={look[r.id]} picked={r.id === one} onPress={view === 'body' ? null : () => setOne(r.id === one ? null : r.id)} />
      ))}
    </View>
  );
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
          {view === 'body' ? <BoardBody board={board} look={look} today={today} table={table} /> : <Race key={view} board={board} look={look} view={view} today={today} one={one} table={table} />}
          {view === 'week' ? <Winners board={board} look={look} today={today} /> : null}
          {view === 'month' ? <Feed board={board} look={look} today={today} /> : null}
          <Text style={styles.note}>{NOTES[view]}</Text>
        </>
      )}
      {live.error ? (
        <Text style={accountStyles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Button label="Invite a friend" outline={!alone} color={alone ? undefined : colors.accentText} onPress={() => Share.share({ message: invitation(board.code, { android: NEWEST_APK, needsLink: ANDROID }) }).catch(() => {})} />
      {leaving ? (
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
        {live.busy ? 'Updating…' : updatedText(board.at, today)}
      </Text>
    </Frame>
  );
}

/** Everyone's line this week or this month, and the table. */
function Race({ board, look, view, today, one, table }) {
  const { rows, lines } = raceOf(board, view, null, today);
  const { place, text } = standing(rows, view);
  const title = view === 'week' ? 'Sets this week' : `Records in ${monthName(today.slice(0, 7))}`;
  const month = today.slice(0, 8);
  return (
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
          <RaceChart
            lines={lines}
            look={look}
            about={view}
            ends={view === 'month' ? [shortDate(`${month}01`), shortDate(`${month}${monthDays(today)}`)] : null}
            picked={lines.some((l) => l.id === one) ? one : null}
            label={`${title}. ${rows.map((r) => `${r.rank}. ${r.name}, ${r.value}`).join('. ')}`}
          />
        </>
      ) : (
        <Text style={ui.line}>{view === 'week' ? 'Nobody trained this week yet. The first set takes the lead.' : `No records in ${monthName(today.slice(0, 7))} yet. Beat your own best on any exercise.`}</Text>
      )}
      {table(rows)}
    </Card>
  );
}

/** Who won each of the last weeks. */
function Winners({ board, look, today }) {
  const weeks = pastWeeks(board, today);
  if (!weeks.some((w) => w.sets)) return null;
  const wins = (id) => weeks.filter((w) => w.ids.includes(id)).length;
  const mine = wins(board.id);
  return (
    <Card>
      <View style={styles.between}>
        <Text style={styles.cardTitle}>Past winners</Text>
        <Text style={styles.sub}>{mine ? `You won ${mine} of ${weeks.length}` : 'None is yours yet'}</Text>
      </View>
      <View style={styles.weeks}>
        {weeks.map((w) => {
          const who = w.ids.includes(board.id) ? board.id : w.ids[0];
          const names = w.ids.map((id) => board.members.find((m) => m.id === id).name).join(' and ');
          return (
            <View key={w.from} style={styles.week} accessible accessibilityLabel={`Week of ${shortDate(w.from)}: ${names ? `${names}, ${w.sets} sets` : 'nobody trained'}`}>
              {who ? <Badge look={look[who]} size={30} ring="transparent" /> : <View style={styles.off} />}
              <Text style={styles.weekSets}>{w.sets || '–'}</Text>
              <Text style={styles.weekDay} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {`${Number(w.from.slice(8))}/${Number(w.from.slice(5, 7))}`}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** The latest records, yours and theirs. */
function Feed({ board, look, today }) {
  const list = latestRecords(board, today);
  if (!list.length) return null;
  return (
    <Card>
      <Text style={styles.cardTitle}>Latest</Text>
      {list.map((n) => (
        <View key={n.key} style={styles.news} accessible accessibilityLabel={`${n.me ? 'You' : n.name}, ${n.lift}, ${n.set}, was ${n.was}, ${dayName(n.day, today)}`}>
          <Badge look={look[n.id]} size={34} ring="transparent" />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              {n.lift}
            </Text>
            <Text style={styles.sub}>{`${n.me ? 'You' : n.name} · ${dayName(n.day, today)}`}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.newsSet}>{n.set}</Text>
            <Text style={styles.sub}>{`was ${n.was}`}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** A place in the table. Tap it and that line stands out. */
function Row({ row: { rank, name, me, value, sub, score, from }, look, picked, onPress }) {
  const metal = from ? metalOf(score) : null; // only for a muscle
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected: picked }}
      accessibilityLabel={`${rank ? `${rank}. ` : ''}${me ? `You, ${name}` : name}, ${value}, ${metal ? `${metal.name}, ` : ''}${sub}`}
      accessibilityHint={onPress ? 'Shows only this line' : undefined}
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
        <Text style={styles.sub} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.value}>{value}</Text>
        {metal ? <Text style={[styles.metal, { color: metal.color }]}>{metal.name}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  weeks: { flexDirection: 'row', marginTop: 14, marginHorizontal: -4 },
  week: { flex: 1, alignItems: 'center', gap: 3 },
  off: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.borderHi, borderStyle: 'dashed' },
  weekSets: { color: colors.text, fontSize: 14, ...numBold },
  weekDay: { color: colors.muted, fontSize: 11, ...num },
  news: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  newsSet: { color: colors.text, fontSize: 15, ...numBold },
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
  metal: { fontSize: 13, fontWeight: '700', marginTop: 1 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: 16, paddingHorizontal: 8 },
  code: { color: colors.text, fontSize: 30, marginVertical: 10, ...pixel },
}));
