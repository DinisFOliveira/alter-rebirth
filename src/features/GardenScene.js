import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { cloudsPath, dotsPath, fallPath, freeSpots, gardenLayout, grassPath, hillPath, mix, rainPath, randomOf, raysPath, skyGaps, starsPath } from './gardenArt';
import { footFlowers, guestShapes } from './gardenGuests';
import { kindIn, plantScale, plantShapes, tintOf } from './gardenPlants';
import { NIGHT, moonPath } from './gardenSky';
import { useStore } from './store';

/** What the garden is drawn with: its sky, its hills, its plants and who lives there. HabitGarden.js puts today on it, GardenYear.js every day. */
const Shapes = ({ shapes }) =>
  shapes.map((s, i) =>
    s.stroke ? <Path key={i} d={s.d} stroke={s.stroke} strokeWidth={s.w} strokeLinecap="round" fill="none" /> : <Path key={i} d={s.d} fill={s.fill} fillOpacity={s.o ?? 1} />
  );

/** A plant standing on (x, y). One left alone leans over and pales a little; it's still there when you come back. */
export const Plant = React.memo(function Plant({ habit, stats, x, y, scale, far = 0, haze = NIGHT.haze }) {
  const { state } = useStore();
  const random = randomOf(habit.id);
  const flip = random() < 0.5 ? -1 : 1;
  const own = 0.93 + random() * 0.14;
  const size = scale * own * plantScale(stats.stage);
  // A tree is stiffer than a flower.
  const lean = stats.lean * (stats.stage >= 4 ? 7 : 20) + (random() - 0.5) * 4;
  const shapes = plantShapes({ species: kindIn(state.habits, habit), color: tintOf(habit), stage: stats.stage, strength: stats.strength, id: habit.id, pale: stats.lean, far, haze });
  const ground = shapes.filter((s) => s.still);
  const foot = footFlowers(stats.total, tintOf(habit), random);
  const at = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
  const big = `scale(${(flip * size).toFixed(3)} ${size.toFixed(3)})`;
  return (
    <>
      <Ellipse cx={x} cy={y + 1} rx={(stats.stage >= 4 ? 17 : 10) * size} ry={2.6 * size} fill="#070A20" fillOpacity={0.4} />
      {ground.length ? (
        <G transform={`${at} ${big}`}>
          <Shapes shapes={ground} />
        </G>
      ) : null}
      <G transform={`${at} rotate(${lean.toFixed(1)}) ${big}`}>
        <Shapes shapes={shapes.filter((s) => !s.still)} />
      </G>
      {foot.length ? (
        <G transform={`${at} scale(${scale.toFixed(2)})`}>
          <Shapes shapes={foot} />
        </G>
      ) : null}
    </>
  );
});

/**
 * The sky over the garden, down to `horizon`, with hills far away. Without a `sky` it's night, with a moon that never
 * changes.
 */
export function NightSky({ width, height, tag, sky = NIGHT, horizon = height }) {
  const moon = { x: width - 46, y: 36, r: 13 };
  const base = horizon < height ? horizon + 2 : height * 0.52;
  const low = horizon / height;
  const sun = sky.sun == null ? null : { x: width * (0.1 + sky.sun * 0.8), y: 30 + 90 * (2 * sky.sun - 1) ** 2 };
  return (
    <>
      <Defs>
        <LinearGradient id={`${tag}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky.sky[0]} />
          <Stop offset={low * 0.55} stopColor={sky.sky[1]} />
          <Stop offset={low} stopColor={sky.sky[2]} />
        </LinearGradient>
        <RadialGradient id={`${tag}moon`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={sun ? '#FFE7B0' : '#BFD0FF'} stopOpacity={sun ? 0.6 : 0.35} />
          <Stop offset="1" stopColor={sun ? '#FFE7B0' : '#BFD0FF'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${tag}sky)`} />
      {sky.stars > 0 ? (
        <>
          <Path d={starsPath(width, height * 0.6, 0)} fill="#FFFFFF" fillOpacity={0.45 * sky.stars} />
          <Path d={starsPath(width, height * 0.45, 1)} fill="#FFFFFF" fillOpacity={0.85 * sky.stars} />
        </>
      ) : null}
      {sun ? (
        <>
          {/* In summer it is the biggest thing in the sky. */}
          <Circle cx={sun.x} cy={sun.y} r={sky.high ? 74 : 42} fill={`url(#${tag}moon)`} />
          {sky.high ? <Path d={raysPath(sun.x, sun.y, 24, 40)} fill="#FFE27A" fillOpacity={0.75} /> : null}
          <Circle cx={sun.x} cy={sun.y} r={sky.high ? 19 : 13} fill={sky.high ? '#FFD84D' : '#FFF0C4'} />
        </>
      ) : sky.rain ? null : (
        <>
          <Circle cx={moon.x} cy={moon.y} r={moon.r * 3} fill={`url(#${tag}moon)`} />
          {sky.moon == null ? null : <Circle cx={moon.x} cy={moon.y} r={moon.r} fill="#8F9CD8" fillOpacity={0.2} />}
          <Path
            d={
              sky.moon == null
                ? `M${moon.x + 4} ${moon.y - moon.r}A${moon.r} ${moon.r} 0 1 0 ${moon.x + moon.r} ${moon.y + 5}A${moon.r * 0.86} ${moon.r * 0.86} 0 0 1 ${moon.x + 4} ${moon.y - moon.r}Z`
                : moonPath(moon.x, moon.y, moon.r, sky.moon)
            }
            fill="#F3EFD8"
          />
        </>
      )}
      {sky.day > 0.2 || sky.rain ? <Path d={cloudsPath(width, sky.rain ? 6 : sky.high ? 2 : 3)} fill={sky.rain ? '#B9C6E4' : '#FFFFFF'} fillOpacity={sky.rain ? 0.3 : 0.42} /> : null}
      <Path
        d={`M0 ${base}Q${width * 0.14} ${base - 30} ${width * 0.3} ${base - 8}T${width * 0.62} ${base - 12}T${width} ${base - 16}V${height}H0Z`}
        fill={sky.back}
        fillOpacity={0.55}
      />
    </>
  );
}

/** A hill with its lit edge, its grass and the small flowers of the season. `near`: 0 at the back to 1 at the front. */
export function Hill({ y, r, near, width, height, tag, sky = NIGHT }) {
  const color = mix(sky.far, sky.near, near);
  return (
    <>
      <Defs>
        <LinearGradient id={`${tag}hill${r}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mix(color, sky.lit, 0.2)} />
          <Stop offset="0.6" stopColor={color} />
        </LinearGradient>
      </Defs>
      <Path d={hillPath(y, r, width, height)} fill={`url(#${tag}hill${r})`} />
      <Path d={hillPath(y, r, width)} stroke={sky.lit} strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
      <Path d={grassPath(y, r, width)} stroke={mix(color, sky.grass, 0.45)} strokeWidth={1.2} strokeLinecap="round" fill="none" />
      {(sky.dots || []).map((c, i) => (
        <Path key={c} d={dotsPath(y, r, width, i)} fill={c} fillOpacity={0.75} />
      ))}
      {sky.snow ? <Path d={hillPath(y + 1.5, r, width)} stroke={sky.snow} strokeOpacity={0.75} strokeWidth={5} strokeLinejoin="round" fill="none" /> : null}
    </>
  );
}

export const STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** A slow clock from 0 to 1, over and over; it stands still with Reduce Motion on. */
export function useClock(on, ms = 9000) {
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return undefined;
    let loop;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still || gone) return;
        loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
        loop.start();
      });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [on, ms, clock]);
  return clock;
}

const FALLS = { snow: ['#FFFFFF', '#FFFFFF'], petals: ['#FFC2D8', '#FFE3EE'], leaves: ['#E8893A', '#D9583A'] };
const FALL_MS = 26000;

/** Snow, petals or leaves coming down over the whole garden: two sheets that repeat, the near one faster. */
function Falling({ kind, width, height }) {
  const clock = useClock(true, FALL_MS);
  // Drawn at half its size: small soft things, and each sheet that moves is a picture in memory.
  const [w, h] = [width / 2, height / 2];
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      {[0, 1].map((which) => {
        const d = fallPath(kind, width, height, which);
        return (
          <Animated.View
            key={which}
            style={{
              position: 'absolute',
              left: w / 2,
              top: h,
              transform: [
                { translateY: clock.interpolate(which ? { inputRange: [0, 0.5, 0.5001, 1], outputRange: [-height, 0, -height, 0] } : { inputRange: [0, 1], outputRange: [-height, 0] }) },
                { translateX: clock.interpolate({ inputRange: STEPS.map((s) => s / 8), outputRange: STEPS.map((s) => (which ? 7 : 4) * Math.sin(Math.PI * s * 0.5)) }) },
                { scale: 2 },
              ],
            }}
          >
            <Svg width={w} height={h * 2} viewBox={`0 0 ${width} ${height * 2}`}>
              <Path d={d} fill={FALLS[kind][which]} fillOpacity={which ? 0.85 : 0.6} />
              <G transform={`translate(0 ${height})`}>
                <Path d={d} fill={FALLS[kind][which]} fillOpacity={which ? 0.85 : 0.6} />
              </G>
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Someone who lives in the garden, standing on (x, y). */
const Guest = ({ kind, day, x, y, scale = 1, flip }) => (
  <G transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -scale : scale} ${scale})`}>
    <Shapes shapes={guestShapes(kind, day)} />
  </G>
);

/**
 * The garden itself: `list` is [{ habit, stats, kind }], drawn for `sizes` (their full sizes, so nothing changes place
 * while they grow; without `stats` it isn't there yet, and its place stays empty), under `sky`, with who lives there (`here`). `children` gets what it needs to put things over a plant.
 */
export function Scene({ list, sizes, width, sky, here = [], rain = false, tag = 'garden', children }) {
  const layout = gardenLayout(sizes, width, list.map((p) => p.habit.id));
  const { height, rows, pitch } = layout;
  const free = freeSpots(layout, width);
  const spot = (t) => free[Math.min(free.length - 1, Math.round(t * (free.length - 1)))];
  const gaps = skyGaps(layout, width);
  const lives = (kind) => here.includes(kind);
  return (
    <View style={{ height, width }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={width} height={height}>
          <NightSky width={width} height={height} tag={tag} sky={sky} horizon={rows[0].y} />
          {lives('cabin') ? <Guest kind="cabin" day={sky.day} x={gaps[0]} y={rows[0].y - 6} scale={0.9} /> : null}
          {lives('balloon') && !rain ? <Guest kind="balloon" day={sky.day} x={gaps[1] ?? width * 0.3} y={46} scale={0.85} /> : null}
        </Svg>
      </View>
      {rows.map((row, r) => {
        const near = rows.length > 1 ? r / (rows.length - 1) : 0.7;
        const front = r === rows.length - 1;
        return (
          <View key={r} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width={width} height={height}>
                <Hill y={row.y} r={r} near={near} width={width} height={height} tag={tag} sky={sky} />
                {row.spots.map((s) =>
                  list[s.i].stats ? (
                    <Plant key={list[s.i].habit.id} habit={list[s.i].habit} stats={list[s.i].stats} x={s.x} y={s.y} scale={s.scale} far={(1 - near) * 0.7} haze={sky.haze} />
                  ) : null
                )}
                {front && lives('lamp') ? <Guest kind="lamp" day={sky.day} {...spot(0)} flip /> : null}
                {front && lives('bird') ? <Guest kind="bird" day={sky.day} {...spot(0)} /> : null}
                {front && lives('hedgehog') ? <Guest kind="hedgehog" day={sky.day} {...spot(0.34)} /> : null}
                {front && lives('cat') ? <Guest kind="cat" day={sky.day} {...spot(0.8)} /> : null}
                {front && rain ? <Path d={rainPath(width, height)} stroke="#CFE0FF" strokeOpacity={0.28} strokeWidth={1.1} strokeLinecap="round" fill="none" /> : null}
              </Svg>
            </View>
            {children ? row.spots.map((s) => children({ ...list[s.i], ...s, pitch })) : null}
          </View>
        );
      })}
      {sky.falls ? <Falling kind={sky.falls} width={width} height={height} /> : null}
    </View>
  );
}
