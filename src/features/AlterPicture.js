import React from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop, Image as SvgImage } from 'react-native-svg';
import { BLINKS, DRIFTS, go, lookOf, useLife } from './alterLife';
import { spark } from './alterArt';
import { Zzz, lidsOf } from './AlterSleep';

const SHEET = 1024; // the pictures are measured on a sheet of this size
const FACE = [512, 440]; // what a round one is centred on
const ROUND_ZOOM = 1.32;
const FILL = StyleSheet.absoluteFill;
const LID = '#C9CCDA'; // shut eyes in a still drawing, whatever the alter
// How much of the light in its eyes shows, for each look.
const LIGHT = { tired: 0, half: 0.25, calm: 0.4, proud: 0.75, fire: 1 };
// Two groups of sparks, on a sheet of 200: [x, y, size].
const SPARKS = [
  [[26, 58, 3.2], [171, 40, 2.6], [150, 176, 3], [60, 20, 2.2]],
  [[178, 104, 3], [16, 124, 2.4], [132, 18, 2.6], [44, 184, 2.8]],
];

/** A themed alter, still, for a 200 x 200 drawing: inside another Svg (the month card, the focus night). */
export function PictureFigure({ pic, lids, stage = 0, mood = 'calm', locked = false }) {
  const k = 200 / SHEET;
  if (locked) return <SvgImage href={pic.dark} x={0} y={0} width={200} height={200} />;
  return (
    <>
      <SvgImage href={pic.base} x={0} y={0} width={200} height={200} />
      {pic.eyes && mood === 'asleep' && lids ? <Path d={lidsOf(pic.pupils)} transform={`scale(${k})`} stroke={LID} strokeWidth={9} strokeLinecap="round" fill="none" /> : null}
      {pic.eyes && mood !== 'asleep' ? (
        <G opacity={lookOf(stage + 1, mood) === 'tired' ? 0.5 : 1}>
          <SvgImage href={pic.eyes} x={pic.box[0] * k} y={pic.box[1] * k} width={pic.box[2] * k} height={pic.box[3] * k} />
        </G>
      ) : null}
    </>
  );
}

/**
 * A themed alter. The picture stays as it is and the phone moves its pieces: it breathes, blinks, its own light pulses
 * (lava, ice, flames) and sparks go up, or sand comes down while it sleeps. `round` shows it as a portrait in a circle
 * of that size, from the chest up. Asleep, `lids` draws its shut eyes; without, the armour is empty (the Mythic ones).
 * See AlterAvatar for the rest.
 */
export default function AlterPicture({ pic, lids, colors: c, stage, size, round, animated, mood, locked, tag, label, onTouch }) {
  const lv = stage + 1;
  const { a, touch } = useLife(animated && !locked, mood === 'asleep', onTouch);
  const id = `${tag}p${lv}`;
  if (locked) return <Image source={pic.dark} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;
  // Small: head and shoulders, or there would be nothing to tell them apart by.
  if (size < 70) return <Image source={pic.near} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;

  const box = round || size;
  const S = round ? round * ROUND_ZOOM : size;
  const k = S / SHEET;
  const sheet = round ? { position: 'absolute', width: S, height: S, left: round / 2 - FACE[0] * k, top: round / 2 - FACE[1] * k } : { width: S, height: S };
  const u = S / 200;
  const look = lookOf(lv, mood);
  const asleep = mood === 'asleep';
  const shut = a.blink.interpolate(BLINKS);
  const strong = LIGHT[look] ?? 0;
  const [ex, ey, ew, eh] = pic.box ?? [0, 0, 0, 0];
  const lamp = 120 * k; // the light around each eye
  // A soft light has no edges to keep: a small picture, made four times bigger.
  const light = (name, stops, style) => (
    <View style={[{ width: S / 4, height: S / 4, marginLeft: (S * 3) / 8, marginTop: (S * 3) / 8, transform: [{ scale: 4 }] }, style]}>
      <Svg width={S / 4} height={S / 4} viewBox="0 0 200 200">
        <Defs>
          <RadialGradient id={`${id}${name}`} cx="50%" cy="50%" r="50%">
            {stops.map(([offset, color, opacity]) => (
              <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
            ))}
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={100} r={100} fill={`url(#${id}${name})`} />
      </Svg>
    </View>
  );
  const layer = (source) => <Image source={source} style={{ width: S, height: S }} resizeMode="contain" fadeDuration={0} />;

  const figure = (
    <Animated.View style={[sheet, { transform: [{ translateY: go(a.hop, [0, -S * 0.05]) }] }]}>
      <Animated.View style={[FILL, { opacity: go(a.breathe, [0.55, 1]) }]}>{light('aura', [[0, c.color, 0.3], [0.6, c.glow, 0.3], [1, c.glow, 0]])}</Animated.View>
      <Animated.View style={[FILL, { transform: [{ scale: go(a.breathe, [1, 1.022]) }] }]}>
        {layer(pic.base)}
        {/* Its own light, stronger with every breath. */}
        <Animated.View style={[FILL, { opacity: go(a.breathe, asleep ? [0, 0.15] : [0.08, 0.5]) }]}>{layer(pic.glow)}</Animated.View>
        {pic.eyes && asleep && lids ? (
          <Svg width={S} height={S} viewBox={`0 0 ${SHEET} ${SHEET}`} style={FILL}>
            <Path d={lidsOf(pic.pupils)} stroke={c.eye} strokeWidth={9} strokeOpacity={0.85} strokeLinecap="round" fill="none" />
          </Svg>
        ) : null}
        {pic.eyes && !asleep ? (
          <Animated.View
            style={{
              position: 'absolute',
              left: ex * k,
              top: ey * k,
              width: ew * k,
              height: eh * k,
              opacity: shut.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [{ scaleY: go(shut, [look === 'tired' ? 0.6 : 1, 0.12]) }],
            }}
          >
            <Image source={pic.eyes} style={{ width: ew * k, height: eh * k, opacity: look === 'tired' ? 0.55 : 1 }} resizeMode="stretch" fadeDuration={0} />
          </Animated.View>
        ) : null}
        {pic.eyes && strong ? (
          <Animated.View style={[FILL, { opacity: Animated.multiply(go(shut, [1, 0]), go(a.breathe, [strong * 0.55, strong])) }]}>
            {pic.pupils.map(([x, y], n) => (
              <Svg key={n} width={lamp * 2} height={lamp * 2} viewBox="0 0 200 200" style={{ position: 'absolute', left: x * k - lamp, top: y * k - lamp }}>
                <Defs>
                  <RadialGradient id={`${id}eye${n}`} cx="50%" cy="50%" r="50%">
                    <Stop offset={0} stopColor={c.eye} stopOpacity={0.75} />
                    <Stop offset={0.35} stopColor={c.eye} stopOpacity={0.25} />
                    <Stop offset={1} stopColor={c.eye} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={100} cy={100} r={100} fill={`url(#${id}eye${n})`} />
              </Svg>
            ))}
          </Animated.View>
        ) : null}
      </Animated.View>
      {asleep ? <Zzz drift={a.drift} size={S} color={c.eye} /> : null}
      {(asleep ? [] : SPARKS).map((group, n) => {
        const { at, y, o } = DRIFTS[n];
        const drift = (outputRange) => a.drift.interpolate({ inputRange: at, outputRange });
        const way = lv === 1 ? -1.3 : 1.3;
        return (
          <Animated.View key={n} style={[FILL, { opacity: drift(o), transform: [{ translateY: drift(y.map((v) => v * u * way)) }] }]}>
            {group.map(([x, y0, r]) => (
              <Svg key={x} width={r * 2 * u} height={r * 2 * u} viewBox={`${x - r} ${y0 - r} ${r * 2} ${r * 2}`} style={{ position: 'absolute', left: (x - r) * u, top: (y0 - r) * u }}>
                <Path d={spark([x, y0, r])} fill={c.eye} />
              </Svg>
            ))}
          </Animated.View>
        );
      })}
      {label ? (
        <Animated.View style={[FILL, { opacity: a.flash, transform: [{ scale: go(a.flash, [0.7, 1.05]) }] }]} pointerEvents="none">
          {light('flash', [[0, '#FFFFFF', 0.6], [0.4, c.color, 0.4], [1, c.color, 0]])}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
  const view = round ? <View style={{ width: box, height: box, borderRadius: box / 2, overflow: 'hidden', backgroundColor: `${c.glow}66` }}>{figure}</View> : figure;
  if (!label) return view;
  return (
    <Pressable onPress={touch} accessibilityRole="image" accessibilityLabel={label}>
      {view}
    </Pressable>
  );
}
