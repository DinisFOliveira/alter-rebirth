import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { go, useStill } from './alterLife';
import { mix } from './alterArt';
import { alterStyle, isThemed } from './alterStyle';
import { HEART, SHEET, embers, flames } from './fire';

const native = Platform.OS !== 'web';
const SOFT = 2; // drawn at half its size: fire has no sharp edges, and each piece that moves is a picture in memory
const GOLD = { back: ['#FFC24A', '#FF9A2E', '#FF5A1A'], core: ['#FFD978', '#FFF3C4', '#FFC845'] };

// Each group goes up and down in a rhythm of its own.
const FLICKER = [
  { y: [1, 1.07, 0.95, 1.04, 0.97, 1], turn: ['0deg', '1.6deg', '-1.2deg', '0.8deg', '-1.8deg', '0deg'] },
  { y: [1, 0.94, 1.08, 0.97, 1.05, 1], turn: ['0deg', '-1.8deg', '1.2deg', '-0.6deg', '1.6deg', '0deg'] },
  { y: [1, 1.03, 0.97, 1.09, 0.93, 1], turn: ['0deg', '1deg', '1.8deg', '-1.6deg', '0.6deg', '0deg'] },
];
const AT = [0, 0.2, 0.4, 0.6, 0.8, 1];
const LIFTS = [
  { at: [0, 0.7, 0.71, 1], y: [0, -46, 14, 0], o: [0.9, 0, 0, 0.9] },
  { at: [0, 0.3, 0.31, 0.8, 1], y: [-26, -46, 14, -12, -26], o: [0.5, 0, 0, 1, 0.5] },
];

/**
 * The fire behind the alter, as high as the day is done (see fire.js): `power` from 0 to 1, in the colours of its level,
 * golden on a perfect day. It fills the parent, which is the alter's own square, and rises over it. When it grows it
 * flares, so the habit you ticked is seen in it.
 * The pictures fill their square, so their fire starts farther out; `round`: from the edge of a circle that wide, in
 * points, with the parent's middle as its own. `long`: how tall next to what it could be, where there is a name over it.
 */
export default function AlterFire({ size, power, gold = false, colors: c, animated = true, tag = '', round = 0, long = round ? 0.55 : 1 }) {
  const still = useStill();
  const alive = animated && !still;
  const [a] = useState(() => ({ flicker: new Animated.Value(0), rise: new Animated.Value(0), grow: new Animated.Value(alive ? 0 : 1) }));
  const had = useRef(0);

  useEffect(() => {
    if (!alive || !(power > 0)) return undefined;
    const round = (value, duration) => Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native }));
    const loops = [round(a.flicker, 2600), round(a.rise, 4200)];
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
      [a.flicker, a.rise].forEach((v) => v.setValue(0));
    };
  }, [alive, power > 0, a]); // eslint-disable-line react-hooks/exhaustive-deps

  // From as high as it was to as high as it is: past it for a moment when it grew, and quietly when it fell.
  useEffect(() => {
    const was = had.current;
    had.current = power;
    if (!alive || !(power > 0)) {
      a.grow.setValue(1);
      return;
    }
    if (was === power) return;
    a.grow.setValue(Math.min(1.25, was / power));
    if (power > was) Animated.spring(a.grow, { toValue: 1, friction: 4, tension: 34, useNativeDriver: native }).start();
    else Animated.timing(a.grow, { toValue: 1, duration: 500, useNativeDriver: native }).start();
  }, [alive, power, a]);

  const k = size / 200;
  const from = round ? round / 2 / k : isThemed(alterStyle()) ? 72 : undefined;
  const fire = flames(power, { from, long });
  if (!fire) return null;
  const reach = (from ?? 44) - 44; // how much farther out than around a drawn one
  const w = SHEET.w * k;
  const h = SHEET.h * k;
  const back = gold ? GOLD.back : [c.color, c.color, c.glow];
  // The last habits after a perfect day turn the gold white-hot.
  const hot = Math.max(0, (power - 0.8) * 5);
  const core = gold ? [GOLD.core[0], mix(GOLD.core[1], '#FFFFFF', hot), mix(GOLD.core[2], '#FFF6D8', hot)] : [c.eye ?? c.color, mix(c.eye ?? c.color, '#FFFFFF', 0.55), c.color];
  const box = { width: w, height: h };
  const glow = Math.min(94, reach + 62 + 32 * power);
  // Everything turns and grows from its heart.
  const heart = { transformOrigin: [`${(HEART.x / SHEET.w) * 100}%`, `${(HEART.y / SHEET.h) * 100}%`, 0] };
  const sheet = (children) => (
    <View style={{ width: w / SOFT, height: h / SOFT, marginLeft: (w - w / SOFT) / 2, marginTop: (h - h / SOFT) / 2, transform: [{ scale: SOFT }] }}>
      <Svg width={w / SOFT} height={h / SOFT} viewBox={`0 0 ${SHEET.w} ${SHEET.h}`}>
        {children}
      </Svg>
    </View>
  );
  const paint = (name, d, r, [low, mid, top], o) => {
    const id = `${tag}fire${name}`;
    return sheet(
      <>
        <Defs>
          <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={HEART.x} cy={HEART.y} r={r}>
            <Stop offset={0.3} stopColor={low} stopOpacity={0} />
            <Stop offset={0.56} stopColor={low} stopOpacity={o * 0.7} />
            <Stop offset={0.72} stopColor={mid} stopOpacity={o} />
            <Stop offset={1} stopColor={top} stopOpacity={o * 0.75} />
          </RadialGradient>
        </Defs>
        <Path d={d} fill={`url(#${id})`} />
      </>
    );
  };
  const move = (n) => ({ transform: [{ rotate: a.flicker.interpolate({ inputRange: AT, outputRange: FLICKER[n].turn }) }, { scaleY: a.flicker.interpolate({ inputRange: AT, outputRange: FLICKER[n].y }) }] });
  return (
    <View pointerEvents="none" style={[styles.wrap, box, { left: -SHEET.x * k, top: round ? size / 2 - HEART.y * k : -SHEET.y * k }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, heart, { transform: [{ scaleY: a.grow }, { scaleX: go(a.grow, [0.8, 1]) }] }]}>
        {/* What shines between the flames: without it there is a dark hole around a thin alter. */}
        {sheet(
          <>
            <Defs>
              <RadialGradient id={`${tag}fireglow`} gradientUnits="userSpaceOnUse" cx={HEART.x} cy={HEART.y} r={glow}>
                <Stop offset={0} stopColor={back[1]} stopOpacity={0.4 + 0.5 * power} />
                <Stop offset={0.6} stopColor={back[1]} stopOpacity={0.34 + 0.46 * power} />
                <Stop offset={1} stopColor={back[2]} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={HEART.x} cy={HEART.y} r={glow} fill={`url(#${tag}fireglow)`} />
          </>
        )}
        {fire.back.map((d, n) => (
          <Animated.View key={n} style={[StyleSheet.absoluteFill, heart, move(n)]}>
            {paint(`b${n}`, d, reach + 88 + 72 * power, back, 0.34 + 0.56 * power)}
          </Animated.View>
        ))}
        {fire.core.map((d, n) => (
          <Animated.View key={n} style={[StyleSheet.absoluteFill, heart, move(2 - n)]}>
            {paint(`c${n}`, d, reach + 80 + 48 * power, core, 0.2 + 0.6 * power)}
          </Animated.View>
        ))}
      </Animated.View>
      {alive
        ? embers(power, from).map((group, n) => (
            <Animated.View
              key={n}
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: a.rise.interpolate({ inputRange: LIFTS[n].at, outputRange: LIFTS[n].o }),
                  transform: [{ translateY: a.rise.interpolate({ inputRange: LIFTS[n].at, outputRange: LIFTS[n].y.map((v) => v * k) }) }],
                },
              ]}
            >
              {sheet(group.map(([x, y, r]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={gold ? '#FFE08A' : c.eye ?? c.color} />))}
            </Animated.View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { position: 'absolute' } });
