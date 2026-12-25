import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import HabitIcon from './HabitIcon';
import { cloudsPath, dotsPath, freeSpots, gardenLayout, grassPath, hillPath, mix, rainPath, randomOf, skyGaps, starsPath } from './gardenArt';
import { footFlowers, guestShapes, guestsOn } from './gardenGuests';
import { NAMES, kindIn, plantHeight, plantScale, plantShapes, tintOf } from './gardenPlants';
import { NIGHT, moonPath, skyAt } from './gardenSky';
import { STAGES, habitStats, nextBloom } from './habitStats';
import { useNow } from './now';
import { useStore } from './store';
import { colors, MIN_TAP, num } from './theme';
import { timeOffNow } from './wellbeing';

const GLOW = '#FFE9A0';

const Shapes = ({ shapes }) =>
  shapes.map((s, i) =>
    s.stroke ? <Path key={i} d={s.d} stroke={s.stroke} strokeWidth={s.w} strokeLinecap="round" fill="none" /> : <Path key={i} d={s.d} fill={s.fill} fillOpacity={s.o ?? 1} />
  );

/** A plant standing on (x, y). One left alone leans over and pales a little; it's still there when you come back. */
export function Plant({ habit, stats, x, y, scale, far = 0, haze = NIGHT.haze }) {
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
}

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
          <Circle cx={sun.x} cy={sun.y} r={42} fill={`url(#${tag}moon)`} />
          <Circle cx={sun.x} cy={sun.y} r={13} fill="#FFF0C4" />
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
      {sky.day > 0.2 || sky.rain ? <Path d={cloudsPath(width, sky.rain ? 6 : 3)} fill={sky.rain ? '#B9C6E4' : '#FFFFFF'} fillOpacity={sky.rain ? 0.3 : 0.42} /> : null}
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
      {sky.dots ? <Path d={dotsPath(y, r, width)} fill={sky.dots} fillOpacity={0.55} /> : null}
    </>
  );
}

const STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function Firefly({ style }) {
  return (
    <View style={[styles.fly, style]}>
      <View style={styles.flyGlow}>
        <View style={styles.flyCore} />
      </View>
    </View>
  );
}

const WINGS = ['#FFF3C9', '#FFC2D8', '#FFFFFF'];
function Butterfly({ style, turn, wing }) {
  return (
    <View style={[styles.wings, style]}>
      <Svg width={14} height={12} viewBox="-7 -6 14 12">
        <G transform={`rotate(${turn})`}>
          <Path d="M0 0C-2 -5.6 -7 -5.6 -6.4 -1.8C-6 0.4 -3 0.8 0 0C3 0.8 6 0.4 6.4 -1.8C7 -5.6 2 -5.6 0 0ZM0 0C-3 0.4 -5 2.4 -3.8 4.2C-2.4 5.8 -0.6 3.4 0 0.6C0.6 3.4 2.4 5.8 3.8 4.2C5 2.4 3 0.4 0 0Z" fill={wing} />
          <Path d="M0 -2.6V2.8" stroke="#4A3B5E" strokeWidth={1.1} strokeLinecap="round" />
        </G>
      </Svg>
    </View>
  );
}

/**
 * Over a habit done today: fireflies at night, butterflies by day. One, or two for the big plants. They all drift on
 * one clock, each at its own moment.
 */
function Fliers({ clock, phase, x, y, tall, day }) {
  const wave = (turns, size, middle = 0) =>
    clock.interpolate({ inputRange: STEPS.map((s) => s / 8), outputRange: STEPS.map((s) => middle + size * Math.sin(Math.PI * 2 * ((s / 8) * turns + phase))) });
  const One = day ? Butterfly : Firefly;
  const wing = WINGS[Math.floor(phase * 300) % 3];
  const [a, b] = phase > 0.5 ? ['left', 'right'] : ['right', 'left'];
  return (
    <Animated.View
      style={[styles.flies, { left: x - 26, top: y - tall, height: tall, opacity: day ? 1 : wave(2, 0.25, 0.75), transform: [{ translateX: wave(1, day ? 7 : 5) }, { translateY: wave(2, day ? 4 : 3) }] }]}
    >
      <One style={{ [a]: 2, top: 0 }} turn={24} wing={wing} />
      {tall > 44 ? <One style={{ [b]: 0, top: tall * 0.42 }} turn={-20} wing={wing} /> : null}
    </Animated.View>
  );
}

/** A slow clock from 0 to 1, over and over; it stands still with Reduce Motion on. */
function useClock(on) {
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return undefined;
    let loop;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still || gone) return;
        loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
        loop.start();
      });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [on, clock]);
  return clock;
}

/** Someone who lives in the garden, standing on (x, y). */
const Guest = ({ kind, day, x, y, scale = 1, flip }) => (
  <G transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -scale : scale} ${scale})`}>
    <Shapes shapes={guestShapes(kind, day)} />
  </G>
);

/**
 * Every habit is a plant of its own that grows with its strength, under the sky of this hour. The ones done today have
 * fireflies, or butterflies. Tap a plant to open its habit: onOpen(habit).
 */
export default function HabitGarden({ today, onOpen }) {
  const { state } = useStore();
  const now = useNow();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(200, Math.min(screen, 640) - 42));
  const list = state.habits.map((habit) => ({ habit, stats: habitStats(state, habit, today), kind: kindIn(state.habits, habit) }));
  const lit = list.filter((p) => p.stats.doneToday).length;
  const clock = useClock(lit > 0);
  if (!list.length) return null;
  // On a rough day, or ill, nothing is lost: the rain takes care of the garden.
  const away = timeOffNow(state, today);
  const rain = !!state.badDays?.[today] || (away?.why === 'ill' && away.from <= today);
  const sky = skyAt(now, rain);
  const layout = gardenLayout(list.map((p) => plantHeight(p.stats.stage, p.kind)), width, list.map((p) => p.habit.id));
  const { height, rows, pitch } = layout;
  const { here, came } = guestsOn(state, today);
  const free = freeSpots(layout, width);
  const spot = (t) => free[Math.min(free.length - 1, Math.round(t * (free.length - 1)))];
  const gaps = skyGaps(layout, width);
  const next = nextBloom(list);
  const lives = (kind) => here.includes(kind);
  const words = came ? came.text : rain && !lit ? 'The rain waters it today' : `${lit} done today`;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.top}>
          <Text style={styles.title} accessibilityRole="header">
            Your garden
          </Text>
          <View style={styles.count} accessible accessibilityLabel={words}>
            <View style={[styles.flyCore, !lit && { backgroundColor: colors.muted }]} />
            <Text style={styles.countText}>{words}</Text>
          </View>
        </View>
        {next ? <Text style={styles.next}>{next}</Text> : null}
      </View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={height}>
            <NightSky width={width} height={height} tag="garden" sky={sky} horizon={rows[0].y} />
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
                  <Hill y={row.y} r={r} near={near} width={width} height={height} tag="garden" sky={sky} />
                  {row.spots.map((s) => (
                    <Plant key={list[s.i].habit.id} habit={list[s.i].habit} stats={list[s.i].stats} x={s.x} y={s.y} scale={s.scale} far={(1 - near) * 0.7} haze={sky.haze} />
                  ))}
                  {front && lives('lamp') ? <Guest kind="lamp" day={sky.day} {...spot(0)} flip /> : null}
                  {front && lives('bird') ? <Guest kind="bird" day={sky.day} {...spot(0)} /> : null}
                  {front && lives('hedgehog') ? <Guest kind="hedgehog" day={sky.day} {...spot(0.34)} /> : null}
                  {front && lives('cat') ? <Guest kind="cat" day={sky.day} {...spot(0.8)} /> : null}
                  {front && rain ? <Path d={rainPath(width, height)} stroke="#CFE0FF" strokeOpacity={0.28} strokeWidth={1.1} strokeLinecap="round" fill="none" /> : null}
                </Svg>
              </View>
              {row.spots.map((s) => {
                const { habit, stats, kind } = list[s.i];
                const tall = plantHeight(stats.stage, kind) * s.scale;
                const reach = Math.max(MIN_TAP, tall);
                const wide = Math.max(MIN_TAP, Math.min(pitch, 96));
                return (
                  <React.Fragment key={habit.id}>
                    {stats.doneToday ? <Fliers clock={clock} phase={randomOf(`fly${habit.id}`)()} x={s.x} y={s.y - 4} tall={Math.max(24, tall)} day={sky.day > 0.3 && !rain} /> : null}
                    <Pressable
                      onPress={() => onOpen(habit)}
                      accessibilityRole="button"
                      accessibilityLabel={`${habit.name}, ${NAMES[kind].toLowerCase()}, ${STAGES[stats.stage].name.toLowerCase()}, strength ${stats.strength}${stats.doneToday ? ', done today' : ''}`}
                      style={({ pressed }) => [styles.spot, { left: s.x - wide / 2, width: wide, top: s.y - reach, height: reach + 26 }, pressed && { opacity: 0.6 }]}
                    >
                      <HabitIcon habit={habit} size={20} style={[styles.sign, stats.lean > 0.3 && { opacity: 0.65 }]} />
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card, overflow: 'hidden', marginBottom: 14 },
  head: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  next: { color: colors.muted, fontSize: 14, marginTop: 3, ...num },
  count: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  countText: { color: colors.muted, fontSize: 14, flexShrink: 1, ...num },
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  // The same dark tile at any hour, so the icon reads over a green hill too.
  sign: { marginBottom: 2, backgroundColor: 'rgba(12, 15, 42, 0.5)' },
  flies: { position: 'absolute', width: 52, pointerEvents: 'none' },
  fly: { position: 'absolute', width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}1C` },
  flyGlow: { width: 11, height: 11, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}40` },
  flyCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: GLOW },
  wings: { position: 'absolute', width: 14, height: 12 },
});
