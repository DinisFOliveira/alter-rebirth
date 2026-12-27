import { Button, Circle, HStack, Image, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityHint,
  accessibilityLabel,
  buttonStyle,
  containerBackground,
  contentShape,
  font,
  foregroundStyle,
  frame,
  grayscale,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  opacity,
  renderingMode,
  resizable,
  rotationEffect,
  shapes,
  strokeBorder,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/**
 * One circle. `icon` is the file:// address of its picture, '' to show the emoji; `progress` is how far
 * steps or water are, 0 for the other habits. `tap`: touching it ticks it, or takes the tick back; the others open the app.
 */
export type HabitDot = { key: string; name: string; tap: boolean; icon: string; emoji: string; short: string; done: boolean; core: boolean; progress: number };

/** The last touch of a circle on a day: how it left it, and when (ms). */
type Tap = { key: string; day: string; done: boolean; at: number };

type Group = { title: string; habits: HabitDot[] };

/** One day, worked out by the app (features/widgetData.js). Never null: iOS can't store it. */
export type HabitsProps = {
  groups: Group[];
  /** The day it is about, "2026-12-26", and what you touched since the app wrote it (features/widgetTicks.js reads it). */
  day: string;
  taps: Tap[];
  /** The last day the app wrote: iOS goes on showing it until the app is opened again. */
  last?: boolean;
  /** Said in the middle when there is no habit. */
  empty: string;
};

/** What "Edit Widget" offers (app.json). */
export type HabitsOptions = { habits: 'all' | 'core'; names: boolean };

/**
 * Today's habits as circles that fill up, in the app's four parts of the day, each in a box of its own. What a full box
 * has no room for goes to the one next to it, so every habit always shows, still in the app's order. Only adding, moving
 * or removing a habit changes the places, never a tick. Edit Widget (hold the widget) can leave only the core habits, or
 * name the parts.
 * Touching a circle ticks it right there, with the app closed: iOS runs `onPress`, keeps what it gives back in the props and
 * draws again. Anywhere else opens the app.
 */
function Habits(props: HabitsProps, env: WidgetEnvironment<HabitsOptions>) {
  'widget';

  const options = env.configuration;
  // Not opened for days: each day after the last one starts with nothing ticked.
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const late = props.last === true && today > props.day;
  const day = late ? today : props.day;
  const everything = late ? props.groups.map((g) => ({ ...g, habits: g.habits.map((h) => (h.tap ? { ...h, done: false } : h)) })) : props.groups;
  let groups = everything;
  if (options && options.habits === 'core') {
    const core = groups.map((g) => ({ ...g, habits: g.habits.filter((h) => h.core) })).filter((g) => g.habits.length);
    // Without any core habit yet, all of them beat an empty widget.
    if (core.length) groups = core;
  }
  // Tinted and clear Home Screens draw everything in one colour, where an emoji is only a blob.
  const oneColour = !!env.widgetRenderingMode && env.widgetRenderingMode !== 'fullColor';

  const all = groups.flatMap((g) => g.habits);
  const most = Math.max(0, ...groups.map((g) => g.habits.length));
  const named = !!options && options.names === true;
  // Two columns of three for each part of the day, three columns when one is longer. One row of
  // parts has room for bigger circles. More habits than that have room for: more columns of smaller ones.
  const oneRow = groups.length <= 2;
  let columns = !oneRow && most > 6 ? 3 : 2;
  let rows = oneRow ? 5 : 3;
  let size = oneRow ? (most > 6 ? 50 : 62) : named || columns === 3 ? 40 : 45;
  while (all.length > groups.length * columns * rows) {
    columns += 1;
    // As wide and as high as three columns of three, or as five of the big ones when there is one row of parts.
    size = Math.min(size, Math.floor(139 / columns) - 5);
    rows = Math.max(rows, Math.floor((oneRow ? 278 : 139) / (size + 5)));
  }
  const gap = named ? 6 : size < 40 ? 5 : 7;
  const line = size * 0.08;
  const around = Math.PI * (size - line);

  // Done, a circle is solid white with its icon in black. In one colour that would hide the icon.
  const ink = (h: HabitDot) => (h.done && !oneColour ? '#1C1C1E' : '#FFFFFF');
  const ring = (content: string, part?: number) => (
    <Circle
      modifiers={[
        foregroundStyle('#00000000'),
        strokeBorder({ content, shape: 'circle', style: part ? { lineWidth: line, dash: [part * around, around] } : { lineWidth: line } }),
        rotationEffect(-90),
      ]}
    />
  );
  const face = (h: HabitDot) => (
    <ZStack key={h.key} modifiers={h.tap ? [frame({ width: size, height: size }), contentShape(shapes.circle())] : [frame({ width: size, height: size })]}>
      {h.done ? <Circle modifiers={[foregroundStyle('#FFFFFF'), opacity(oneColour ? 0.35 : 1)]} /> : ring('#FFFFFF4D')}
      {!h.done && h.progress > 0 ? ring('#FFFFFF', h.progress) : null}
      {h.icon ? (
        <Image uiImage={h.icon} modifiers={[renderingMode('template'), resizable(), foregroundStyle(ink(h)), frame({ width: size, height: size })]} />
      ) : (
        <Text modifiers={[font({ size: Math.round(size * (oneColour ? 0.34 : 0.45)), weight: 'semibold', design: 'rounded' }), foregroundStyle(ink(h)), lineLimit(1), grayscale(1)]}>
          {oneColour ? h.short : h.emoji}
        </Text>
      )}
    </ZStack>
  );
  // All of the day goes in, also the habits this widget leaves out.
  const touched = (h: HabitDot) => ({
    day,
    groups: everything.map((g) => ({ ...g, habits: g.habits.map((x) => (x.key === h.key ? { ...x, done: !h.done } : x)) })),
    taps: [...(props.taps || []).filter((t) => t.key !== h.key || t.day !== day), { key: h.key, day, done: !h.done, at: now.getTime() }],
  });
  const circle = (h: HabitDot) =>
    h.tap ? (
      <Button
        key={h.key}
        target={h.key}
        onPress={() => touched(h)}
        modifiers={[buttonStyle('plain'), accessibilityLabel(`${h.name}, ${h.done ? 'done' : 'not done'}`), accessibilityHint(h.done ? 'Takes the tick back' : 'Ticks it')]}
      >
        {face(h)}
      </Button>
    ) : (
      face(h)
    );

  // What a full box has no room for moves on to the next one and, from the last, back to the one before. The habits
  // stay in the order they have in the app: only the place where a box ends moves.
  const box = columns * rows;
  const sizes = groups.map((g) => g.habits.length);
  for (let i = 0; i < sizes.length - 1; i += 1) {
    const over = Math.max(0, sizes[i] - box);
    sizes[i] -= over;
    sizes[i + 1] += over;
  }
  for (let i = sizes.length - 1; i > 0; i -= 1) {
    const over = Math.max(0, sizes[i] - box);
    sizes[i] -= over;
    sizes[i - 1] += over;
  }
  let from = 0;
  const boxes = groups.map((g, i) => {
    from += sizes[i];
    return { ...g, habits: all.slice(from - sizes[i], from) };
  });

  const group = (g: Group) => {
    const done = g.habits.filter((h) => h.done).length;
    const cells = g.habits.map(circle);
    const lines = [];
    for (let i = 0; i < cells.length; i += columns) {
      lines.push(
        <HStack key={`${i}`} spacing={gap}>
          {cells.slice(i, i + columns)}
        </HStack>
      );
    }
    return (
      <VStack key={g.title} alignment="leading" spacing={gap}>
        {named ? (
        <HStack spacing={4}>
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle('#EBEBF599'), lineLimit(1), minimumScaleFactor(0.8)]}>{g.title}</Text>
          <Text modifiers={[font({ size: 11, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle(done === g.habits.length ? '#FFFFFF' : '#EBEBF54D'), lineLimit(1)]}>
            {`${done}/${g.habits.length}`}
          </Text>
        </HStack>
        ) : null}
        {lines}
      </VStack>
    );
  };

  const root = [
    widgetURL('alterrebirth://widget/habits'),
    // With circles to touch, each one is read on its own.
    accessibilityElement(all.some((h) => h.tap) ? 'contain' : 'ignore'),
    accessibilityLabel(all.length ? `Habits, ${all.filter((h) => h.done).length} of ${all.length} done` : props.empty),
    frame({ maxWidth: Infinity, maxHeight: Infinity }),
    containerBackground('#1C1C1E', 'widget'),
  ];
  if (!all.length) {
    return (
      <VStack modifiers={root}>
        <Text modifiers={[font({ size: 15, weight: 'medium' }), foregroundStyle('#EBEBF599'), multilineTextAlignment('center')]}>{props.empty}</Text>
      </VStack>
    );
  }

  const pairs = [boxes.slice(0, 2), boxes.slice(2)].filter((p) => p.length);
  return (
    <VStack spacing={named ? 14 : 20} modifiers={root}>
      {pairs.map((pair) => (
        <HStack key={pair[0].title} alignment="top" spacing={0}>
          {pair.map((g) => (
            <VStack key={g.title} modifiers={[frame({ maxWidth: Infinity })]}>
              {group(g)}
            </VStack>
          ))}
        </HStack>
      ))}
    </VStack>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<HabitsProps, HabitsOptions>('HabitsWidget', Habits, {
  groups: [],
  day: '',
  taps: [],
  empty: 'Open Alter Rebirth to see your habits here.',
});
