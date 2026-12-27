import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Scene } from './GardenScene';
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { firstDay, gardenNews, statsOn } from './gardenDays';
import { kindIn, plantHeight } from './gardenPlants';
import { guestsOn } from './gardenGuests';
import { skyAt } from './gardenSky';
import { habitStats } from './habitStats';
import { useNow } from './now';
import Scrub from './Scrub';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, pixelBold } from './theme';

const FILM = 9000; // the whole of it, played
const FRAME = 70;
const NEWS_STAYS = 6; // days of the film
const NOON = 13;
const KNOB = 28;

/** The garden, from its first day to today: drag a finger over it, or let it play. */
export default function GardenYear({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      {visible ? <Body onClose={onClose} /> : null}
    </PageSheet>
  );
}

function Body({ onClose }) {
  const { state } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen, 640);
  const [film] = useState(() => {
    const list = state.habits.map((habit) => ({ habit, stats: habitStats(state, habit, today), kind: kindIn(state.habits, habit) }));
    const from = firstDay(list, today);
    return { list, sizes: list.map((p) => plantHeight(Math.max(1, ...p.stats.series.map((s) => s.stage)), p.kind)), from, last: daysBetween(from, today), ...gardenNews(state, list, from, today) };
  });
  const { list, sizes, from, last, news, perfects } = film;
  const [at, setAt] = useState(0);
  const [play, setPlay] = useState(true);
  const over = at >= last;
  const playing = play && !over;

  useEffect(() => {
    if (!playing) return undefined;
    const step = Math.max(1, Math.round(last / (FILM / FRAME)));
    // A short story isn't shown at a run.
    const id = setInterval(() => setAt((n) => Math.min(last, n + step)), Math.max(FRAME, Math.min(260, FILM / (last || 1))));
    return () => clearInterval(id);
  }, [playing, last]);

  // On the bar the day is where the finger is; over the garden it goes from the day you were on.
  const start = useRef(0);
  const [held, setHeld] = useState(false);
  const grab = () => {
    start.current = at;
    setPlay(false);
    Haptics.selectionAsync().catch(() => {});
  };
  const go = (part) => {
    const next = Math.round(Math.max(0, Math.min(1, part)) * last);
    // A small bump at each end, where there is no more.
    if (next !== at && (next === 0 || next === last)) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAt(next);
  };

  const day = shiftDay(from, at);
  const date = parseDay(day);
  const rain = !!state.badDays?.[day];
  const noon = new Date(date);
  noon.setHours(NOON, 0, 0, 0);
  const seen = list.map((p) => ({ ...p, stats: statsOn(p.stats, day) }));
  const plants = seen.filter((p) => p.stats).length;
  const grown = seen.filter((p) => p.stats?.stage === 4).length;
  // The news of a day stays up for a moment, or it would go by unread. Standing still, only that day's own.
  let said = null;
  for (let n = 0; n < (playing || held ? NEWS_STAYS : 1) && !said; n += 1) said = news[shiftDay(day, -n)] ?? null;
  const facts = [
    [plants, plants === 1 ? 'plant' : 'plants'],
    [grown, 'fully grown'],
    [perfects[day] ?? 0, perfects[day] === 1 ? 'perfect day' : 'perfect days'],
  ];
  const again = () => {
    Haptics.selectionAsync().catch(() => {});
    if (over) setAt(0);
    setPlay(!playing);
  };
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Your garden, day by day</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={{ paddingBottom: 48 }} scrollEnabled={false}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={`Day ${at + 1}. ${facts.map((f) => f.join(' ')).join(', ')}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (setPlay(false), setAt((n) => Math.max(0, Math.min(last, n + (e.nativeEvent.actionName === 'increment' ? 7 : -7)))))}>
        <Scrub onStart={grab} onAt={(_, by) => last && go(start.current / last + by)} style={{ alignItems: 'center' }}>
          <Scene list={seen} sizes={sizes} width={width} sky={day === today ? skyAt(now, rain) : skyAt(noon, rain)} here={guestsOn(state, day).here} rain={rain} tag="year" />
        </Scrub>
        <View style={styles.under}>
          <Text style={styles.day}>Day {at + 1}</Text>
          <Text style={styles.date}>{date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
          <Scrub
            now
            inset={KNOB / 2}
            onStart={() => {
              grab();
              setHeld(true);
            }}
            onAt={go}
            onEnd={() => setHeld(false)}
            style={styles.bar}
          >
            <View style={styles.track} pointerEvents="none">
              <View style={[styles.fill, { width: `${last ? (at / last) * 100 : 100}%` }]} />
              <View style={[styles.knob, { left: `${last ? (at / last) * 100 : 100}%` }, held && styles.held]} />
            </View>
          </Scrub>
          <Text style={styles.news} numberOfLines={1}>
            {said ?? ' '}
          </Text>
          <View style={styles.facts}>
            {facts.map(([n, words]) => (
              <View key={words.split(' ')[0]} style={styles.fact}>
                <Text style={styles.number}>{n}</Text>
                <Text style={styles.words}>{words}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
      <Pressable onPress={again} accessibilityRole="button" style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}>
        <Ionicons name={playing ? 'pause' : over ? 'refresh' : 'play'} size={20} color={colors.accentText} />
        <Text style={styles.playText}>{playing ? 'Pause' : over ? 'Play again' : 'Play'}</Text>
      </Pressable>
    </SheetScroll>
  );
}

const styles = accentStyles(() => ({
  under: { paddingHorizontal: 30, paddingTop: 18, alignItems: 'center' },
  day: { color: colors.text, fontSize: 34, ...pixelBold },
  date: { color: colors.muted, fontSize: 15, marginTop: 2, ...num },
  // Much taller than what is drawn: anywhere near it is on it.
  bar: { alignSelf: 'stretch', height: 60, justifyContent: 'center', paddingHorizontal: KNOB / 2, marginHorizontal: -KNOB / 2, marginTop: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.cardAlt },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#2BD9A6' },
  knob: { position: 'absolute', top: 4 - KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, marginLeft: -KNOB / 2, backgroundColor: '#FFFFFF' },
  held: { transform: [{ scale: 1.25 }] },
  news: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 6, minHeight: 20 },
  facts: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 16 },
  fact: { flex: 1, alignItems: 'center' },
  number: { color: colors.text, fontSize: 24, fontWeight: '800', ...num },
  words: { color: colors.muted, fontSize: 13, marginTop: 1 },
  play: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TAP + 6, marginTop: 14, alignSelf: 'center', paddingHorizontal: 26, borderRadius: 14, borderWidth: 1, borderColor: colors.borderHi },
  playText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
}));
