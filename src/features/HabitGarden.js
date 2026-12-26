import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { STEPS, Scene } from './GardenScene';
import GardenYear from './GardenYear';
import HabitIcon from './HabitIcon';
import { randomOf } from './gardenArt';
import { guestsOn } from './gardenGuests';
import { NAMES, kindIn, plantHeight } from './gardenPlants';
import { skyAt } from './gardenSky';
import { STAGES, habitStats, nextBloom } from './habitStats';
import { useNow } from './now';
import { useSlowClock } from './slowClock';
import { useStore } from './store';
import { colors, MIN_TAP, num } from './theme';
import { timeOffNow } from './wellbeing';

const GLOW = '#FFE9A0';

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

/** A robin, for the days with snow: no butterfly flies in those. */
function Robin({ style, turn }) {
  return (
    <View style={[styles.wings, style]}>
      <Svg width={17} height={14.6} viewBox="-7 -6 14 12">
        <G transform={`scale(${turn > 0 ? 1 : -1} 1)`}>
          <Path d="M-3.4 0.2L-7 -0.9L-6.4 1.7L-3 1.9Z" fill="#5E4638" />
          <Path d="M-4 0.6C-3 -2 1 -3.2 3.2 -2C4.9 -1 4.6 1 3 2.2C0.6 4 -2.6 3 -4 0.6Z" fill="#8A6B55" />
          <Path d="M4.3 -0.8C4.7 1 3.5 2.5 1.6 3C0.4 1.5 1.2 -0.9 3.2 -1.7Z" fill="#F26B3A" />
          <Path d="M-1.9 0.6C-3.8 -2 -3.4 -4.8 -2 -5.8C0.5 -4.6 1.4 -2 0.8 0.4C0 1.3 -1.1 1.3 -1.9 0.6Z" fill="#5E4638" />
          <Path d="M4.4 -1L6.3 -0.3L4.4 0.2Z" fill="#F2C14E" />
          <Path d="M3 -1.1h0.01" stroke="#1B1420" strokeWidth={1.1} strokeLinecap="round" />
        </G>
      </Svg>
    </View>
  );
}

/**
 * Over a habit done today: fireflies at night, butterflies by day and robins when there is snow. One, or two for the big plants. They all drift on
 * one clock, each at its own moment.
 */
function Fliers({ clock, phase, x, y, tall, day, snow }) {
  const wave = (turns, size, middle = 0) =>
    clock.interpolate({ inputRange: STEPS.map((s) => s / 8), outputRange: STEPS.map((s) => middle + size * Math.sin(Math.PI * 2 * ((s / 8) * turns + phase))) });
  const One = !day ? Firefly : snow ? Robin : Butterfly;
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

/**
 * Every habit is a plant of its own that grows with its strength, under the sky of this hour and this season. The ones
 * done today have fireflies, butterflies or robins. Tap a plant to open its habit: onOpen(habit). The clock on top goes back
 * through every day of it (GardenYear.js).
 */
export default function HabitGarden({ today, onOpen }) {
  const { state } = useStore();
  const now = useNow();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(200, Math.min(screen, 640) - 42));
  const [year, setYear] = useState(false);
  const list = state.habits.map((habit) => ({ habit, stats: habitStats(state, habit, today), kind: kindIn(state.habits, habit) }));
  const lit = list.filter((p) => p.stats.doneToday).length;
  const clock = useSlowClock(9000, lit > 0);
  if (!list.length) return null;
  // On a rough day, or ill, nothing is lost: the rain takes care of the garden.
  const away = timeOffNow(state, today);
  const rain = !!state.badDays?.[today] || (away?.why === 'ill' && away.from <= today);
  const sky = skyAt(now, rain);
  const { here, came } = guestsOn(state, today);
  const next = nextBloom(list);
  const words = came ? came.text : rain && !lit ? 'The rain waters it today' : `${lit} done today`;
  const grown = list.some((p) => p.stats.age > 7);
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
          {grown ? (
            <Pressable onPress={() => setYear(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Watch your garden grow, day by day" style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <Ionicons name="play-circle" size={26} color={colors.accentText} />
            </Pressable>
          ) : null}
        </View>
        {next ? <Text style={styles.next}>{next}</Text> : null}
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
        <Scene list={list} sizes={list.map((p) => plantHeight(p.stats.stage, p.kind))} width={width} sky={sky} here={here} rain={rain}>
          {({ habit, stats, kind, x, y, scale, pitch }) => {
            const tall = plantHeight(stats.stage, kind) * scale;
            const reach = Math.max(MIN_TAP, tall);
            const wide = Math.max(MIN_TAP, Math.min(pitch, 96));
            return (
              <React.Fragment key={habit.id}>
                {stats.doneToday ? <Fliers clock={clock} phase={randomOf(`fly${habit.id}`)()} x={x} y={y - 4} tall={Math.max(24, tall)} day={sky.day > 0.3 && !rain} snow={!!sky.snow} /> : null}
                <Pressable
                  onPress={() => onOpen(habit)}
                  accessibilityRole="button"
                  accessibilityLabel={`${habit.name}, ${NAMES[kind].toLowerCase()}, ${STAGES[stats.stage].name.toLowerCase()}, strength ${stats.strength}${stats.doneToday ? ', done today' : ''}`}
                  style={({ pressed }) => [styles.spot, { left: x - wide / 2, width: wide, top: y - reach, height: reach + 26 }, pressed && { opacity: 0.6 }]}
                >
                  <HabitIcon habit={habit} size={20} style={[styles.sign, stats.lean > 0.3 && { opacity: 0.65 }]} />
                </Pressable>
              </React.Fragment>
            );
          }}
        </Scene>
      </View>
      <GardenYear visible={year} onClose={() => setYear(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card, overflow: 'hidden', marginBottom: 14 },
  head: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  next: { color: colors.muted, fontSize: 14, marginTop: 3, ...num },
  count: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, marginLeft: 'auto' },
  countText: { color: colors.muted, fontSize: 14, flexShrink: 1, ...num },
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  // The same dark tile at any hour, so the icon reads over a green hill too.
  sign: { marginBottom: 2, backgroundColor: 'rgba(12, 15, 42, 0.5)' },
  flies: { position: 'absolute', width: 52, pointerEvents: 'none' },
  fly: { position: 'absolute', width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}1C` },
  flyGlow: { width: 11, height: 11, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GLOW}40` },
  flyCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: GLOW },
  wings: { position: 'absolute' },
});
