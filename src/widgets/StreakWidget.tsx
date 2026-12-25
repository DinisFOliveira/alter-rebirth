import { AccessoryWidgetBackground, Gauge, HStack, Image, ProgressView, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, containerBackground, font, frame, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** One day, worked out by the app (features/widgetData.js). Never null: iOS can't store it. */
export type StreakProps = { streak: number; done: number; total: number; line: string };

/** For the Lock Screen: the perfect streak, and how far today's core habits are. */
function Streak(props: StreakProps, env: WidgetEnvironment) {
  'widget';

  const part = props.total > 0 ? Math.min(1, props.done / props.total) : 0;
  const days = props.streak === 1 ? '1 day' : `${props.streak} days`;
  const root = [widgetURL('alterrebirth://widget/habits'), containerBackground('#00000000', 'widget')];
  if (env.widgetFamily === 'accessoryInline') {
    return <Text modifiers={root}>{props.total ? `🔥 ${days} · ${props.done}/${props.total}` : `🔥 ${days}`}</Text>; // time off has nothing to count
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={3} modifiers={[...root, frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}>
        <HStack spacing={4}>
          <Image systemName="flame.fill" modifiers={[font({ size: 14, weight: 'semibold' })]} />
          <Text modifiers={[font({ size: 16, weight: 'semibold', design: 'rounded' }), monospacedDigit(), lineLimit(1)]}>{days}</Text>
        </HStack>
        <Text modifiers={[font({ size: 13 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.line}</Text>
        <ProgressView value={part} />
      </VStack>
    );
  }
  return (
    <ZStack modifiers={[...root, accessibilityLabel(`${days} streak, ${props.done} of ${props.total} core habits today`)]}>
      <AccessoryWidgetBackground />
      <Gauge
        value={part}
        currentValueLabel={
          <VStack spacing={-1}>
            <Image systemName="flame.fill" modifiers={[font({ size: 11 })]} />
            <Text modifiers={[font({ size: 16, weight: 'semibold', design: 'rounded' }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.6)]}>{String(props.streak)}</Text>
          </VStack>
        }
        modifiers={[gaugeStyle('circularCapacity')]}
      />
    </ZStack>
  );
}

export default createWidget<StreakProps>('StreakWidget', Streak, { streak: 0, done: 0, total: 0, line: 'Open the app once' });
