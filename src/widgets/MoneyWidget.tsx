import { HStack, Image, Link, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  privacySensitive,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** One day, already worded by the app (features/widgetData.js). Never null: iOS can't store it. */
export type MoneyProps = { title: string; figure: string; caption: string; progress: number; color: string; over: boolean };

/** What is safe to spend today. Tap it for Money, or the button to log a spend. */
function Money(props: MoneyProps, env: WidgetEnvironment) {
  'widget';

  const grey = '#EBEBF599';
  const wide = env.widgetFamily === 'systemMedium';
  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[
        widgetURL('alterrebirth://widget/money'),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
        containerBackground({ type: 'linearGradient', colors: ['#3A3A3C', '#242426'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget'),
      ]}
    >
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), kerning(0.6), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.8)]}>{props.title}</Text>
      <Text
        modifiers={[
          font({ size: wide ? 40 : 34, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(props.over ? props.color : '#FFFFFF'),
          lineLimit(1),
          minimumScaleFactor(0.5),
          privacySensitive(),
        ]}
      >
        {props.figure}
      </Text>
      <ProgressView value={props.progress} modifiers={[tint(props.color), frame({ height: 5 })]} />
      <Spacer minLength={0} />
      <HStack spacing={6}>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(grey), lineLimit(2), minimumScaleFactor(0.8), privacySensitive()]}>{props.caption}</Text>
        <Spacer minLength={0} />
        <Link destination="alterrebirth://widget/spend" modifiers={[accessibilityLabel('Log a spend')]}>
          <HStack spacing={4} modifiers={[foregroundStyle('#FFFFFF'), padding({ horizontal: wide ? 14 : 8, vertical: 8 }), background('#7676803D', shapes.capsule())]}>
            <Image systemName="plus" modifiers={[font({ size: 14, weight: 'semibold' })]} />
            {wide ? <Text modifiers={[font({ size: 13, weight: 'semibold' })]}>Spend</Text> : null}
          </HStack>
        </Link>
      </HStack>
    </VStack>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<MoneyProps>('MoneyWidget', Money, { title: 'SAFE TO SPEND', figure: '€–', caption: 'Open the app once', progress: 0, color: '#2BD9A6', over: false });
