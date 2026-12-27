import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { MACRO } from './diarySheets';
import { MEAL_COLOR, arcPath, layPlate, mealAt, mealTexture, wedgePath } from './plateArt';
import { colors, numBold, pixelBold } from './theme';

// On the web, Animated adds a prop the browser doesn't know.
const WebCircle = ({ collapsable, ...props }) => <Circle {...props} />;
const AnimatedCircle = Animated.createAnimatedComponent(Platform.OS === 'web' ? WebCircle : Circle);

export const PLATE = 180;
const C = PLATE / 2;
const RING = 7; // the protein ring
const RING_R = C - RING / 2;
const ROUND = 2 * Math.PI * RING_R;
const EDGE = C - RING - 4; // the edge of the plate
const OUT = EDGE - 7; // where the food ends
const IN = 38; // and where it starts
const GAP = 0.024; // between two meals, in radians to each side

/**
 * A day of food seen from above: the meals fill the plate towards the goal, what is left stays empty, and protein
 * closes the ring around it. In the middle, what matters now. Tapping a meal calls onMeal(key), the rest onPress.
 * `plate` is plateOf() of the day.
 */
export default function FoodPlate({ plate, onMeal, onPress }) {
  const laid = layPlate(plate.meals, plate.goal);
  const { got, want, hit } = plate.protein;
  const part = want ? Math.min(1, got / want) : 0;
  const [ring] = useState(() => new Animated.Value(part));
  const [drop] = useState(() => new Animated.Value(1));
  // Food put on the plate lands with a small bounce.
  const [had, setHad] = useState({ eaten: plate.eaten, times: 0 });
  if (had.eaten !== plate.eaten) setHad({ eaten: plate.eaten, times: had.times + 1 });
  useEffect(() => {
    // SVG props can't be animated by the native driver.
    Animated.timing(ring, { toValue: part, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [ring, part]);
  useEffect(() => {
    if (!had.times) return;
    drop.setValue(0.93);
    Animated.spring(drop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [drop, had.times]);

  const press = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const { locationX, locationY, offsetX, offsetY } = e.nativeEvent;
    const meal = mealAt(laid, PLATE, locationX ?? offsetX, locationY ?? offsetY);
    if (meal) onMeal?.(meal);
    else onPress?.();
  };
  const said = [
    plate.kind === 'done' ? plate.small : `${plate.big} ${plate.small}`,
    plate.goal ? `${Math.round(plate.eaten)} of ${Math.round(plate.goal)} kcal eaten` : null,
    ...plate.meals.map((m) => `${m.label} ${Math.round(m.kcal)}`),
    want ? `protein ${got} of ${want} grams` : null,
  ];
  return (
    <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={said.filter(Boolean).join(', ')} accessibilityHint="Adds food" style={({ pressed }) => [styles.box, pressed && { opacity: 0.85 }]}>
      <Svg width={PLATE} height={PLATE} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="plateBody" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#10101A" />
            <Stop offset="0.86" stopColor="#141421" />
            <Stop offset="0.9" stopColor="#2A2A41" />
            <Stop offset="1" stopColor="#202033" />
          </RadialGradient>
          <LinearGradient id="plateEdge" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6C6C96" />
            <Stop offset="0.45" stopColor="#34344E" />
            <Stop offset="1" stopColor="#1A1A28" />
          </LinearGradient>
          <LinearGradient id="plateProtein" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFA88F" />
            <Stop offset="1" stopColor={MACRO.p} />
          </LinearGradient>
        </Defs>
        <Circle cx={C} cy={C} r={RING_R} stroke={MACRO.p} strokeOpacity={want ? 0.16 : 0.06} strokeWidth={RING} fill="none" />
        {want && got > 0 ? (
          <AnimatedCircle
            cx={C}
            cy={C}
            r={RING_R}
            stroke="url(#plateProtein)"
            strokeWidth={RING}
            strokeLinecap={hit ? 'butt' : 'round'}
            fill="none"
            strokeDasharray={`${ROUND} ${ROUND}`}
            strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [ROUND, 0] })}
            transform={`rotate(-90 ${C} ${C})`}
          />
        ) : null}
        <Circle cx={C} cy={C} r={EDGE} fill="url(#plateBody)" stroke="url(#plateEdge)" strokeWidth={1.5} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: drop }] }]} pointerEvents="none">
        <Food laid={laid} />
      </Animated.View>
      <View style={styles.middle} pointerEvents="none">
        {plate.kind === 'done' ? (
          <Svg width={26} height={22} viewBox="0 0 26 22">
            <Path d="M3 12l7 7L23 4" stroke={colors.accent2} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : (
          <Text style={[styles.big, plate.big.length > 4 && styles.long]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.1}>
            {plate.big}
          </Text>
        )}
        <Text style={plate.kind === 'done' ? styles.done : styles.small} numberOfLines={2} maxFontSizeMultiplier={1.1}>
          {plate.small}
        </Text>
      </View>
    </Pressable>
  );
}

/** The meals on the plate, and dashes where there is still room. */
function Food({ laid }) {
  const end = laid.length ? laid[laid.length - 1].to : 0;
  const alone = laid.length === 1 && end > 6.28;
  return (
    <Svg width={PLATE} height={PLATE}>
      <Defs>
        <LinearGradient id="plateLight" x1="0" y1="0" x2={PLATE} y2={PLATE} gradientUnits="userSpaceOnUse">
          <Stop offset="0.1" stopColor="#FFFFFF" stopOpacity={0.34} />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.9" stopColor="#0B0B12" stopOpacity={0.34} />
        </LinearGradient>
      </Defs>
      {end < 6.1 ? <Path d={arcPath(C, (IN + OUT) / 2, end + (end ? 0.12 : 0), 6.2832 - (end ? 0.08 : 0))} stroke="#3A3A56" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" fill="none" /> : null}
      {laid.map((m) => {
        const [a, b] = alone ? [m.from, m.to] : [m.from + GAP, m.to - GAP];
        const shape = wedgePath(C, IN, OUT, a, b);
        const { fill, line } = mealTexture(m.key, C, IN, OUT, a, b);
        return (
          <React.Fragment key={m.key}>
            <Path d={shape} fill={MEAL_COLOR[m.key]} fillRule="evenodd" />
            {fill ? <Path d={fill} fill="#FFFFFF" fillOpacity={0.38} /> : null}
            {line ? <Path d={line} stroke="#FFFFFF" strokeOpacity={0.32} strokeWidth={1.5} strokeLinecap="round" fill="none" /> : null}
            <Path d={shape} fill="url(#plateLight)" fillRule="evenodd" />
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

/** The same plate the size of an icon. */
export function PlateIcon({ plate, size = 40 }) {
  const c = size / 2;
  const ring = size * 0.075;
  const r = c - ring / 2;
  const round = 2 * Math.PI * r;
  const { got, want } = plate.protein;
  const laid = layPlate(plate.meals, plate.goal);
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} stroke={MACRO.p} strokeOpacity={0.2} strokeWidth={ring} fill="none" />
      {want && got > 0 ? (
        <Circle cx={c} cy={c} r={r} stroke={MACRO.p} strokeWidth={ring} strokeLinecap="round" fill="none" strokeDasharray={`${round * Math.min(1, got / want)} ${round}`} transform={`rotate(-90 ${c} ${c})`} />
      ) : null}
      <Circle cx={c} cy={c} r={r - ring * 1.3} fill="#1B1B2B" stroke={colors.borderHi} strokeWidth={1} />
      {laid.map((m) => (
        <Path key={m.key} d={wedgePath(c, size * 0.12, r - ring * 2.2, m.from + 0.04, laid.length === 1 && m.to > 6.28 ? m.to + 0.04 : m.to - 0.04, 1.5)} fill={MEAL_COLOR[m.key]} fillRule="evenodd" />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: { width: PLATE, height: PLATE, alignItems: 'center', justifyContent: 'center' },
  middle: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center' },
  big: { width: '100%', color: colors.text, fontSize: 25, lineHeight: 30, textAlign: 'center', ...numBold },
  // A thousand and its comma don't fit in the big size, and the iPhone cut them ("2,…") instead of making them smaller.
  long: { fontSize: 20 },
  small: { color: colors.muted, fontSize: 11, lineHeight: 13, fontWeight: '600', textAlign: 'center' },
  done: { color: colors.text, fontSize: 13, lineHeight: 14, marginTop: 5, textAlign: 'center', ...pixelBold },
});
