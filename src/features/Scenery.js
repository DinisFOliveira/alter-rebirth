import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Mist } from './AlterAura';
import { alterStyle, placeOf } from './alterStyle';
import { HALLS, HallArt } from './DungeonHall';
import { FloorArt, WallArt, wallsIn } from './ShadowWall';
import { colors } from './theme';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * The sky behind the alter: it follows the perfect days in a row, from night to a golden morning.
 * The top stays dark enough for the white name over it. `land` goes from the far mountains to the hill in front.
 */
const SCENES = [
  { from: 0, name: 'night', sky: ['#07070F', '#0D0D1C', '#1B1B38'], land: ['#15152B', '#0F0F1F', '#080811'], stars: 26, moon: true, sun: null },
  { from: 1, name: 'first light', sky: ['#0A0A18', '#16143A', '#3D2C6B'], land: ['#251F4C', '#171434', '#0B0A1A'], stars: 18, moon: true, sun: null },
  { from: 3, name: 'dawn', sky: ['#110F28', '#3A2458', '#9A4A70'], land: ['#4A2754', '#241739', '#100C20'], stars: 9, sun: { x: 0.78, y: 0.68, r: 0.1, color: '#FFB27A' }, clouds: ['#FF9E8A', 0.28] },
  { from: 7, name: 'sunrise', sky: ['#1A1436', '#8A3F6E', '#FF9F43'], land: ['#7A3A60', '#3A1F46', '#170F26'], stars: 4, sun: { x: 0.79, y: 0.57, r: 0.11, color: '#FFE0A0' }, clouds: ['#FFC58A', 0.42] },
  { from: 14, name: 'a clear morning', sky: ['#1B2A5A', '#4C74BE', '#FFD9A0'], land: ['#6F86B4', '#2F4F80', '#16294B'], stars: 0, sun: { x: 0.81, y: 0.42, r: 0.1, color: '#FFF0C2' }, clouds: ['#FFFFFF', 0.4] },
  { from: 30, name: 'a golden day', sky: ['#0E2A63', '#3F8FD6', '#FFE08A'], land: ['#D9A24A', '#A5661A', '#573408'], stars: 0, sun: { x: 0.82, y: 0.27, r: 0.1, color: '#FFE89A' }, clouds: ['#FFFFFF', 0.55] },
];

/** The scene for this many perfect days in a row, and the days until the next one (null at the last). `place`: see alterStyle.js. `wall`: the shadow in front of it, for its colour. */
export function sceneFor(streak, style = alterStyle(), wall = { ink: colors.accentText }) {
  const place = placeOf(style);
  const list = place === 'hall' ? HALLS : place === 'wall' ? wallsIn(wall) : SCENES;
  let i = 0;
  list.forEach((s, k) => {
    if (streak >= s.from) i = k;
  });
  return { ...list[i], place, next: list[i + 1] ? list[i + 1].from - streak : null, nextName: list[i + 1]?.name ?? null };
}

// Stars stay where they are from one day to the next.
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 61.8) % 100) / 100, y: (((i * 37.3) % 58) + 2) / 100, r: i % 5 === 0 ? 1.7 : 1.1, o: 0.35 + (i % 4) * 0.18 }));

// The land, as parts of the width and the height.
const FAR = [[0, 0.71], [0.07, 0.675], [0.13, 0.7], [0.25, 0.625], [0.31, 0.665], [0.36, 0.65], [0.46, 0.705], [0.6, 0.64], [0.66, 0.675], [0.73, 0.65], [0.84, 0.7], [0.93, 0.66], [1, 0.69]];
const NEAR = [[0, 0.78], [0.1, 0.71], [0.15, 0.735], [0.2, 0.69], [0.27, 0.745], [0.31, 0.735], [0.42, 0.8], [0.53, 0.735], [0.58, 0.765], [0.62, 0.755], [0.74, 0.815], [0.88, 0.72], [0.94, 0.765], [1, 0.75]];
// The sides that face the light: [the top of a mountain, down its edge, a point inside].
const LIT = [
  [[0.2, 0.69], [0.27, 0.745], [0.31, 0.735], [0.42, 0.8], [0.28, 0.79], [0.235, 0.755]],
  [[0.53, 0.735], [0.58, 0.765], [0.62, 0.755], [0.74, 0.815], [0.61, 0.81], [0.56, 0.785]],
  [[0.88, 0.72], [0.94, 0.765], [1, 0.75], [1, 0.8], [0.93, 0.795], [0.905, 0.76]],
];
const CLOUDS = [
  [0.14, 0.47, 0.17, 0.012],
  [0.3, 0.5, 0.12, 0.008],
  [0.9, 0.6, 0.16, 0.011],
  [0.68, 0.635, 0.1, 0.007],
];
// Pines on the hill in front, out of the alter's way: [x, y of the foot, height].
const PINES = [[0.03, 0.892, 0.05], [0.075, 0.88, 0.066], [0.125, 0.867, 0.045], [0.875, 0.872, 0.05], [0.925, 0.872, 0.07], [0.975, 0.872, 0.052]];

/** `floor`: how far down a figure in front of a wall ends, from 0 to 1. `asleep`: night outside, the lights out inside, however many days you have. */
export default function Scenery({ streak = 0, width, height, tag = '', moonY = 0.3, asleep = false, wall, floor }) {
  const s = sceneFor(asleep ? 0 : streak, undefined, wall);
  if (!(width > 0 && height > 0)) return null;
  const id = `${tag}sky${s.from}`;
  if (s.place === 'hall')
    return (
      <Svg width={width} height={height}>
        <HallArt scene={s} width={width} height={height} id={id} />
      </Svg>
    );
  if (s.place === 'wall')
    return (
      <View style={{ width, height }}>
        <Svg width={width} height={height}>
          <WallArt scene={s} width={width} height={height} id={id} floor={floor} />
        </Svg>
        <Mist width={width} height={height} color={s.color} light={s.light} />
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <FloorArt width={width} height={height} id={id} floor={floor} />
        </Svg>
      </View>
    );
  const x = (n) => (n * width).toFixed(1);
  const y = (n) => (n * height).toFixed(1);
  const unit = Math.min(width, height);
  const line = (list) => list.map(([a, b]) => `${x(a)} ${y(b)}`).join(' L');
  const ground = (list) => `M${line(list)} V${height} H0 Z`;
  // A pine is three triangles; its size follows the smaller side, so it never looks stretched.
  const pine = ([a, b, h]) =>
    [0, 1, 2]
      .map((k) => {
        const top = b * height - h * unit * (1.9 - k * 0.42);
        const foot = top + h * unit * 0.85;
        const half = h * unit * (0.2 + k * 0.09);
        return `M${x(a)} ${top.toFixed(1)} L${(a * width + half).toFixed(1)} ${foot.toFixed(1)} L${(a * width - half).toFixed(1)} ${foot.toFixed(1)} Z`;
      })
      .join(' ');
  const cloud = ([a, b, w, h]) => `M${x(a - w)} ${y(b)} Q${x(a - w * 0.4)} ${y(b - h * 0.6)} ${x(a - w * 0.1)} ${y(b - h)} Q${x(a + w * 0.4)} ${y(b - h * 1.3)} ${x(a + w)} ${y(b)} Q${x(a)} ${y(b + h * 0.7)} ${x(a - w)} ${y(b)} Z`;
  const m = { x: 0.82 * width, y: moonY * height, r: unit * 0.055 };
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={s.sky[0]} />
          <Stop offset="0.45" stopColor={s.sky[1]} />
          <Stop offset="0.78" stopColor={s.sky[2]} />
        </LinearGradient>
        <LinearGradient id={`${id}mist`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={s.sky[2]} stopOpacity={0} />
          <Stop offset="1" stopColor={s.sky[2]} stopOpacity={0.45} />
        </LinearGradient>
        <RadialGradient id={`${id}sun`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={s.sun?.color ?? '#C9CCFF'} stopOpacity={s.sun ? 0.75 : 0.22} />
          <Stop offset="0.4" stopColor={s.sun?.color ?? '#C9CCFF'} stopOpacity={s.sun ? 0.28 : 0.08} />
          <Stop offset="1" stopColor={s.sun?.color ?? '#C9CCFF'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
      {STARS.slice(0, s.stars).map((star, i) => (
        <Circle key={i} cx={x(star.x)} cy={y(star.y)} r={star.r} fill="#FFFFFF" fillOpacity={star.o} />
      ))}
      {s.moon ? (
        <>
          <Circle cx={m.x} cy={m.y} r={m.r * 3.2} fill={`url(#${id}sun)`} />
          <Path d={`M${m.x + m.r * 0.5} ${m.y - m.r * 0.866} A${m.r} ${m.r} 0 1 0 ${m.x + m.r * 0.5} ${m.y + m.r * 0.866} A${m.r * 0.92} ${m.r * 0.92} 0 0 1 ${m.x + m.r * 0.5} ${m.y - m.r * 0.866} Z`} fill="#DDE0F5" fillOpacity={0.9} />
        </>
      ) : null}
      {s.sun ? (
        <>
          <Circle cx={x(s.sun.x)} cy={y(s.sun.y)} r={unit * s.sun.r * 3.6} fill={`url(#${id}sun)`} />
          <Circle cx={x(s.sun.x)} cy={y(s.sun.y)} r={unit * s.sun.r} fill={s.sun.color} />
        </>
      ) : null}
      {s.clouds ? <Path d={CLOUDS.map(cloud).join(' ')} fill={s.clouds[0]} fillOpacity={s.clouds[1]} /> : null}
      <Path d={ground(FAR)} fill={s.land[0]} />
      <Rect x={0} y={y(0.6)} width={width} height={y(0.2)} fill={`url(#${id}mist)`} />
      <Path d={ground(NEAR)} fill={s.land[1]} />
      <Path d={LIT.map((p) => `M${line(p)} Z`).join(' ')} fill={s.sun?.color ?? '#B9BEFF'} fillOpacity={s.sun ? 0.2 : 0.07} />
      <Path d={PINES.map(pine).join(' ')} fill={s.land[2]} />
      <Path d={`M0 ${y(0.89)} Q${x(0.26)} ${y(0.8)} ${x(0.52)} ${y(0.87)} T${width} ${y(0.86)} V${height} H0 Z`} fill={s.land[2]} />
    </Svg>
  );
}
