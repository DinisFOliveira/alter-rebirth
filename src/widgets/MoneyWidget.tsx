import { Capsule, Circle, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityLabel,
  background,
  blur,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  kerning,
  layoutPriority,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  privacySensitive,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** One account. `age` is the day it is from ('' when it is as new as the newest), `part` its share of the total, 0 to 1. */
export type WalletRow = { key: string; symbol: string; color: string; name: string; amount: string; age: string; old: boolean; part: number };

/** What you have, already worded by the app (features/widgetData.js, walletProps). Never null: iOS can't store it. */
export type WalletProps = {
  /** Blurred until Face ID says it's you: then the amounts here are empty, and made-up digits are drawn out of focus. */
  hidden: boolean;
  total: string;
  cents: string;
  /** "09:12", "yesterday" or "12 Dec". '' without any account. */
  asOf: string;
  change: string;
  up: boolean;
  rows: WalletRow[];
  /** What the accounts from each place in `rows` on add up to. */
  rest: string[];
};

/**
 * Everything you have and where it is. No chart of how it went: most accounts are only as new as the last time you typed
 * them, and a line would draw the days in between as if somebody had looked.
 * The kind is still called MoneyWidget: it was "safe to spend" once, and whoever has one on the Home Screen gets this one.
 */
function Wallet(props: WalletProps, env: WidgetEnvironment) {
  'widget';

  const grey = '#EBEBF599';
  const large = env.widgetFamily === 'systemLarge';
  const small = env.widgetFamily === 'systemSmall';
  // Tinted and clear Home Screens draw everything in one colour: the bar would say nothing there.
  const oneColour = !!env.widgetRenderingMode && env.widgetRenderingMode !== 'fullColor';
  // Right after an update of the app the numbers can still be the old widget's, without any rows.
  const rows = props.rows || [];
  const rest = props.rest || [];
  const hidden = !!props.hidden;
  const root = [
    // A widget can't ask for Face ID: the app it opens does.
    widgetURL(hidden ? 'alterrebirth://widget/unblur' : 'alterrebirth://widget/wallet'),
    frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
    containerBackground('#1C1C1E', 'widget'),
  ];

  if (!rows.length) {
    return (
      <VStack
        spacing={small ? 6 : 10}
        modifiers={[root[0], accessibilityElement('combine'), frame({ maxWidth: Infinity, maxHeight: Infinity }), root[2]]}
      >
        <Image systemName="creditcard.fill" modifiers={[font({ size: small ? 22 : 30, weight: 'medium' }), foregroundStyle('#2BD9A6')]} />
        <Text modifiers={[font({ size: small ? 13 : 16, weight: 'semibold' }), foregroundStyle('#FFFFFF'), multilineTextAlignment('center')]}>Everything you have, in one number</Text>
        <Text modifiers={[font({ size: small ? 12 : 13 }), foregroundStyle(grey), multilineTextAlignment('center')]}>Tap to add an account</Text>
      </VStack>
    );
  }

  // What doesn't fit goes together in the last row, with what it adds up to: the rows always make the total.
  const room = large ? 8 : small ? 3 : 4;
  const shown = rows.length > room ? rows.slice(0, room - 1) : rows;
  const others = rows.length - shown.length;

  const head = (
    <HStack spacing={6}>
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), kerning(0.6), foregroundStyle(grey), lineLimit(1), layoutPriority(1)]}>{large ? 'YOUR WALLET' : 'WALLET'}</Text>
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 11 }), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.8)]}>{small || !props.asOf ? props.asOf : `Updated ${props.asOf}`}</Text>
    </HStack>
  );
  const total = (
    <HStack alignment="firstTextBaseline" spacing={0}>
      <Text
        modifiers={[
          font({ size: large ? 42 : 30, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#FFFFFF'),
          lineLimit(1),
          minimumScaleFactor(0.5),
          layoutPriority(1),
          privacySensitive(),
          ...(hidden ? [blur(large ? 9 : 7), accessibilityLabel('Hidden')] : []),
        ]}
      >
        {hidden ? '€8,888' : props.total}
      </Text>
      {/* The middle one has no room for them, and its rows say them. */}
      {props.cents && large ? (
        <Text modifiers={[font({ size: 22, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle(grey), lineLimit(1), privacySensitive()]}>{props.cents}</Text>
      ) : null}
    </HStack>
  );
  const change = hidden ? (
    <HStack spacing={4}>
      <Image systemName="eye" modifiers={[font({ size: large ? 12 : 11, weight: 'semibold' }), foregroundStyle(grey)]} />
      <Text modifiers={[font({ size: large ? 13 : 12, weight: 'medium' }), foregroundStyle(grey), lineLimit(1), minimumScaleFactor(0.8)]}>Tap to show</Text>
    </HStack>
  ) : props.change ? (
    <Text modifiers={[font({ size: large ? 13 : 12, weight: 'medium' }), foregroundStyle(props.up ? '#2BD9A6' : grey), lineLimit(large ? 1 : 2), minimumScaleFactor(0.8), privacySensitive()]}>
      {large ? props.change : props.change.replace(' since ', '\nsince ')}
    </Text>
  ) : null;

  // How the total is shared out, as one bar. Its width is only known by iOS, so it is a gradient whose colours change all
  // at once, with a gap between them.
  const steps = 160;
  const colours: string[] = [];
  const parts = rows.filter((r) => r.part > 0);
  for (const r of parts) {
    if (colours.length) colours.push('#1C1C1E');
    const wide = Math.max(2, Math.round(r.part * (steps - parts.length + 1)));
    for (let i = 0; i < wide; i += 1) colours.push(r.color);
  }
  const bar =
    parts.length > 1 && !oneColour ? (
      <Capsule modifiers={[foregroundStyle({ type: 'linearGradient', colors: colours, startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } }), frame({ height: large ? 8 : 5 })]} />
    ) : null;

  // As tall as the widget lets them be, and bigger when there are only a few.
  const lines = shown.length + (others ? 1 : 0);
  const tile = lines > 6 ? 22 : lines > 3 ? 28 : 36;
  const text = large ? (lines > 3 ? 15 : 17) : small ? 12 : 13;
  const row = (key: string, name: string, amount: string, r?: WalletRow) => (
    <HStack key={key} spacing={large ? 10 : 6} modifiers={[frame({ maxWidth: Infinity, maxHeight: large ? tile + 18 : 32, alignment: 'leading' })]}>
      {!large ? (
        <Circle modifiers={[foregroundStyle(r ? r.color : '#EBEBF54D'), frame({ width: 7, height: 7 })]} />
      ) : (
        <Image
          systemName={(r ? r.symbol : 'ellipsis') as any}
          modifiers={[
            font({ size: Math.round(tile * 0.48), weight: 'semibold' }),
            foregroundStyle(r && !oneColour ? r.color : '#FFFFFF'),
            frame({ width: tile, height: tile }),
            background(r ? `${r.color}2E` : '#7676803D', shapes.roundedRectangle({ cornerRadius: Math.round(tile * 0.3) })),
          ]}
        />
      )}
      <Text modifiers={[font({ size: text, weight: 'medium' }), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.85), ...(large ? [] : [frame({ maxWidth: Infinity, alignment: 'leading' })])]}>{name}</Text>
      {r && r.age && large ? <Text modifiers={[font({ size: 11 }), foregroundStyle(r.old ? '#FF9F43' : grey), lineLimit(1)]}>{r.age}</Text> : null}
      {/* The others have no room for the gaps on both sides of it: there the name itself fills the row. */}
      {large ? <Spacer minLength={4} /> : null}
      <Text modifiers={[font({ size: text, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.8), layoutPriority(1), privacySensitive(), ...(hidden ? [blur(5), accessibilityLabel('Hidden')] : [])]}>
        {/* No room for the cents next to the name in the small one. */}
        {hidden ? (small ? '€888' : '€888.88') : small ? amount.replace(/\.\d\d(?= |$)/, '') : amount}
      </Text>
    </HStack>
  );
  // Nothing else stretches in here, so the rows share the height evenly.
  const list = (
    <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: large || small ? 'top' : 'center' })]}>
      {shown.map((r) => row(r.key, r.name, r.amount, r))}
      {others ? row('others', `${others} others`, rest[shown.length] || '') : null}
    </VStack>
  );

  if (large) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={root}>
        {head}
        {total}
        {change}
        <VStack modifiers={[padding({ top: bar ? 12 : 4, bottom: bar ? 8 : 0 })]}>{bar}</VStack>
        {list}
      </VStack>
    );
  }
  if (small) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={root}>
        {head}
        {total}
        <VStack modifiers={[padding({ top: 2, bottom: 3 })]}>{bar}</VStack>
        {list}
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={8} modifiers={root}>
      {head}
      <HStack spacing={14}>
        {/* Room for "€12,345", a little smaller; the names get the rest. */}
        <VStack alignment="leading" spacing={2} modifiers={[frame({ width: 112, alignment: 'leading' })]}>
          {total}
          {change}
          {bar ? <VStack modifiers={[padding({ top: 6 })]}>{bar}</VStack> : null}
        </VStack>
        {list}
      </HStack>
    </VStack>
  );
}

/** Until the app has been opened once there is nothing to show. */
export default createWidget<WalletProps>('MoneyWidget', Wallet, { hidden: false, total: '€–', cents: '', asOf: '', change: '', up: false, rows: [], rest: [] });
