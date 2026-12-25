import { Capsule, Circle, Ellipse, HStack, Image, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
  brightness,
  clipped,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  offset,
  opacity,
  resizable,
  saturation,
  widgetAccentedRenderingMode,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type AlterProps = {
  /** file:// address of the figure in the folder shared with the widgets; '' before the app has put it there. */
  image: string;
  label: string;
  /** The background, from behind the figure out to the edges. */
  glow: string[];
  /** At night: dimmer, with a few Zs over it. */
  asleep?: boolean;
};

/** Your alter as it is now, alone in the middle of a dark square. */
function Alter(props: AlterProps, env: WidgetEnvironment) {
  'widget';

  const root = [
    widgetURL('alterrebirth://widget/alter'),
    accessibilityLabel(props.label),
    frame({ maxWidth: Infinity, maxHeight: Infinity }),
    containerBackground(
      { type: 'radialGradient', colors: props.glow, center: { x: 0.5, y: 0.5 }, startRadius: 0, endRadius: env.widgetFamily === 'systemLarge' ? 215 : 100 },
      'widget'
    ),
  ];
  if (props.image) {
    const u = env.widgetFamily === 'systemLarge' ? 2 : 1;
    const night = props.asleep ? [saturation(0.6), brightness(-0.14)] : [];
    return (
      <ZStack modifiers={root}>
        <Image uiImage={props.image} modifiers={[resizable(), widgetAccentedRenderingMode('fullColor'), aspectRatio({ contentMode: 'fit' }), ...night]} />
        {props.asleep
          ? [{ x: 32, y: -40, size: 12, alpha: 0.6 }, { x: 43, y: -50, size: 16, alpha: 0.75 }, { x: 56, y: -61, size: 21, alpha: 0.9 }].map((s) => (
              <Text key={s.size} modifiers={[font({ size: s.size * u, weight: 'bold', design: 'rounded' }), foregroundStyle('#DCE3FF'), opacity(s.alpha), offset({ x: s.x * u, y: s.y * u })]}>
                z
              </Text>
            ))
          : null}
      </ZStack>
    );
  }
  // The sleeping alter, from plain shapes, until the app has been opened once.
  const skin = foregroundStyle({ type: 'linearGradient', colors: ['#565563', '#2A2934'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } });
  const eye = <Capsule modifiers={[foregroundStyle('#1A1A24'), frame({ width: 9, height: 2 })]} />;
  return (
    <VStack spacing={9} modifiers={root}>
      <ZStack>
        <Circle modifiers={[skin, frame({ width: 48, height: 48 })]} />
        <HStack spacing={7}>
          {eye}
          {eye}
        </HStack>
      </ZStack>
      <Ellipse modifiers={[skin, frame({ width: 92, height: 136 }), frame({ height: 68, alignment: 'top' }), clipped()]} />
    </VStack>
  );
}

export default createWidget<AlterProps>('AlterWidget', Alter, { image: '', label: 'Your alter', glow: ['#1B1B24', '#101018', '#1C1C1E'] });
