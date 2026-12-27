import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import AlterAvatar from './AlterAvatar';
import AlterFire from './AlterFire';
import { alterStyle, isPictured } from './alterStyle';
import { ProgressBar } from './components';
import { accentStyles, colors, num, pixelBold } from './theme';

// On the web, Animated adds a prop the browser doesn't know.
const WebCircle = ({ collapsable, ...props }) => <Circle {...props} />;
const AnimatedCircle = Animated.createAnimatedComponent(Platform.OS === 'web' ? WebCircle : Circle);
const SIZE = 216;
const WIDTH = 13;
const R = (SIZE - WIDTH) / 2;
const ROUND = 2 * Math.PI * R;
const FIRE = 184;

/**
 * The top of Today: your alter inside a ring with one piece per core habit, which closes as you do them.
 * `line` is the big text under it, `note` the small one. Under them, how far the level is. `fire`: what burns around the
 * alter (see fire.js), from behind the ring to over it once most of the day is done.
 */
export default function DayRing({ done, total, line, note, level, stage, stageColors, mood, fire, onPress }) {
  const part = total ? Math.min(1, done / total) : 0;
  const closed = total > 0 && done >= total;
  const [fill] = useState(() => new Animated.Value(part));
  useEffect(() => {
    // SVG props can't be animated by the native driver.
    Animated.timing(fill, { toValue: part, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [fill, part]);
  const offset = fill.interpolate({ inputRange: [0, 1], outputRange: [ROUND, 0] });
  const xp = level.max ? 'Max level' : `${level.into} / ${level.need} XP`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${total ? `${done} of ${total} core habits done. ` : ''}${line}. ${note}. Level ${level.level}, ${level.rank}, ${xp}`}
      accessibilityHint="Opens your alter"
      style={({ pressed }) => [styles.box, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.ring}>
        <View style={styles.fire}>
          <AlterFire size={FIRE} {...fire} colors={stageColors} {...(isPictured(alterStyle()) ? { round: SIZE - WIDTH, long: 0.28 } : { long: 0.66 })} tag="ring" />
        </View>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.cardAlt} strokeWidth={WIDTH} fill="none" />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={closed ? colors.accent2 : colors.accentText}
            strokeWidth={WIDTH}
            fill="none"
            strokeDasharray={`${ROUND} ${ROUND}`}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
          {/* Cuts between the pieces: one per core habit. A closed ring is whole. */}
          {total > 1 && !closed
            ? Array.from({ length: total }, (_, i) => {
                const a = (i / total) * 2 * Math.PI - Math.PI / 2;
                const at = (r) => ({ x: SIZE / 2 + Math.cos(a) * r, y: SIZE / 2 + Math.sin(a) * r });
                const from = at(R - WIDTH / 2 - 1);
                const to = at(R + WIDTH / 2 + 1);
                return <Line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={colors.bg} strokeWidth={total > 12 ? 3 : 5} />;
              })
            : null}
        </Svg>
        <AlterAvatar stage={stage} size={164} round={SIZE - WIDTH * 2 - 6} mood={mood} star={part} tag="ring" />
      </View>
      <Text style={styles.line} numberOfLines={1} adjustsFontSizeToFit>
        {line}
      </Text>
      <Text style={styles.note}>{note}</Text>
      <View style={styles.level}>
        <View style={styles.levelText}>
          <Text style={[styles.rank, { color: stageColors.color }]} numberOfLines={1}>
            LEVEL {level.level} · {level.rank.toUpperCase()}
          </Text>
          <Text style={styles.xp}>{xp}</Text>
        </View>
        <ProgressBar value={level.max ? 1 : level.into / level.need} color={colors.accentText} segments={10} height={8} />
      </View>
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  // The flames end below the lines over the ring.
  box: { alignItems: 'center', marginTop: 18, marginBottom: 20 },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  fire: { position: 'absolute', left: (SIZE - FIRE) / 2, top: (SIZE - FIRE) / 2 + 4, width: FIRE, height: FIRE },
  line: { color: colors.text, fontSize: 24, marginTop: 12, ...pixelBold },
  note: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4, textAlign: 'center' },
  level: { alignSelf: 'stretch', marginTop: 14 },
  levelText: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 7 },
  rank: { fontSize: 13, letterSpacing: 1, flexShrink: 1, ...pixelBold },
  xp: { color: colors.muted, fontSize: 13, ...num },
}));
