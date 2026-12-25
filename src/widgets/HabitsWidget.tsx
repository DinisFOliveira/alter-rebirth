import { Circle, HStack, Image, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityLabel,
  containerBackground,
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
  strokeBorder,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/**
 * One circle. `icon` is the file:// address of its picture, '' to show the emoji; `progress` is how far
 * steps or water are, 0 for the other habits.
 */
export type HabitDot = { key: string; icon: string; emoji: string; short: string; done: boolean; core: boolean; progress: number };

type Group = { title: string; habits: HabitDot[] };

/** One day, worked out by the app (features/widgetData.js). Never null: iOS can't store it. */
export type HabitsProps = {
  groups: Group[];
  /** Said in the middle when there is no habit. */
  empty: string;
  /** The size of the large widget on this phone, in points (largeWidget in features/widgetData.js). */
  room: { w: number; h: number };
};

/** What "Edit Widget" offers (app.json). */
export type HabitsOptions = { habits: 'all' | 'core'; names: boolean };

/**
 * Today's habits as circles that fill up, in the app's four parts of the day. Every habit always shows: a long part
 * takes the columns a short one leaves free, and the circles are as big as the room allows. Only adding, moving or
 * removing a habit changes the places, never a tick. Edit Widget (hold the widget) can leave only the core habits, or
 * name the parts.
 */
function Habits(props: HabitsProps, env: WidgetEnvironment<HabitsOptions>) {
  'widget';

  const options = env.configuration;
  let groups = props.groups;
  if (options && options.habits === 'core') {
    const core = groups.map((g) => ({ ...g, habits: g.habits.filter((h) => h.core) })).filter((g) => g.habits.length);
    // Without any core habit yet, all of them beat an empty widget.
    if (core.length) groups = core;
  }
  // Tinted and clear Home Screens draw everything in one colour, where an emoji is only a blob.
  const oneColour = !!env.widgetRenderingMode && env.widgetRenderingMode !== 'fullColor';

  const all = groups.flatMap((g) => g.habits);
  const named = !!options && options.names === true;
  const pairs = [groups.slice(0, 2), groups.slice(2)].filter((p) => p.length);

  // No [a, b] = … in here: Babel may turn it into a helper from outside, which a widget doesn't have.
  // The parts sit two by two. The line between left and right is the same for both pairs and moves to where it leaves
  // the biggest circles; one row less is worth circles 3 points smaller, since full rows look better than long columns.
  const room = props.room || { w: 338, h: 354 }; // what an older version of the app left has none
  const margin = env.widgetContentMargins || { top: 16, bottom: 16, leading: 16, trailing: 16 };
  const width = room.w - margin.leading - margin.trailing;
  const height = room.h - margin.top - margin.bottom;
  const gap = 7;
  const apart = 20;
  const heading = named ? 20 : 0;
  const narrow = named ? 2 : 1; // the columns a part needs: its name doesn't fit over one
  let plan = { size: 14, alone: 14, left: 7, right: 7, worth: -Infinity };
  for (let size = 62; size >= 14; size -= 1) {
    const alone = Math.floor((width + gap) / (size + gap));
    const both = Math.floor((width - apart + 2 * gap) / (size + gap));
    for (let left = narrow; left <= both - narrow; left += 1) {
      const right = both - left;
      const rows = pairs
        .map((p) => (p[1] ? Math.max(Math.ceil(p[0].habits.length / left), Math.ceil(p[1].habits.length / right)) : Math.ceil(p[0].habits.length / alone)))
        .reduce((sum, n) => sum + n, 0);
      const tall = rows * (size + gap) + pairs.length * (heading - gap) + (pairs.length - 1) * apart;
      const worth = size - 3 * rows - Math.abs(left - right) / 100; // all the same, both sides even
      if (tall <= height && worth > plan.worth) plan = { size, alone, left, right, worth };
    }
  }
  const { size } = plan;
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
  const circle = (h: HabitDot) => (
    <ZStack key={h.key} modifiers={[frame({ width: size, height: size })]}>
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

  /** A part of the day in so many columns, as wide as the longest of its side. */
  const part = (g: Group, columns: number, side: Group[]) => {
    const done = g.habits.filter((h) => h.done).length;
    const wide = Math.max(narrow, Math.min(columns, Math.max(...side.map((s) => s.habits.length))));
    const lines = [];
    for (let i = 0; i < g.habits.length; i += columns) {
      lines.push(
        <HStack key={`${i}`} spacing={gap}>
          {g.habits.slice(i, i + columns).map(circle)}
        </HStack>
      );
    }
    return (
      <VStack key={g.title} alignment="leading" spacing={gap} modifiers={[frame({ width: wide * (size + gap) - gap, alignment: 'leading' })]}>
        {named ? (
          <HStack spacing={4} modifiers={[frame({ height: heading - gap })]}>
            <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle('#EBEBF599'), lineLimit(1), minimumScaleFactor(0.7)]}>{g.title}</Text>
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
    accessibilityElement('ignore'),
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

  const twos = pairs.filter((p) => p.length > 1);
  return (
    <VStack alignment="leading" spacing={apart} modifiers={root}>
      {pairs.map((p) =>
        p[1] ? (
          <HStack key={p[0].title} alignment="top" spacing={apart}>
            {part(p[0], plan.left, twos.map((t) => t[0]))}
            {part(p[1], plan.right, twos.map((t) => t[1]))}
          </HStack>
        ) : (
          part(p[0], plan.alone, p)
        )
      )}
    </VStack>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<HabitsProps, HabitsOptions>('HabitsWidget', Habits, {
  groups: [],
  empty: 'Open Alter Rebirth to see your habits here.',
  room: { w: 338, h: 354 },
});
