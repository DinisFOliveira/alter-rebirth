import { Box, Column, Image, LazyColumn, Row, Text } from '@expo/ui/jetpack-compose';
import { clickable, fillMaxSize, fillMaxWidth, height, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

/** As on the iPhone's (HabitsWidget.tsx). `icon` is the file:// address of its picture, '' to show the emoji. */
export type HabitDot = { key: string; name: string; tap: boolean; icon: string; emoji: string; done: boolean; progress: number };

/** The last touch of a circle on a day: how it left it, and when (ms). */
type Tap = { key: string; day: string; done: boolean; at: number };

export type HabitsProps = {
  /** Today and the next days: Android has no list of what to show when, so the widget looks at the calendar itself. */
  days?: { day: string; habits: HabitDot[] }[];
  taps?: Tap[];
  /** Said in the middle when there is no habit. */
  empty?: string;
  /** In dp, written by modules/habits-widget each time it is placed or stretched. */
  size?: { width: number; height: number };
};

/**
 * Today's habits as circles that fill up, in the app's order, as big as the widget has room for. When not even the smallest
 * fit, it scrolls. Touching a circle ticks it right there, with the app closed; anywhere else opens the app.
 * The pictures named habit_… are drawables made by plugins/with-android.js: Android's widgets have no way to draw a ring.
 */
function Habits(props: HabitsProps) {
  'widget';

  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const days = props.days || [];
  // Not opened for days: the last one it knows, as a new day. What was ticked on it was for that day.
  const last = days[days.length - 1];
  const shown = days.find((d) => d.day === today) || (last ? { day: today, habits: last.habits.map((h) => (h.tap ? { ...h, done: false } : h)) } : null);
  const habits = shown ? shown.habits : [];

  const open = { $type: 'openURL', url: 'alterrebirth://widget/habits' };
  const card = <Image key="card" source={{ uri: 'habit_card' }} contentScale="fillBounds" contentDescription={null} modifiers={[fillMaxSize()]} />;
  if (!shown || !habits.length) {
    return (
      <Box contentAlignment="center" modifiers={[fillMaxSize(), open]}>
        {card}
        <Text color="#EBEBF599" style={{ fontSize: 15, textAlign: 'center' }}>
          {props.empty || 'Open Alter Rebirth to see your habits here.'}
        </Text>
      </Box>
    );
  }

  const edge = 10;
  const wide = (props.size ? props.size.width : 320) - edge * 2;
  const high = (props.size ? props.size.height : 180) - edge * 2;
  // The biggest circles that fit. Android draws at most 10 in a row and 10 rows.
  const grid = (s: number) => {
    const across = Math.max(1, Math.min(10, habits.length, Math.floor(wide / (s + 8))));
    const down = Math.ceil(habits.length / across);
    return { dot: s, columns: across, rows: down, fits: down <= 10 && down * (s + 8) <= high };
  };
  let best = grid(64);
  while (!best.fits && best.dot > 36) best = grid(best.dot - 2);
  const scrolls = !best.fits;
  const { dot, columns, rows } = scrolls ? grid(44) : best;
  const cell = { width: Math.floor(wide / columns), height: scrolls ? dot + 10 : Math.min(dot + 24, Math.floor(high / rows)) };

  // The other days stay as they are. A tap only counts on the day it was made.
  const touched = (h: HabitDot) => ({
    days: [
      { day: today, habits: habits.map((x) => (x.key === h.key ? { ...x, done: !h.done } : x)) },
      ...days.filter((d) => d.day > today),
    ],
    taps: [...(props.taps || []).filter((t) => t.key !== h.key || t.day !== today), { key: h.key, day: today, done: !h.done, at: now.getTime() }],
  });
  const circle = (h: HabitDot) => (
    <Box
      key={h.key}
      contentAlignment="center"
      modifiers={h.tap ? [size(cell.width, cell.height), { ...clickable(() => touched(h)), target: h.key }] : [size(cell.width, cell.height)]}
    >
      <Image
        source={{ uri: h.done ? 'habit_done' : `habit_part_${Math.round(Math.min(1, Math.max(0, h.progress)) * 20)}` }}
        contentDescription={`${h.name}, ${h.done ? 'done' : 'not done'}`}
        modifiers={[size(dot, dot)]}
      />
      {h.icon ? (
        <Image source={{ uri: h.icon }} tint={h.done ? '#1C1C1E' : '#FFFFFF'} contentDescription={null} modifiers={[size(dot, dot)]} />
      ) : (
        <Text style={{ fontSize: Math.round(dot * 0.42) }}>{h.emoji}</Text>
      )}
    </Box>
  );
  const lines = Array.from({ length: rows }, (_, i) => (
    <Row key={`line${i}`} modifiers={[width(cell.width * columns), height(cell.height)]}>
      {habits.slice(i * columns, (i + 1) * columns).map(circle)}
    </Row>
  ));

  return (
    <Box contentAlignment="center" modifiers={[fillMaxSize(), open]}>
      {card}
      {scrolls ? (
        <LazyColumn horizontalAlignment="center" modifiers={[fillMaxWidth(), height(high)]}>
          {lines}
        </LazyColumn>
      ) : (
        <Column>{lines}</Column>
      )}
    </Box>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<HabitsProps>('HabitsWidget', Habits, {});
