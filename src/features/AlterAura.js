import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import { boltsFor, KINDS, stillStrikes, strike } from './bolts';
import { stages } from './alter';
import { mix } from './alterArt';
import { go, useFlare, useStill } from './alterLife';

const native = Platform.OS !== 'web';
const FILL = StyleSheet.absoluteFill;
const HOODED = 3; // the first levels wear a hood

// Drawn frame by frame in white and tinted here: what is around the light (`aura`), and its heart (`hot`).
const WISPS = {
  head: { aura: require('../../assets/alters/aura/head-aura.webp'), hot: require('../../assets/alters/aura/head-hot.webp') },
  hood: { aura: require('../../assets/alters/aura/hood-aura.webp'), hot: require('../../assets/alters/aura/hood-hot.webp') },
  ring: { aura: require('../../assets/alters/aura/ring-aura.webp'), hot: require('../../assets/alters/aura/ring-hot.webp') },
};
const EYE = { aura: require('../../assets/alters/aura/eye-aura.webp'), hot: require('../../assets/alters/aura/eye-hot.webp') };
const BOLT = { aura: require('../../assets/alters/aura/bolt-aura.webp'), hot: require('../../assets/alters/aura/bolt-hot.webp') };
const MIST = require('../../assets/alters/aura/mist.webp');
const FRAMES = 16; // four rows of four
const MOMENTS = 8; // of a bolt, in a row: it runs out, burns, breaks and goes

/** Steps, not a slide: `f(i)` while frame `i` of `n` is on, between two moments of `value`. */
function frame(value, n, f, from = 0, to = 1) {
  const at = (i) => from + ((to - from) * i) / n;
  const list = Array.from({ length: n }, (_, i) => i);
  return value.interpolate({
    inputRange: list.flatMap((i) => [at(i), at(i + 1) - 0.0001]),
    outputRange: list.flatMap((i) => [f(i), f(i)]),
    extrapolate: 'clamp',
  });
}

/** A value that goes round from 0 to 1 while `alive`. Otherwise it rests at `rest`. */
function useRound(ms, alive, rest = 0) {
  const [value] = useState(() => new Animated.Value(rest));
  useEffect(() => {
    if (!alive) {
      value.setValue(rest);
      return undefined;
    }
    value.setValue(0);
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [value, ms, alive, rest]);
  return value;
}

/** One picture of a sheet at a time, in a colour. */
function Sheet({ source, size, color, cols, rows, x, y }) {
  return (
    <View style={{ position: 'absolute', width: size, height: size, overflow: 'hidden' }}>
      <Animated.Image source={source} style={{ width: size * cols, height: size * rows, tintColor: color, transform: [{ translateX: x }, { translateY: y }] }} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
}

/** One of the 16 frames of a sheet, `late` frames behind the others. */
function Moving({ source, size, color, at, late = 0 }) {
  const n = (i) => (i + late) % FRAMES;
  return <Sheet source={source} size={size} color={color} cols={4} rows={4} x={frame(at, FRAMES, (i) => -(n(i) % 4) * size)} y={frame(at, FRAMES, (i) => -Math.floor(n(i) / 4) * size)} />;
}

// Where the last one struck, whichever it was: the next goes somewhere else.
let lastSide = 0.5;

/** Lightning that strikes, goes, and strikes again somewhere else. `rest`: the one it shows when nothing moves. */
function Bolt({ rest, unit, corner, round, full, colors: [around, heart], alive }) {
  const [at] = useState(() => new Animated.Value(0));
  const [b, setB] = useState(null);
  useEffect(() => {
    if (!alive) return undefined;
    const next = () => {
      const s = strike(lastSide, { round, full });
      lastSide = s.side;
      setB(s);
    };
    if (!b) {
      const soon = setTimeout(next, 60);
      return () => clearTimeout(soon);
    }
    at.setValue(0);
    const run = Animated.sequence([
      Animated.delay(b.wait),
      Animated.timing(at, { toValue: 1, duration: b.ms, easing: Easing.linear, useNativeDriver: native, isInteraction: false }),
    ]);
    run.start(({ finished }) => finished && next());
    return () => run.stop();
  }, [at, b, alive, round, full]);

  const s = alive ? b : rest;
  if (!s) return null;
  const size = s.size * unit;
  const shift = alive ? frame(at, MOMENTS, (i) => -i * size) : -2 * size;
  const seen = alive ? at.interpolate({ inputRange: [0, 0.0001, 0.9999, 1], outputRange: [0, 1, 1, 0] }) : 1;
  const place = { left: corner + s.at[0] * unit - size / 2, top: corner + s.at[1] * unit - size / 2, width: size, height: size };
  return (
    <Animated.View style={{ position: 'absolute', ...place, opacity: seen, transform: [{ rotate: `${s.turn}deg` }, { scaleX: s.flip }] }}>
      {[
        [BOLT.aura, around],
        [BOLT.hot, heart],
      ].map(([source, color]) => (
        <Sheet key={color} source={source} size={size} color={color} cols={MOMENTS} rows={KINDS} x={shift} y={-s.kind * size} />
      ))}
    </Animated.View>
  );
}

/**
 * What a shadow gives off, behind it: wisps of light that cling to its outline, and lightning that
 * strikes all around it, never twice in the same place. The more of the day is
 * done, the more of both (`power` from 0 to 1, see fire.js), and on a perfect day (`full`) all of it. It fills the parent,
 * which is the alter's own square; `round`: around a circle that wide, with the parent's middle as its own.
 */
export default function AlterAura({ size, power, full = false, colors: c, animated = true, round = 0 }) {
  const still = useStill();
  const alive = animated && !still;
  const at = useRound(1350, alive && power > 0);
  const grow = useFlare(power, alive);
  if (!(power > 0)) return null;
  const { aura, hot } = WISPS[round ? 'ring' : stages('default').indexOf(c) < HOODED ? 'hood' : 'head'];
  // The sheets have room around the figure: see where it is in them.
  const wide = round ? round / 0.62 : size * 1.36;
  const box = { position: 'absolute', width: wide, height: wide, left: round ? size / 2 - wide / 2 : -0.18 * size, top: round ? size / 2 - wide * 0.62 : -0.34 * size };
  const light = [mix(c.ink, '#FFFFFF', 0.12), mix(c.ink, '#FFFFFF', 0.88)];
  const unit = round || size;
  const corner = round ? (size - round) / 2 : 0;
  return (
    <View pointerEvents="none" style={FILL} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[box, { opacity: 0.4 + 0.6 * power, transformOrigin: ['50%', '75%', 0], transform: [{ scale: grow }] }]}>
        <View style={[FILL, { opacity: 0.7, transform: [{ scaleX: -1 }] }]}>
          <Moving source={aura} size={wide} color={c.ink} at={at} late={7} />
        </View>
        <Moving source={aura} size={wide} color={mix(c.ink, '#FFFFFF', 0.3)} at={at} />
        <Moving source={hot} size={wide} color={mix(c.ink, '#FFFFFF', 0.75)} at={at} />
      </Animated.View>
      {stillStrikes(boltsFor(power, full), !!round).map((rest, i) => (
        <Bolt key={i} rest={rest} unit={unit} corner={corner} round={!!round} full={full} colors={light} alive={alive} />
      ))}
    </View>
  );
}

/** The eye that burns: strokes of light swept back from it, that shoot out of it when it catches fire. `at`: its middle, and `size`: the picture's, in points. */
export function EyeFire({ at: [x, y], size, colors: c, animated }) {
  const still = useStill();
  const alive = animated && !still;
  const at = useRound(1100, alive);
  const grow = useFlare(1, alive);
  const wide = size * c.flame;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - wide * 0.8, top: y - wide * 0.62, width: wide, height: wide, transformOrigin: ['80%', '62%', 0], transform: [{ scale: grow }] }}>
      <Moving source={EYE.aura} size={wide} color={c.shines ? c.ink : mix(c.ink, '#FFFFFF', 0.12)} at={at} />
      <Moving source={EYE.hot} size={wide} color={c.shines ? '#120900' : '#FFFFFF'} at={at} />
    </Animated.View>
  );
}

/** The mist in front of a wall: two of them, that drift slowly past each other. `light`: how much of it, up to 1. */
export function Mist({ width, height, color, light, animated = true }) {
  const still = useStill();
  const alive = animated && !still;
  const near = useRound(52000, alive);
  const far = useRound(80000, alive);
  const side = Math.max(width, height);
  const layer = (at, wide, back, opacity) => (
    <Animated.View style={{ position: 'absolute', flexDirection: 'row', top: (height - wide) / 2, width: wide * 2, height: wide, opacity, transform: [{ translateX: go(at, back ? [-wide, 0] : [0, -wide]) }] }}>
      {/* It joins itself: when one is gone, the other is where it began. */}
      {[0, 1].map((n) => (
        <Image key={n} source={MIST} style={{ width: wide, height: wide, tintColor: color }} resizeMode="stretch" fadeDuration={0} />
      ))}
    </Animated.View>
  );
  return (
    <View pointerEvents="none" style={[FILL, { overflow: 'hidden' }]}>
      {layer(near, side, false, 0.2 + 0.4 * light)}
      {layer(far, side * 1.4, true, 0.1 + 0.22 * light)}
    </View>
  );
}
