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

/** One day, worked out by the app (features/widgetData.js). Never null: iOS can't store it. */
export type HabitsProps = {
  groups: { title: string; habits: HabitDot[] }[];
  /** Said in the middle when there is no habit. */
  empty: string;
};

/** What "Edit Widget" offers (app.json). */
export type HabitsOptions = { habits: 'all' | 'core'; names: boolean };

/**
 * Today's habits as circles that fill up, in the app's four parts of the day. Edit Widget
 * (hold the widget) can leave only the core habits, or name the groups.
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
  const most = Math.max(0, ...groups.map((g) => g.habits.length));
  const named = !!options && options.names === true;
  // Two columns of three for each part of the day, three columns when one is longer. One row of
  // groups has room for bigger circles.
  const oneRow = groups.length <= 2;
  const columns = !oneRow && most > 6 ? 3 : 2;
  const rows = oneRow ? 5 : 3;
  const size = oneRow ? (most > 6 ? 50 : 62) : named || columns === 3 ? 40 : 44;
  const gap = 6;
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

  const group = (g: { title: string; habits: HabitDot[] }) => {
    const done = g.habits.filter((h) => h.done).length;
    const room = columns * rows;
    let shown = g.habits;
    if (shown.length > room) {
      // What is left to do comes first; the rest is only counted.
      const keep = [...shown.filter((h) => !h.done), ...shown.filter((h) => h.done)].slice(0, room - 1).map((h) => h.key);
      shown = shown.filter((h) => keep.includes(h.key));
    }
    const cells = shown.map(circle);
    if (shown.length < g.habits.length) {
      cells.push(
        <Text key="more" modifiers={[font({ size: Math.round(size * 0.34), weight: 'semibold', design: 'rounded' }), foregroundStyle('#EBEBF599'), frame({ width: size, height: size })]}>
          {`+${g.habits.length - shown.length}`}
        </Text>
      );
    }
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
    accessibilityElement('ignore'),
    accessibilityLabel(all.length ? `Habits, ${all.filter((h) => h.done).length} of ${all.length} done` : props.empty),
    frame({ maxWidth: Infinity, maxHeight: Infinity }),
    containerBackground({ type: 'linearGradient', colors: ['#3A3A3C', '#242426'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget'),
  ];
  if (!all.length) {
    return (
      <VStack modifiers={root}>
        <Text modifiers={[font({ size: 15, weight: 'medium' }), foregroundStyle('#EBEBF599'), multilineTextAlignment('center')]}>{props.empty}</Text>
      </VStack>
    );
  }

  const pairs = [groups.slice(0, 2), groups.slice(2)].filter((p) => p.length);
  return (
    <VStack spacing={named ? 14 : 22} modifiers={root}>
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
  empty: 'Open Alter Rebirth to see your habits here.',
});
