import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import HabitIcon from './HabitIcon';
import { STATS } from './alter';
import { gardenLayout, grassPath, hillPath, mix, plantHeight, plantScale, plantShapes, randomOf, starsPath } from './gardenArt';
import { STAGES, habitStats } from './habitStats';
import { useStore } from './store';
import { colors, MIN_TAP, num } from './theme';

const SKY = ['#0B1030', '#1A2255', '#3A3F86'];
const FAR_HILL = '#2F3A7E';
const NEAR_HILL = '#151C45';
const GLOW = '#FFE9A0';

/** A plant standing on (x, y). One left alone leans over and pales a little; it's still there when you come back. */
export function Plant({ habit, stats, x, y, scale, far = 0 }) {
  const random = randomOf(habit.id);
  const flip = random() < 0.5 ? -1 : 1;
  const own = 0.95 + random() * 0.1;
  const size = scale * own * plantScale(stats.stage);
  // A tree is stiffer than a flower.
  const lean = stats.lean * (stats.stage >= 4 ? 7 : 20) + (random() - 0.5) * 4;
  const shapes = plantShapes({
    species: STATS[habit.stat] ? habit.stat : 'discipline',
    color: (STATS[habit.stat] || STATS.discipline).color,
    stage: stats.stage,
    strength: stats.strength,
    id: habit.id,
    pale: stats.lean,
    far,
  });
  return (
    <>
      <Ellipse cx={x} cy={y + 1} rx={(stats.stage >= 4 ? 17 : 10) * size} ry={2.6 * size} fill="#070A20" fillOpacity={0.4} />
      <G transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${lean.toFixed(1)}) scale(${(flip * size).toFixed(3)} ${size.toFixed(3)})`}>
        {shapes.map((s, i) =>
          s.stroke ? (
            <Path key={i} d={s.d} stroke={s.stroke} strokeWidth={s.w} strokeLinecap="round" fill="none" />
          ) : (
            <Path key={i} d={s.d} fill={s.fill} fillOpacity={s.o ?? 1} />
          )
        )}
      </G>
    </>
  );
}

/** The night over the garden: sky, stars, a moon and far away hills. */
export function NightSky({ width, height, tag }) {
  const moon = { x: width - 46, y: 36, r: 13 };
  const base = height * 0.52;
  return (
    <>
      <Defs>
        <LinearGradient id={`${tag}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={SKY[0]} />
          <Stop offset="0.5" stopColor={SKY[1]} />
          <Stop offset="1" stopColor={SKY[2]} />
        </LinearGradient>
        <RadialGradient id={`${tag}moon`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#BFD0FF" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#BFD0FF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${tag}sky)`} />
      <Path d={starsPath(width, height * 0.6, 0)} fill="#FFFFFF" fillOpacity={0.45} />
      <Path d={starsPath(width, height * 0.45, 1)} fill="#FFFFFF" fillOpacity={0.85} />
      <Circle cx={moon.x} cy={moon.y} r={moon.r * 3} fill={`url(#${tag}moon)`} />
      <Path
        d={`M${moon.x + 4} ${moon.y - moon.r}A${moon.r} ${moon.r} 0 1 0 ${moon.x + moon.r} ${moon.y + 5}A${moon.r * 0.86} ${moon.r * 0.86} 0 0 1 ${moon.x + 4} ${moon.y - moon.r}Z`}
        fill="#F3EFD8"
      />
      <Path
        d={`M0 ${base}Q${width * 0.14} ${base - 30} ${width * 0.3} ${base - 8}T${width * 0.62} ${base - 12}T${width} ${base - 16}V${height}H0Z`}
        fill="#343F88"
        fillOpacity={0.55}
      />
    </>
  );
}

/** A hill with its lit edge and its grass. `near` goes from 0 at the back to 1 at the front. */
export function Hill({ y, r, near, width, height, tag }) {
  const color = mix(FAR_HILL, NEAR_HILL, near);
  return (
    <>
      <Defs>
        <LinearGradient id={`${tag}hill${r}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mix(color, '#5B6BC4', 0.28)} />
          <Stop offset="0.6" stopColor={color} />
        </LinearGradient>
      </Defs>
      <Path d={hillPath(y, r, width, height)} fill={`url(#${tag}hill${r})`} />
      <Path d={hillPath(y, r, width)} stroke="#8C9BE8" strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
      <Path d={grassPath(y, r, width)} stroke={mix(color, '#58B79B', 0.45)} strokeWidth={1.2} strokeLinecap="round" fill="none" />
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

/** Fireflies over a habit done today: one, or two for the big plants. They all drift on one clock, each at its own moment. */
function Fireflies({ clock, phase, x, y, tall }) {
  const wave = (turns, size, middle = 0) =>
    clock.interpolate({ inputRange: STEPS.map((s) => s / 8), outputRange: STEPS.map((s) => middle + size * Math.sin(Math.PI * 2 * ((s / 8) * turns + phase))) });
  return (
    <Animated.View style={[styles.flies, { left: x - 26, top: y - tall, height: tall, opacity: wave(2, 0.25, 0.75), transform: [{ translateX: wave(1, 5) }, { translateY: wave(2, 3) }] }]}>
      <Firefly style={{ [phase > 0.5 ? 'left' : 'right']: 2, top: 0 }} />
      {tall > 44 ? <Firefly style={{ [phase > 0.5 ? 'right' : 'left']: 0, top: tall * 0.42 }} /> : null}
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

/**
 * Every habit is a plant that grows with its strength, on the hills of one night. The ones done today have
 * fireflies. Tap a plant to open its habit: onOpen(habit).
 */
export default function HabitGarden({ today, onOpen }) {
  const { state } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(200, Math.min(screen, 640) - 42));
  const list = state.habits.map((habit) => ({ habit, stats: habitStats(state, habit, today) }));
  const lit = list.filter((p) => p.stats.doneToday).length;
  const clock = useClock(lit > 0);
  if (!list.length) return null;
  const { height, rows, pitch } = gardenLayout(list.map((p) => p.stats.stage), width);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          Your garden
        </Text>
        <View style={styles.count} accessible accessibilityLabel={`${lit} of ${list.length} done today`}>
          <View style={[styles.flyCore, !lit && { backgroundColor: colors.muted }]} />
          <Text style={styles.countText}>
            {lit}/{list.length} today
          </Text>
        </View>
      </View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={height}>
            <NightSky width={width} height={height} tag="garden" />
          </Svg>
        </View>
        {rows.map((row, r) => {
          const near = rows.length > 1 ? r / (rows.length - 1) : 0.7;
          return (
            <View key={r} style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg width={width} height={height}>
                  <Hill y={row.y} r={r} near={near} width={width} height={height} tag="garden" />
                  {row.spots.map((s) => (
                    <Plant key={list[s.i].habit.id} {...list[s.i]} x={s.x} y={s.y} scale={s.scale} far={(1 - near) * 0.7} />
                  ))}
                </Svg>
              </View>
              {row.spots.map((s) => {
                const { habit, stats } = list[s.i];
                const tall = plantHeight(stats.stage) * s.scale;
                const reach = Math.max(MIN_TAP, tall);
                const wide = Math.max(MIN_TAP, Math.min(pitch, 96));
                return (
                  <React.Fragment key={habit.id}>
                    {stats.doneToday ? <Fireflies clock={clock} phase={randomOf(`fly${habit.id}`)()} x={s.x} y={s.y - 4} tall={Math.max(24, tall)} /> : null}
                    <Pressable
                      onPress={() => onOpen(habit)}
                      accessibilityRole="button"
                      accessibilityLabel={`${habit.name}, ${STAGES[stats.stage].name.toLowerCase()}, strength ${stats.strength}${stats.doneToday ? ', done today' : ''}`}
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
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  countText: { color: colors.muted, fontSize: 14, ...num },
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  sign: { marginBottom: 2 },
  flies: { position: 'absolute', width: 52, pointerEvents: 'none' },
  fly: { position: 'absolute', width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}1C` },
  flyGlow: { width: 11, height: 11, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}40` },
  flyCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: GLOW },
});
