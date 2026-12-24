import { HStack, Image, Link, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  kerning,
  layoutPriority,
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

/** What is safe to spend today. Tap it for Money, or the button to log a spend. Framed like the Today widget. */
function Money(props: MoneyProps, env: WidgetEnvironment) {
  'widget';

  const grey = '#EBEBF599';
  const wide = env.widgetFamily === 'systemMedium';
  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        widgetURL('alterrebirth://widget/money'),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
        containerBackground('#1C1C1E', 'widget'),
      ]}
    >
      <HStack spacing={6}>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), kerning(0.6), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.7), layoutPriority(1)]}>{props.title}</Text>
        <Spacer minLength={0} />
        <Link destination="alterrebirth://widget/spend" modifiers={[accessibilityLabel('Log a spend')]}>
          <HStack
            spacing={4}
            modifiers={[foregroundStyle('#FFFFFF'), padding({ horizontal: wide ? 12 : 0 }), frame(wide ? { height: 30 } : { width: 30, height: 30 }), background('#7676803D', shapes.capsule())]}
          >
            <Image systemName="plus" modifiers={[font({ size: 15, weight: 'medium' })]} />
            {wide ? <Text modifiers={[font({ size: 13, weight: 'medium' })]}>Spend</Text> : null}
          </HStack>
        </Link>
      </HStack>
      <Spacer minLength={0} />
      <Text
        modifiers={[
          font({ size: wide ? 44 : 36, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(props.over ? props.color : '#FFFFFF'),
          lineLimit(1),
          minimumScaleFactor(0.5),
          privacySensitive(),
        ]}
      >
        {props.figure}
      </Text>
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 13 }), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.7), privacySensitive()]}>{props.caption}</Text>
      <ProgressView value={props.progress} modifiers={[tint(props.color), frame({ height: 4 }), background('#FFFFFF17', shapes.capsule()), padding({ top: 6 })]} />
    </VStack>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<MoneyProps>('MoneyWidget', Money, { title: 'SAFE TO SPEND', figure: '€–', caption: 'Open the app once', progress: 0, color: '#2BD9A6', over: false });
