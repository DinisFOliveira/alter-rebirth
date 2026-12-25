import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { boardLine, myScores, weekTable } from './board';
import { boardOnline } from './boardApi';
import { useBoardLive } from './boardLive';
import BoardSheet from './BoardSheet';
import { Card } from './components';
import { justTapped, onTap } from './links';
import { looks } from './race';
import { Badge } from './RaceChart';
import { PageSheet } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

/** Train: one line about you and your friends, which opens the leaderboard. BoardSync keeps the scores up to date. */
export default function BoardRow({ training, today }) {
  const { state, seenBoard } = useStore();
  const { board } = state;
  const [open, setOpen] = useState(false);
  const mine = myScores(training, today);
  const live = useBoardLive();
  // A notification that a friend passed you was tapped. A moment for the app to be on screen: iOS won't open a sheet over an app still arriving.
  useEffect(() => {
    let timer;
    const stop = onTap('friends', () => {
      if (!justTapped()) return;
      clearTimeout(timer);
      timer = setTimeout(() => setOpen(true), 350);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);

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
