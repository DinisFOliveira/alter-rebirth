import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Card, ProgressBar } from './components';
import { daysBetween } from './dates';
import { dayName } from './moneyUi';
import { ladder, mainLifts, totalLifted, weightText } from './strength';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';

const W = 84;
const H = 34;
const PAD = 5;

/** A lift's sessions as a small line, in real time: a month off shows as a long stretch. */
function Line({ points }) {
  const lo = Math.min(...points.map((p) => p.v));
  const hi = Math.max(...points.map((p) => p.v));
  const from = points[0].day;
  const span = daysBetween(from, points[points.length - 1].day);
  const x = (p) => (span ? PAD + (daysBetween(from, p.day) / span) * (W - PAD * 2) : W - PAD);
  const y = (p) => (hi === lo ? H / 2 : PAD + (1 - (p.v - lo) / (hi - lo)) * (H - PAD * 2));
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p).toFixed(1)}`).join('');
  const end = points[points.length - 1];
  return (
    <Svg width={W} height={H}>
      {points.length > 1 ? (
        <>
          <Path d={`${line}L${x(end)},${H}L${PAD},${H}Z`} fill={colors.accentText} opacity={0.1} />
          <Path d={line} stroke={colors.accentText} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        </>
      ) : null}
      <Circle cx={x(end)} cy={y(end)} r={3.5} fill={colors.accentText} stroke={colors.card} strokeWidth={1.5} />
    </Svg>
  );
}

// Rounded down: 79.6 isn't 80 yet.
const whole = (v) => Math.floor(v + 1e-6);

function Lift({ lift, today, onPress }) {
  const { name, unit, points, best, change, since, next } = lift;
  const up = Math.round(change);
  const start = dayName(since, today).replace(/^[TY]/, (c) => c.toLowerCase());
  const goal = `${next.value} ${unit}`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${whole(best)} ${unit}${up > 0 ? `, up ${up} since ${start}` : ''}. Next, ${next.times ? `${next.times === 1 ? '' : `${next.times} times `}your own weight, ${goal}` : goal}`}
      accessibilityHint="Shows its history and records"
      style={({ pressed }) => [styles.lift, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          {name}
        </Text>
        <Text style={[styles.small, up > 0 && { color: colors.accent2 }]} numberOfLines={1}>
          {up > 0 ? `+${up} ${unit} since ${start}` : `Since ${start}`}
        </Text>
      </View>
      <Line points={points} />
      <View style={styles.numbers}>
        <Text style={styles.best}>
          {whole(best)}
          <Text style={styles.unit}> {unit}</Text>
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          → {next.value}
          {next.times ? ` (${next.times === 1 ? 'you' : `${next.times}×`})` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

/** Train › Workout: your main lifts with their next round number, and everything you ever lifted. */
export default function StrengthCard({ training, weights, today, onOpen }) {
  const lifts = mainLifts(training, weights, today);
  const total = totalLifted(training);
  if (!lifts.length && !(total > 0)) return null;
  const { last, next, progress } = ladder(total);
  return (
    <Card>
      <Text style={styles.title}>Strength</Text>
      {lifts.length ? <Text style={styles.small}>{lifts.some((l) => l.unit === 'kg') ? 'The most you could lift once, worked out from your sets' : 'Your best set of each'}</Text> : null}
      <View style={{ marginTop: 6 }}>
        {lifts.map((l) => (
          <Lift key={l.name} lift={l} today={today} onPress={() => onOpen(l.name)} />
        ))}
      </View>
      {total > 0 ? (
        <View style={[styles.total, !lifts.length && { borderTopWidth: 0 }]} accessible>
          <Text style={styles.emoji}>{(last ?? next)?.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              <Text style={numBold}>{weightText(total)}</Text> lifted so far
            </Text>
            <Text style={[styles.small, { marginBottom: 7 }]}>
              {last ? `More than ${last.name}.` : ''}
              {next ? `${last ? ' ' : ''}Next at ${weightText(next.tonnes * 1000).replace(' tonnes', '')}: ${next.name}.` : ''}
            </Text>
            <ProgressBar value={progress} color={colors.gold} height={6} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  lift: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 1, ...num },
  numbers: { width: 74, alignItems: 'flex-end' },
  best: { color: colors.text, fontSize: 19, ...numBold },
  unit: { color: colors.muted, fontSize: 13, ...numBold },
  total: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  emoji: { fontSize: 34 },
}));
