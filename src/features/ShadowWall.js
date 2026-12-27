import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix } from './alterArt';

/**
 * What a shadow stands in front of: the dark, with a light behind it and mist in its own colour (`Mist` in AlterAura.js).
 * It follows the same perfect days in a row as the sky does: the more of them, the brighter (`light`, up to 1).
 */
const WALLS = [
  { from: 0, name: 'the dark', light: 0.3 },
  { from: 1, name: 'a first light', light: 0.44 },
  { from: 3, name: 'a glow in the mist', light: 0.58 },
  { from: 7, name: 'a brighter mist', light: 0.72 },
  { from: 14, name: 'long shadows', light: 0.86 },
  { from: 30, name: 'the whole night lit', light: 1 },
];
const INK = '#07070F';

/** The walls of an alter: `ink` is its colour. Gold turns green in the dark, so the last one's (`shines`) is warmer. `sky`: from the top to the floor, where only words stand on it. */
export const wallsIn = ({ ink, shines }) => {
  const color = shines ? mix(ink, '#E04800', 0.45) : ink;
  return WALLS.map((w) => ({ ...w, color, shines, sky: [0.07, 0.16, 0.05].map((k) => mix(INK, color, k * w.light)) }));
};

/** The wall, for inside an Svg of this size. `floor`: how far down the figure ends. */
export function WallArt({ scene: s, width: w, height: h, id, floor = 0.88 }) {
  const unit = Math.min(w, h);
  const k = (s.shines ? 0.45 : 1) * (0.5 + 0.5 * s.light);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}wall`} gradientUnits="userSpaceOnUse" cx={w / 2} cy={h * floor - unit * 0.34} r={unit * 0.95}>
          <Stop offset="0" stopColor={mix(INK, s.color, 0.5 * k)} />
          <Stop offset="0.45" stopColor={mix(INK, s.color, 0.24 * k)} />
          <Stop offset="1" stopColor={mix(INK, s.color, 0.07 * k)} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id}wall)`} />
    </>
  );
}

/** The dark that the figure comes out of, over the mist. */
export function FloorArt({ width: w, height: h, id, floor = 0.88 }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}floor`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={floor - 0.14} stopColor={INK} stopOpacity={0} />
          <Stop offset={floor + 0.02} stopColor={INK} stopOpacity={0.92} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id}floor)`} />
    </>
  );
}

/**
 * The same dark over the figure's own end, for inside its square (`size`), from one side of the scene to the other (`width`):
 * the figure, its light and its flames all go out together. Nothing under the alters that have no wall.
 */
export function Feet({ colors: c, size, width, tag = '' }) {
  if (!c.ink || !(width > 0)) return null;
  const height = size * 0.34;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (size - width) / 2, top: size * 0.8, width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`${tag}feet`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={INK} stopOpacity={0} />
            <Stop offset={0.28} stopColor={INK} stopOpacity={0.5} />
            <Stop offset={0.5} stopColor={INK} stopOpacity={1} />
            <Stop offset={0.62} stopColor={INK} stopOpacity={1} />
            <Stop offset={1} stopColor={INK} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${tag}feet)`} />
      </Svg>
    </View>
  );
}
