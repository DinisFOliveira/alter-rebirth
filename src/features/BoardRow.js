import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { boardLine, myScores, weekTable } from './board';
import { boardOnline, sendScores } from './boardApi';
import BoardSheet from './BoardSheet';
import { Card } from './components';
import { looks } from './race';
import { Badge } from './RaceChart';
import { PageSheet } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { useLive } from './useLive';

const FRESH = 15 * 60 * 1000;

/** Train: one line about you and your friends, which opens the leaderboard. It keeps your scores up to date by itself. */
export default function BoardRow({ training, today }) {
  const { state, syncBoard, seenBoard } = useStore();
  const { board } = state;
  const [open, setOpen] = useState(false);
  const mine = myScores(training, today);
  const text = JSON.stringify(mine);
  // The sample group (see demo.js) has no server behind it.
  const real = board && !board.sample ? board : null;
  const live = useLive(real?.at, FRESH, async () => syncBoard(real.code, await sendScores(real, mine), text));
  // A finished workout goes out at once: that is when you want to know.
  const { refresh } = live;
  const tried = useRef(real?.sent);
  useEffect(() => {
    if (!real || text === real.sent || text === tried.current) return;
    tried.current = text;
    refresh();
  });

  if (!board && !boardOnline && !__DEV__) return null;
  const line = board ? boardLine(board, today) : 'Who trains more, who is stronger';
  const news = board?.news;
  const look = board?.members.length > 1 ? looks(board) : null;
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${board ? 'Friends' : 'Compete with friends'}. ${line}`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.icon}>
          <Ionicons name="trophy" size={20} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{board ? 'Friends' : 'Compete with friends'}</Text>
          <Text style={[styles.sub, news && { color: news.good ? colors.accent2 : colors.fire }]} numberOfLines={2}>
            {line}
          </Text>
        </View>
        {look ? (
          <View style={styles.faces}>
            {weekTable(board, today)
              .slice(0, 4)
              .map((r, i) => (
                <View key={r.id} style={{ marginLeft: i ? -8 : 0, zIndex: 9 - i }}>
                  <Badge look={look[r.id]} size={26} />
                </View>
              ))}
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
      <PageSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          if (news) seenBoard();
        }}
      >
        <BoardSheet mine={mine} live={live} today={today} onClose={() => setOpen(false)} />
      </PageSheet>
    </Card>
  );
}

const styles = accentStyles(() => ({
  card: { paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 14 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: `${colors.gold}22`, alignItems: 'center', justifyContent: 'center' },
  faces: { flexDirection: 'row' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 14, marginTop: 1 },
}));
