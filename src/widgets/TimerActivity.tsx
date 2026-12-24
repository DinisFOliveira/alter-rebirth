import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import type { SFSymbol } from 'sf-symbols-typescript';

/** A countdown worked out by the app (features/widgetData.js, liveTimer). `from` and `to` are in milliseconds. */
export type TimerProps = { title: string; over: string; line: string; symbol: SFSymbol; color: string; from: number; to: number };

/** The rest between sets, a focus block or a habit's countdown, on the Lock Screen and in the Dynamic Island. */
function Timer(props: TimerProps, env: LiveActivityEnvironment) {
  'widget';

  // iOS draws this again by itself when the time is up (the stale date), even with the app closed.
  const over = !!env.isStale;
  const color = over ? '#2BD9A6' : props.color;
  const range = { lower: new Date(props.from), upper: new Date(props.to) };
  const icon = (size: number) => <Image systemName={over ? 'checkmark.circle.fill' : props.symbol} size={size} color={color} />;
  const clock = (size: number, width: number) =>
    over ? (
      <Text modifiers={[font({ size, weight: 'semibold', design: 'rounded' }), foregroundStyle(color), lineLimit(1)]}>Go</Text>
    ) : (
      <Text
        timerInterval={range}
        countsDown
        modifiers={[
          font({ size, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          multilineTextAlignment('trailing'),
          foregroundStyle(color),
          lineLimit(1),
          frame({ width, alignment: 'trailing' }),
        ]}
      />
    );
  const bar = over ? <ProgressView value={1} modifiers={[tint(color)]} /> : <ProgressView timerInterval={range} countsDown={false} modifiers={[tint(color)]} />;
  const words = (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 16, weight: 'semibold' }), foregroundStyle('#F2F2F7'), lineLimit(1)]}>{over ? props.over : props.title}</Text>
      <Text modifiers={[font({ size: 14 }), foregroundStyle('#EBEBF599'), lineLimit(1), minimumScaleFactor(0.8)]}>{props.line}</Text>
    </VStack>
  );

  return {
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 16 }), activityBackgroundTint('#0B0B12')]}>
        <HStack spacing={12}>
          {icon(26)}
          {words}
          <Spacer />
          {clock(32, 100)}
        </HStack>
        {bar}
      </VStack>
    ),
    compactLeading: icon(16),
    compactTrailing: clock(15, 44),
    minimal: icon(16),
    expandedLeading: icon(26),
    expandedTrailing: clock(26, 80),
    expandedCenter: words,
    expandedBottom: bar,
  };
}

export default createLiveActivity<TimerProps>('TimerActivity', Timer);
