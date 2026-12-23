import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { eur } from './money';
import { dayName } from './moneyUi';
import { colors } from './theme';
import { worthSeries } from './wallet';

const H = 110;
const PAD = 8;

/** Your total over the last 3 months. Tap it to see a day. It starts with the second day it knows. */
export default function WorthChart({ money, today }) {
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState(null); // the tapped day
  const days = worthSeries(money, today);
  if (days.length < 2) return <Text style={styles.text}>The chart starts tomorrow.</Text>;

  const totals = days.map((d) => d.total);
  const lo = Math.min(...totals);
  const hi = Math.max(...totals);
  const x = (i) => PAD + (i / (days.length - 1)) * (width - PAD * 2);
  // A wallet that never moved is a line in the middle.
  const y = (v) => (hi === lo ? H / 2 : PAD + (1 - (v - lo) / (hi - lo)) * (H - PAD * 2));
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.total).toFixed(1)}`).join('');
  const at = Math.max(0, sel ? days.findIndex((d) => d.day === sel) : days.length - 1);
  const picked = days[at];

  const pick = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const px = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    if (!(width > PAD * 2) || !Number.isFinite(px)) return;
    const i = Math.round(((px - PAD) / (width - PAD * 2)) * (days.length - 1));
    setSel(days[Math.max(0, Math.min(days.length - 1, i))].day);
  };

  return (
    <View style={{ marginTop: 8 }}>
      <Pressable
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={pick}
        accessibilityLabel={`Your total since ${dayName(days[0].day, today)}: from ${eur(totals[0])} to ${eur(totals[totals.length - 1])}`}
        style={{ height: H }}
      >
        {width > 0 ? (
          <Svg width={width} height={H} pointerEvents="none">
            <Path d={`${line}L${x(days.length - 1)},${H}L${x(0)},${H}Z`} fill={colors.accentText} opacity={0.1} />
            <Path d={line} stroke={colors.accentText} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            {sel ? <Line x1={x(at)} x2={x(at)} y1={0} y2={H} stroke={colors.muted} strokeWidth={1} strokeDasharray="3,3" /> : null}
            <Circle cx={x(at)} cy={y(picked.total)} r={5} fill={colors.accentText} stroke={colors.card} strokeWidth={2} />
          </Svg>
        ) : null}
      </Pressable>
      <View style={styles.row}>
        <Text style={styles.text}>{dayName(days[0].day, today)}</Text>
        <Text style={[styles.text, sel && { color: colors.text, fontWeight: '700' }]}>
          {dayName(picked.day, today)}
          {sel ? ` · ${eur(picked.total)}` : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  text: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
