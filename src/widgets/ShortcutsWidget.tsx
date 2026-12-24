import { HStack, Image, Link, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, padding, shapes } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/**
 * The four food shortcuts: a 2×2 square, or a row in the wide size. Each tile opens a link that
 * features/links.js understands.
 * A widget runs on its own, outside the app: everything it uses must be inside the function.
 */
function Shortcuts(_props: object, env: WidgetEnvironment) {
  'widget';

  const tile = (title: string, symbol: any, action: string) => (
    <Link key={action} destination={`alterrebirth://widget/${action}`}>
      <VStack
        spacing={4}
        modifiers={[
          foregroundStyle('#FFFFFF'),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
          background('#7676803D', shapes.roundedRectangle({ cornerRadius: 15 })),
        ]}
      >
        <Image systemName={symbol} modifiers={[font({ size: 18, weight: 'medium' }), frame({ height: 22 })]} />
        <Text modifiers={[font({ size: 11, weight: 'medium' }), lineLimit(1), minimumScaleFactor(0.8)]}>{title}</Text>
      </VStack>
    </Link>
  );
  const food = tile('Log Food', 'magnifyingglass', 'log');
  const scan = tile('Scan', 'barcode.viewfinder', 'scan');
  const quick = tile('Quick Add', 'bolt', 'quick');
  const weigh = tile('Weigh In', 'scalemass', 'weigh');
  const root = [padding({ all: 12 }), containerBackground('#1C1C1E', 'widget')];

  if (env.widgetFamily === 'systemMedium') {
    return (
      <HStack spacing={8} modifiers={root}>
        {food}
        {scan}
        {quick}
        {weigh}
      </HStack>
    );
  }
  return (
    <VStack spacing={8} modifiers={root}>
      <HStack spacing={8}>
        {food}
        {scan}
      </HStack>
      <HStack spacing={8}>
        {quick}
        {weigh}
      </HStack>
    </VStack>
  );
}

export default createWidget('ShortcutsWidget', Shortcuts, {});
