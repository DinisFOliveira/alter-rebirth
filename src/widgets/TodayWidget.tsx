import { Circle, HStack, Image, Link, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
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

/**
 * Calories left and macros eaten today. The wide size also has a scan and an add button.
 * The frame all the widgets share: the plain #1C1C1E of iOS's own dark widgets, since iOS lights it from above by
 * itself (a gradient of ours on top of that looked washed out), and everything reaching the same margin on every side.
 */
function Today(props: TodayProps, env: WidgetEnvironment) {
  'widget';

  const grey = '#EBEBF599';
  const track = '#FFFFFF26';
  const wide = env.widgetFamily === 'systemMedium';
  const line = wide ? 10 : 9;

  // The ring is as tall as the widget lets it be, a size only iOS knows. So the part you have eaten can't be a dash,
  // which needs its length: it is a gradient that ends all at once, with a dot at each end to round it.
  const steps = 180;
  const eaten = props.progress > 0 ? Math.min(steps, Math.max(1, Math.round(props.progress * steps))) : 0;
  const circle = (content: any, turn = 0) => (
    <Circle modifiers={[foregroundStyle('#00000000'), strokeBorder({ content, shape: 'circle', style: { lineWidth: line } }), rotationEffect(turn)]} />
  );
  const end = (turn: number) => (
    <Circle
      modifiers={[
        foregroundStyle(props.color),
        frame({ width: line, height: line }),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'top' }),
        rotationEffect(turn),
      ]}
    />
  );
  const arc = Array.from({ length: steps + 1 }, (_, i) => (i <= eaten ? props.color : `${props.color}00`));
  const ring = (
    <ZStack modifiers={[aspectRatio({ ratio: 1, contentMode: 'fit' })]}>
      {circle(track)}
      {eaten === steps ? circle(props.color) : null}
      {eaten > 0 && eaten < steps ? circle({ type: 'angularGradient', colors: arc, center: { x: 0.5, y: 0.5 } }, -90) : null}
      {eaten > 0 && eaten < steps ? end(0) : null}
      {eaten > 0 && eaten < steps ? end((eaten * 360) / steps) : null}
      <VStack spacing={0} modifiers={[padding({ all: line + 6 })]}>
        <Text modifiers={[font({ size: wide ? 30 : 24, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.6)]}>
          {props.figure}
        </Text>
        <Text modifiers={[font({ size: wide ? 12 : 11 }), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.8)]}>{props.caption}</Text>
      </VStack>
    </ZStack>
  );
  const root = [widgetURL('alterrebirth://widget/diary'), frame({ maxWidth: Infinity, maxHeight: Infinity }), containerBackground('#1C1C1E', 'widget')];

  if (!wide) {
    return (
      <VStack spacing={8} modifiers={root}>
        {ring}
        <HStack spacing={8}>
          {props.macros.map((m) => (
            <HStack key={m.label} spacing={2}>
              <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), foregroundStyle(m.color)]}>{m.short}</Text>
              <Text modifiers={[font({ size: 12, weight: 'medium', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.8)]}>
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
  // The space left goes between the rows, so the first starts and the last ends level with the ring.
  return (
    <HStack spacing={18} modifiers={root}>
      {ring}
      <VStack alignment="leading" spacing={0}>
        <HStack spacing={8}>
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), kerning(0.6), foregroundStyle(grey), lineLimit(1)]}>TODAY</Text>
          <Spacer minLength={0} />
          {button('barcode.viewfinder', 'Scan barcode', 'scan')}
          {button('plus', 'Log food', 'log')}
        </HStack>
        {props.macros.map((m) => (
          <VStack key={m.label} alignment="leading" spacing={4}>
            <Spacer minLength={0} />
            <HStack spacing={4}>
              <Text modifiers={[font({ size: 13 }), foregroundStyle(grey), lineLimit(1)]}>{m.label}</Text>
              <Spacer minLength={4} />
              <Text modifiers={[font({ size: 13, weight: 'medium', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.8)]}>
                {m.amount}
              </Text>
            </HStack>
            <ProgressView
              value={Math.min(1, Math.max(0, m.progress))}
              modifiers={[tint(m.color), frame({ height: 4 }), background('#FFFFFF17', shapes.capsule())]}
            />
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
