import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * The sky behind the alter: it follows the perfect days in a row, from night to a golden morning.
 * The top stays dark enough for the white name over it.
 */
const SCENES = [
  { from: 0, name: 'night', sky: ['#07070F', '#0D0D1C', '#17172E'], land: ['#0F0F1D', '#0A0A14'], stars: 26, sun: null },
  { from: 1, name: 'the last of the night', sky: ['#0A0A18', '#16143A', '#33265C'], land: ['#151330', '#0C0B1C'], stars: 18, sun: null },
  { from: 3, name: 'dawn', sky: ['#110F28', '#3A2458', '#8A4168'], land: ['#1D1536', '#100C20'], stars: 9, sun: { x: 0.78, y: 0.74, r: 0.1, color: '#FFB27A' } },
  { from: 7, name: 'sunrise', sky: ['#1A1436', '#8A3F6E', '#FF9F43'], land: ['#2A1A3C', '#150E24'], stars: 4, sun: { x: 0.79, y: 0.6, r: 0.11, color: '#FFE0A0' } },
  { from: 14, name: 'morning', sky: ['#1B2A5A', '#4C74BE', '#FFD9A0'], land: ['#23406B', '#142645'], stars: 0, sun: { x: 0.81, y: 0.42, r: 0.1, color: '#FFF0C2' } },
  { from: 30, name: 'a golden day', sky: ['#0E2A63', '#3F8FD6', '#FFE08A'], land: ['#B8791F', '#5E3A0C'], stars: 0, sun: { x: 0.82, y: 0.27, r: 0.1, color: '#FFE89A' } },
];

/** The scene for this many perfect days in a row, and the days until the next one (null at the last). */
export function sceneFor(streak) {
  let i = 0;
  SCENES.forEach((s, k) => {
    if (streak >= s.from) i = k;
  });
  return { ...SCENES[i], next: SCENES[i + 1] ? SCENES[i + 1].from - streak : null, nextName: SCENES[i + 1]?.name ?? null };
}

// Stars stay where they are from one day to the next.
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 61.8) % 100) / 100, y: (((i * 37.3) % 58) + 2) / 100, r: i % 5 === 0 ? 1.7 : 1.1, o: 0.35 + (i % 4) * 0.18 }));

export default function Scenery({ streak = 0, width, height, tag = '' }) {
  const s = sceneFor(streak);
  if (!(width > 0 && height > 0)) return null;
  const id = `${tag}sky${s.from}`;
  const x = (n) => (n * width).toFixed(1);
  const y = (n) => (n * height).toFixed(1);
  const unit = Math.min(width, height);
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={s.sky[0]} />
          <Stop offset="0.58" stopColor={s.sky[1]} />
          <Stop offset="1" stopColor={s.sky[2]} />
        </LinearGradient>
        <RadialGradient id={`${id}sun`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={s.sun?.color ?? '#000'} stopOpacity={0.55} />
          <Stop offset="1" stopColor={s.sun?.color ?? '#000'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
      {STARS.slice(0, s.stars).map((star, i) => (
        <Circle key={i} cx={x(star.x)} cy={y(star.y)} r={star.r} fill="#FFFFFF" fillOpacity={star.o} />
      ))}
      {s.sun ? (
        <>
          <Circle cx={x(s.sun.x)} cy={y(s.sun.y)} r={unit * s.sun.r * 2.8} fill={`url(#${id}sun)`} />
          <Circle cx={x(s.sun.x)} cy={y(s.sun.y)} r={unit * s.sun.r} fill={s.sun.color} />
        </>
      ) : null}
      <Path d={`M0 ${y(0.8)} L${x(0.2)} ${y(0.66)} L${x(0.36)} ${y(0.77)} L${x(0.54)} ${y(0.69)} L${x(0.74)} ${y(0.8)} L${x(0.88)} ${y(0.71)} L${width} ${y(0.79)} V${height} H0 Z`} fill={s.land[0]} />
      <Path d={`M0 ${y(0.9)} Q${x(0.26)} ${y(0.8)} ${x(0.52)} ${y(0.87)} T${width} ${y(0.86)} V${height} H0 Z`} fill={s.land[1]} />
    </Svg>
  );
}
