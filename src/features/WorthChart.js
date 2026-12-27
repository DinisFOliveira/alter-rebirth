import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { eur } from './money';
import { useNow } from './now';
import Scrub from './Scrub';
import { shortDate } from './plan';
import { useStore } from './store';
import { colors, MIN_TAP, num, numBold } from './theme';
import { amountIn, pastOf, RANGES, walletTotal, worthRange } from './wallet';

const H = 176;
const TOP = 30; // room for the day over the line
const END = 9; // and for the dot at its end
const TAG = 116;
const EDGE = 18; // the card's own padding: the line goes from one side of it to the other
const DAYS = RANGES.filter((r) => r.days > 1); // an account doesn't write down its hours

const two = (n) => String(n).padStart(2, '0');
const whenOf = (p, key) => {
  const d = new Date(p.at);
  if (key === '1D') return `${two(d.getHours())}:${two(d.getMinutes())}`;
  return key === '1Y' || key === '5Y' ? `${shortDate(p.day)} ${d.getFullYear()}` : `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${shortDate(p.day)}`;
};
/** Of money that nearly wasn't there every percentage is silly, so past ten times there is none. */
export const percent = (part) => {
  const n = Math.abs(part);
  return n && n < 10 ? ` (${(n * 100).toFixed(n < 0.1 ? 2 : n < 1 ? 1 : 0)}%)` : '';
};

/**
 * Your total and how it got there, like a broker's: slide a finger along the line and the number is the one of that day.
 * Let go and it is today again. The dashed line is where the range began. `now`: what there is now, `say` how an amount is
 * written, and `edge` the room on each side of it.
 */
export default function WorthChart({ money, today, now: has = walletTotal(money), say = eur, ranges = RANGES, edge = EDGE }) {
  const { state, setPref } = useStore();
  const now = useNow();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(null); // the point under the finger
  const felt = useRef(0);
  const key = ranges.some((r) => r.key === state.prefs?.worthRange) ? state.prefs.worthRange : '30D';
  const range = worthRange(money, today, key, now.getTime());
  const points = range?.points ?? [];
  const last = points.length - 1;
  const i = at == null ? last : Math.min(at, last);
  const p = points[i];
  const total = at == null || !p ? has : p.total;
  const up = (points[last]?.by ?? 0) >= 0;
  const color = up ? colors.accent2 : colors.danger;

  const from = points[0]?.at ?? 0;
  const span = (points[last]?.at ?? 1) - from || 1;
  const totals = points.map((q) => q.total);
  const lo = Math.min(...totals);
  const hi = Math.max(...totals);
  const x = (q) => ((q.at - from) / span) * (width - END);
  // A wallet that never moved is a line in the middle.
  const y = (v) => (hi === lo ? (H + TOP) / 2 : TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - 12));
  const line = width ? points.map((q, n) => `${n ? 'L' : 'M'}${x(q).toFixed(1)},${y(q.total).toFixed(1)}`).join('') : '';

  const pick = (part) => {
    const t = from + Math.min(1, (part * width) / (width - END)) * span;
    let near = 0;
    for (let n = 1; n <= last; n += 1) if (Math.abs(points[n].at - t) < Math.abs(points[near].at - t)) near = n;
    if (near === at) return;
    setAt(near);
    // A tick for each new point, but not a buzz when many go by.
    const ms = Date.now();
    if (ms - felt.current < 45) return;
    felt.current = ms;
    Haptics.selectionAsync().catch(() => {});
  };
  const choose = (k) => {
    Haptics.selectionAsync().catch(() => {});
    setAt(null);
    setPref('worthRange', k);
  };

  const drawing = (strength) => (
    <Svg width={width} height={H}>
      <Defs>
        <LinearGradient id={`worth${strength}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor={color} stopOpacity={0.32 * strength} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`${line}L${x(points[last]).toFixed(1)},${H}L0,${H}Z`} fill={`url(#worth${strength})`} />
      <Path d={line} stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" opacity={strength} />
    </Svg>
  );
  const change = p ? `${p.by >= 0 ? '↑' : '↓'} ${say(Math.abs(p.by))}${percent(p.part)}` : '';
  const first = points[0]?.day ?? today;
  const reach = range?.whole ? range.name : `since ${shortDate(first)}${first.slice(0, 4) === today.slice(0, 4) ? '' : ` ${first.slice(0, 4)}`}`;

  return (
    <View>
      <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} accessibilityLabel={`${say(total)} in total`}>
        {say(total)}
      </Text>
      {p ? (
        <Text style={styles.change} numberOfLines={1}>
          <Text style={{ color: p.by === 0 ? colors.muted : p.by > 0 ? colors.accent2 : colors.danger, fontWeight: '700' }}>{change}</Text>
          {at == null ? `  ${reach}` : ''}
        </Text>
      ) : (
        <Text style={styles.change}>The chart starts tomorrow.</Text>
      )}
      {p ? (
        <Scrub
          onAt={pick}
          onEnd={() => setAt(null)}
          style={[styles.chart, { marginHorizontal: -edge }]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Your total, ${reach}: from ${say(points[0].total)} to ${say(points[last].total)}`}
        >
          <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {width ? (
              <>
                <Svg width={width} height={H} style={StyleSheet.absoluteFill}>
                  <Line x1={0} x2={width} y1={y(points[0].total)} y2={y(points[0].total)} stroke={colors.muted} strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2,5" />
                </Svg>
                {/* What comes after the finger fades: the bright line is a window over a faint one. */}
                <View style={StyleSheet.absoluteFill}>{drawing(at == null ? 1 : 0.3)}</View>
                {at == null ? null : <View style={[styles.lit, { width: x(p) }]}>{drawing(1)}</View>}
                {at == null ? null : (
                  <>
                    <View style={[styles.hair, { left: x(p) - 0.5 }]} />
                    <Text style={[styles.tag, { left: Math.max(edge, Math.min(width - TAG - edge, x(p) - TAG / 2)) }]} maxFontSizeMultiplier={1.2}>
                      {whenOf(p, key)}
                    </Text>
                  </>
                )}
                <View style={[styles.halo, { left: x(p) - 9, top: y(p.total) - 9, backgroundColor: color }]} />
                <View style={[styles.dot, { left: x(p) - 5, top: y(p.total) - 5, backgroundColor: color }]} />
              </>
            ) : null}
          </View>
        </Scrub>
      ) : null}
      <View style={styles.ranges} accessibilityRole="radiogroup" accessibilityLabel="How far back">
        {ranges.map((r) => {
          const on = r.key === key;
          return (
            <Pressable key={r.key} onPress={() => choose(r.key)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={r.name} style={styles.range}>
              <View style={[styles.pill, on && styles.pillOn]}>
                <Text style={[styles.rangeText, on && { color: colors.text }]} maxFontSizeMultiplier={1.2}>
                  {r.key}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** One account: what it has, and how it got there once it has changed on another day. */
export function AccountChart({ account: a, today, edge }) {
  const money = pastOf(a);
  const say = (n) => amountIn(a, n);
  if (Object.keys(money.worth).some((d) => d < today)) return <WorthChart money={money} today={today} now={a.value} say={say} ranges={DAYS} edge={edge} />;
  return (
    <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
      {say(a.value)}
    </Text>
  );
}

const styles = StyleSheet.create({
  total: { color: colors.text, fontSize: 44, marginTop: 2, ...numBold },
  change: { color: colors.muted, fontSize: 15, marginTop: 2, ...num },
  chart: { height: H, marginTop: 8 },
  lit: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  hair: { position: 'absolute', top: TOP - 6, bottom: 0, width: 1, backgroundColor: colors.text, opacity: 0.35 },
  tag: { position: 'absolute', top: 0, width: TAG, textAlign: 'center', color: colors.text, fontSize: 13, fontWeight: '600', ...num },
  halo: { position: 'absolute', width: 18, height: 18, borderRadius: 9, opacity: 0.25 },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
  ranges: { flexDirection: 'row', marginHorizontal: -6, marginTop: 4 },
  range: { flex: 1, minHeight: MIN_TAP, justifyContent: 'center' },
  pill: { alignItems: 'center', paddingVertical: 7, borderRadius: 10 },
  pillOn: { backgroundColor: colors.cardAlt },
  rangeText: { color: colors.muted, fontSize: 13, fontWeight: '700', ...num },
});
