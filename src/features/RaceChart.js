import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { layRace } from './race';
import { useStill } from './slowClock';
import { colors, num, numBold, textOn } from './theme';

const BOX = { height: 236, top: 34, bottom: 16, side: 48, gap: 31 };
const BADGE = 28;
const RUN_MS = 1500;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const native = Platform.OS !== 'web';

/** Someone's colour with their initials. */
export function Badge({ look, size = BADGE, ring = colors.card }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: look.color, borderColor: ring }]}>
      <Text style={{ color: textOn(look.color), fontSize: size * (look.short.length > 1 ? 0.36 : 0.45), ...numBold }} allowFontScaling={false}>
        {look.short}
      </Text>
    </View>
  );
}

/** Runs along its line while `clock` goes from 0 to 1, and stops beside the end of it. */
function Runner({ run, look, clock, faded }) {
  const at = run.xs.map((_, i) => i / (run.xs.length - 1));
  const go = (list) => clock.interpolate({ inputRange: at, outputRange: list.map((v) => v - BADGE / 2) });
  return (
    <Animated.View style={[styles.runner, { opacity: faded ? 0.3 : 1, transform: [{ translateX: go(run.xs) }, { translateY: go(run.ys) }] }]}>
      {run.lead ? (
        <Text style={styles.crown} allowFontScaling={false}>
          👑
        </Text>
      ) : null}
      <Badge look={look} />
    </Animated.View>
  );
}

/**
 * Everyone on one chart, racing to where they are now when it opens. The first is on top. `about`: what it is
 * of; when that changes they run again. `unit` goes after the numbers of the scale; `ends`: what is
 * under the left and the right end, or nothing for the days of the week; `picked`: the only one to stand out.
 */
export default function RaceChart({ lines, look, about, unit = '', ends, picked, label }) {
  const [width, setWidth] = useState(0);
  const [clock] = useState(() => new Animated.Value(0));
  const still = useStill();
  useEffect(() => {
    if (still == null || !width) return undefined;
    clock.setValue(still ? 1 : 0);
    if (still) return undefined;
    const run = Animated.timing(clock, { toValue: 1, duration: RUN_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [clock, still, about, width]);

  const race = width ? layRace(lines, { width, ...BOX }) : null;
  // Yours over the others, and the one you picked over all.
  const order = race ? [...race.runs].sort((a, b) => (a.id === picked) - (b.id === picked) || a.me - b.me) : [];
  const mine = race?.runs.find((r) => r.me);
  const day = Math.round(Math.max(...lines.map((l) => l.points[l.points.length - 1][0])) * 7) - 1; // today, in the week
  const faded = (id) => picked != null && picked !== id;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={{ height: BOX.height, overflow: 'hidden' }}>
        {race ? (
          <>
            <Svg width={width} height={BOX.height} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="mine" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.accentText} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={colors.accentText} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {mine ? <Path d={`${mine.path}L${race.now},${race.floor}L${mine.xs[0]},${race.floor}Z`} fill="url(#mine)" opacity={faded(mine.id) ? 0.3 : 1} /> : null}
              {order.map((r) => (
                <React.Fragment key={r.id}>
                  {r.me ? <Path d={r.path} stroke={colors.accentText} strokeWidth={11} strokeOpacity={faded(r.id) ? 0.05 : 0.22} strokeLinejoin="round" strokeLinecap="round" fill="none" /> : null}
                  <Path d={r.thread} stroke={look[r.id].color} strokeWidth={1.5} strokeOpacity={faded(r.id) ? 0.15 : 0.6} />
                  <Path d={r.path} stroke={look[r.id].color} strokeWidth={r.me || r.id === picked ? 3.5 : 2.5} strokeOpacity={faded(r.id) ? 0.2 : 1} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                </React.Fragment>
              ))}
            </Svg>
            {/* What hides the lines until everyone has run past. */}
            <Animated.View style={[styles.curtain, { width, transform: [{ translateX: clock.interpolate({ inputRange: [0, 1], outputRange: [race.from, race.to] }) }] }]} />
            <Svg width={width} height={BOX.height} style={StyleSheet.absoluteFill}>
              {race.ticks.map((t) => (
                <Line key={t.v} x1={0} x2={width} y1={t.y} y2={t.y} stroke={colors.muted} strokeOpacity={0.16} strokeWidth={1} />
              ))}
            </Svg>
            {race.ticks.filter((t) => t.v).map((t) => (
              <Text key={t.v} style={[styles.tick, { top: t.y - 16 }]} allowFontScaling={false}>
                {t.v}
                {unit}
              </Text>
            ))}
            {[...order].reverse().map((r) => (
              <Runner key={r.id} run={r} look={look[r.id]} clock={clock} faded={faded(r.id)} />
            ))}
          </>
        ) : null}
      </View>
      {!ends ? (
        <View style={[styles.axis, { paddingLeft: 8, paddingRight: BOX.side }]}>
          {DAYS.map((d, i) => (
            <Text key={i} style={[styles.when, { flex: 1, textAlign: 'center' }, i === day && { color: colors.text, fontWeight: '700' }]}>
              {d}
            </Text>
          ))}
        </View>
      ) : (
        <View style={[styles.axis, { justifyContent: 'space-between', paddingLeft: 8, paddingRight: BOX.side - 16 }]}>
          <Text style={styles.when}>{ends[0]}</Text>
          <Text style={styles.when}>{ends[1]}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  runner: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  crown: { position: 'absolute', top: -17, width: 30, fontSize: 15, textAlign: 'center' },
  curtain: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.card },
  tick: { position: 'absolute', left: 0, color: colors.muted, fontSize: 11, ...num },
  axis: { flexDirection: 'row', marginTop: 4 },
  when: { color: colors.muted, fontSize: 12 },
});
