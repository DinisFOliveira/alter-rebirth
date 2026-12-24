import { Circle, HStack, Image, Link, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  kerning,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  rotationEffect,
  shapes,
  strokeBorder,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** One day, already worded by the app (features/widgetData.js). Never null: iOS can't store it. */
export type TodayProps = {
  figure: string;
  caption: string;
  progress: number;
  color: string;
  macros: { label: string; short: string; amount: string; progress: number; color: string }[];
};

/** Calories left and macros eaten today. The wide size also has a scan and an add button. */
function Today(props: TodayProps, env: WidgetEnvironment) {
  'widget';

  const grey = '#EBEBF599';
  const track = '#7676805C';
  const wide = env.widgetFamily === 'systemMedium';
  const size = wide ? 118 : 104;
  const line = wide ? 9 : 8;
  // The ring is a circle drawn with one long dash: as much of the line as you have eaten.
  const around = Math.PI * (size - line);
  const part = Math.min(1, Math.max(0, props.progress)) * around;

  const ring = (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      <Circle modifiers={[foregroundStyle('#00000000'), strokeBorder({ content: track, shape: 'circle', style: { lineWidth: line } })]} />
      {part > 0 ? (
        <Circle
          modifiers={[
            foregroundStyle('#00000000'),
            strokeBorder({
              content: props.color,
              shape: 'circle',
              style: part >= around ? { lineWidth: line } : { lineWidth: line, lineCap: 'round', dash: [part, around] },
            }),
            rotationEffect(-90),
          ]}
        />
      ) : null}
      <VStack spacing={0} modifiers={[padding({ all: line + 4 })]}>
        <Text modifiers={[font({ size: wide ? 26 : 23, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.6)]}>
          {props.figure}
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundStyle(grey), lineLimit(1)]}>{props.caption}</Text>
      </VStack>
    </ZStack>
  );
  const root = [
    widgetURL('alterrebirth://widget/diary'),
    frame({ maxWidth: Infinity, maxHeight: Infinity }),
    containerBackground({ type: 'linearGradient', colors: ['#3A3A3C', '#242426'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget'),
  ];

  if (!wide) {
    return (
      <VStack spacing={8} modifiers={root}>
        {ring}
        <HStack spacing={8}>
          {props.macros.map((m) => (
            <HStack key={m.label} spacing={2}>
              <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), foregroundStyle(m.color)]}>{m.short}</Text>
              <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1)]}>
                {m.amount.split(' ')[0]}
              </Text>
            </HStack>
          ))}
        </HStack>
      </VStack>
    );
  }

  const button = (symbol: any, label: string, action: string) => (
    <Link destination={`alterrebirth://widget/${action}`} modifiers={[accessibilityLabel(label)]}>
      <Image
        systemName={symbol}
        modifiers={[font({ size: 15, weight: 'medium' }), foregroundStyle('#FFFFFF'), frame({ width: 30, height: 30 }), background('#7676803D', shapes.circle())]}
      />
    </Link>
  );
  return (
    <HStack spacing={16} modifiers={root}>
      {ring}
      <VStack alignment="leading" spacing={8}>
        <HStack spacing={8}>
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), kerning(0.6), foregroundStyle(grey), lineLimit(1)]}>TODAY</Text>
          <Spacer minLength={0} />
          {button('barcode.viewfinder', 'Scan barcode', 'scan')}
          {button('plus', 'Log food', 'log')}
        </HStack>
        {props.macros.map((m) => (
          <VStack key={m.label} alignment="leading" spacing={3}>
            <HStack spacing={4}>
              <Text modifiers={[font({ size: 12 }), foregroundStyle(grey)]}>{m.label}</Text>
              <Spacer minLength={4} />
              <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1)]}>
                {m.amount}
              </Text>
            </HStack>
            <ProgressView value={Math.min(1, Math.max(0, m.progress))} modifiers={[tint(m.color), frame({ height: 4 })]} />
          </VStack>
        ))}
      </VStack>
    </HStack>
  );
}

const EMPTY = (label: string, color: string) => ({ label, short: label[0], amount: '– g', progress: 0, color });

/** Until the app has been opened once there is nothing to show. */
export default createWidget<TodayProps>('TodayWidget', Today, {
  figure: '–',
  caption: 'kcal left',
  progress: 0,
  color: '#5F9DF7',
  macros: [EMPTY('Protein', '#FF8468'), EMPTY('Carbs', '#62BD8B'), EMPTY('Fat', '#FFD15C')],
});
