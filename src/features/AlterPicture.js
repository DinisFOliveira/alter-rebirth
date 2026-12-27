import React from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop, Image as SvgImage } from 'react-native-svg';
import { BLINKS, DRIFTS, go, lookOf, useLife } from './alterLife';
import { mix, spark } from './alterArt';
import { EyeFire } from './AlterAura';
import { Zzz, lashesOf, lidsOf } from './AlterSleep';

const SHEET = 1024; // the pictures are measured on a sheet of this size
const FACE = [512, 440]; // what a round one is centred on
const ROUND_ZOOM = 1.32;
const FILL = StyleSheet.absoluteFill;
const LID = '#C9CCDA'; // shut eyes in a still drawing
// The light behind a shadow, from its neck outwards. The one that is white (`shines`) has only colour behind it.
const lightOf = (ink, shines) => [[0, shines ? ink : mix(ink, '#FFFFFF', 0.5), 0.5], [0.45, ink, 0.32], [1, ink, 0]];
/** Shut eyes. A shadow's are fine lines, in the colour of the ones it is drawn with. */
const Shut = ({ pupils, ink, shines, color }) =>
  ink ? (
    <Path d={lashesOf(pupils)} fill={shines ? mix(ink, '#000000', 0.28) : mix(ink, '#FFFFFF', 0.6)} />
  ) : (
    <Path d={lidsOf(pupils)} stroke={color} strokeWidth={9} strokeLinecap="round" fill="none" />
  );
// How much of the light in its eyes shows, for each look.
const LIGHT = { tired: 0, half: 0.25, calm: 0.4, proud: 0.75, fire: 1 };
// Two groups of sparks, on a sheet of 200: [x, y, size].
const SPARKS = [
  [[26, 58, 3.2], [171, 40, 2.6], [150, 176, 3], [60, 20, 2.2]],
  [[178, 104, 3], [16, 124, 2.4], [132, 18, 2.6], [44, 184, 2.8]],
];

/** A themed alter, still, for a 200 x 200 drawing: inside another Svg (the month card, the focus night). */
export function PictureFigure({ pic, ink, shines, tag = '', stage = 0, mood = 'calm', locked = false }) {
  const k = 200 / SHEET;
  if (locked) return <SvgImage href={pic.dark} x={0} y={0} width={200} height={200} />;
  return (
    <>
      {ink ? (
        <>
          <Defs>
            <RadialGradient id={`${tag}ink`} cx="50%" cy="50%" r="50%">
              {lightOf(ink, shines).map(([offset, color, opacity]) => (
                <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
              ))}
            </RadialGradient>
          </Defs>
          <Circle cx={100} cy={120} r={80} fill={`url(#${tag}ink)`} />
          <SvgImage href={pic.rim} x={-20} y={-20} width={240} height={240} />
        </>
      ) : null}
      <SvgImage href={pic.base} x={0} y={0} width={200} height={200} />
      {pic.eyes && mood === 'asleep' ? (
        <G transform={`scale(${k})`}>
          <Shut pupils={pic.pupils} ink={ink} shines={shines} color={LID} />
        </G>
      ) : null}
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
 * of that size, from the chest up. Asleep, it has
 * shut eyes. See AlterAvatar for the rest.
 */
export default function AlterPicture({ pic, colors: c, stage, size, round, animated, mood, locked, tag, label, onTouch, star }) {
  const lv = stage + 1;
  const { a, touch } = useLife(animated && !locked, mood === 'asleep', onTouch);
  const id = `${tag}p${lv}`;
  if (locked) return <Image source={pic.dark} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;
  // Small: head and shoulders, or there would be nothing to tell them apart by.
  if (size < 70) return <Image source={pic.near} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;

  const box = round || size;
  const [faceX, faceY, zoom] = pic.view ?? [...FACE, ROUND_ZOOM];
  const S = round ? round * zoom : size;
  const k = S / SHEET;
  const sheet = round ? { position: 'absolute', width: S, height: S, left: round / 2 - faceX * k, top: round / 2 - faceY * k } : { width: S, height: S };
  const u = S / 200;
  const look = lookOf(lv, mood);
  const asleep = mood === 'asleep';
  // The eye on fire is what a perfect day gives, from the level that has it.
  const burns = c.flame && !asleep && (star == null ? mood === 'fire' : star >= 1);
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

  // The light around its eyes, over them. A shadow's is in its own colour and behind them: white light would show on its black face.
  const lamps =
    pic.eyes && strong && !c.shines ? (
      <Animated.View style={[FILL, { opacity: Animated.multiply(go(shut, [1, 0]), go(a.breathe, [strong * 0.55, strong])) }]}>
        {pic.pupils.map(([x, y], n) => (
          <Svg key={n} width={lamp * 2} height={lamp * 2} viewBox="0 0 200 200" style={{ position: 'absolute', left: x * k - lamp, top: y * k - lamp }}>
            <Defs>
              <RadialGradient id={`${id}eye${n}`} cx="50%" cy="50%" r="50%">
                <Stop offset={0} stopColor={c.ink ?? c.eye} stopOpacity={0.75} />
                <Stop offset={0.35} stopColor={c.ink ?? c.eye} stopOpacity={0.25} />
                <Stop offset={1} stopColor={c.ink ?? c.eye} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={100} cy={100} r={100} fill={`url(#${id}eye${n})`} />
          </Svg>
        ))}
      </Animated.View>
    ) : null;

  const figure = (
    <Animated.View style={[sheet, { transform: [{ translateY: go(a.hop, [0, -S * 0.05]) }] }]}>
      {round && pic.whole ? null : <Animated.View style={[FILL, { opacity: go(a.breathe, c.ink ? [0.8, 1] : [0.55, 1]) }]}>{light('aura', c.ink ? lightOf(c.ink, c.shines) : [[0, c.color, 0.3], [0.6, c.glow, 0.3], [1, c.glow, 0]], c.ink && { marginTop: S * 0.42 })}</Animated.View>}
      {pic.rim && !(round && pic.whole) ? (
        // What makes a shadow stand out from the dark: the light on its edge.
        <Animated.Image source={pic.rim} style={{ position: 'absolute', left: -S * 0.1, top: -S * 0.1, width: S * 1.2, height: S * 1.2, opacity: go(a.breathe, asleep ? [0.35, 0.6] : [0.75, 1]) }} fadeDuration={0} />
      ) : null}
      <Animated.View style={[FILL, { transform: [{ scale: go(a.breathe, [1, 1.022]) }] }]}>
        {layer((round && pic.whole) || pic.base)}
        {/* Its own light, stronger with every breath. A shadow's is in its eyes, so there is none while it sleeps. */}
        {asleep && c.ink ? null : <Animated.View style={[FILL, { opacity: go(a.breathe, asleep ? [0, 0.15] : [0.08, 0.5]) }]}>{layer(pic.glow)}</Animated.View>}
        {pic.eyes && asleep ? (
          <Svg width={S} height={S} viewBox={`0 0 ${SHEET} ${SHEET}`} style={FILL} opacity={0.85}>
            <Shut pupils={pic.pupils} ink={c.ink} shines={c.shines} color={c.eye} />
          </Svg>
        ) : null}
        {c.ink ? lamps : null}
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
            {/* Tired, a shadow's eyes are left with only its colour: white at half strength would be grey. */}
            <Image source={pic.eyes} style={{ width: ew * k, height: eh * k, opacity: look !== 'tired' ? 1 : c.ink ? 0.8 : 0.55, ...(look === 'tired' && c.ink ? { tintColor: c.ink } : null) }} resizeMode="stretch" fadeDuration={0} />
          </Animated.View>
        ) : null}
        {burns ? <EyeFire at={pic.pupils[0].map((v) => v * k)} size={S} colors={c} animated={animated} /> : null}
        {c.ink ? null : lamps}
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
