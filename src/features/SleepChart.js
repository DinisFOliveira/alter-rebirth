import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { fmtDuration } from './clock';
import { Card } from './components';
import { dayKey, parseDay } from './dates';
import DayPick from './DayPick';
import { useNow } from './now';
import { MIN_NIGHTS, NIGHTS, sleepLook } from './sleepStats';
import { useStore } from './store';
import { colors, num, numBold } from './theme';

const H = 190;
const PAD = { l: 40, r: 4, t: 6, b: 24 };
const LONG = '#5CA8FF';
const SHORT = '#3B5C97';

const weekday = (day, style) => parseDay(day).toLocaleDateString('en-GB', { weekday: style });

/** The last two weeks of nights, each a bar from bed to waking up. Tap one to see its times. */
export default function SleepChart() {
  const { state } = useStore();
  const today = dayKey(useNow());
  const [sel, setSel] = useState(null); // the tapped day
  const look = sleepLook(state, today);

  if (look.logged < MIN_NIGHTS) {
    const left = MIN_NIGHTS - look.logged;
    return (
      <Card>
        <Text style={styles.title}>Sleep</Text>
        <Text style={styles.empty}>
          {look.logged ? `${left} more ${left === 1 ? 'night' : 'nights'} and your chart starts.` : 'Save your nights in the morning card on Today. After three, they show up here.'}
        </Text>
      </Card>
    );
  }

  const { nights, axis, band } = look;
  const y = (min) => PAD.t + ((min - axis.lo) / (axis.hi - axis.lo)) * (H - PAD.t - PAD.b);
  const picked = nights.find((n) => n.day === sel && n.mins);

  const shown = picked ?? nights.findLast((n) => n.mins);
  const colOf = (width) => Math.max(0, width - PAD.l - PAD.r) / NIGHTS;
  const near = (px, width) => {
    const at = (px - PAD.l) / colOf(width) - 0.5;
    return nights.map((n, i) => ({ n, far: Math.abs(i - at) })).filter((x) => x.n.mins).sort((a, b) => a.far - b.far)[0].n.day;
  };

  return (
    <Card>
      <Text style={styles.title}>Sleep</Text>
      <View style={styles.head}>
        <View>
          <Text style={styles.big}>{fmtDuration(look.avg)}</Text>
          <Text style={styles.muted}>a night, over {look.logged} nights</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.word}>{look.word}</Text>
          <Text style={[styles.muted, { textAlign: 'right' }]}>{look.drift < 10 ? 'the same times every day' : `about ${look.drift} min either way`}</Text>
        </View>
      </View>
      <Text style={[styles.picked, !picked && styles.hint]} accessibilityLiveRegion="polite">
        {`${shown.day === today ? 'Last night' : `${weekday(shown.day, 'short')} ${parseDay(shown.day).getDate()}`}: ${shown.bed} to ${shown.wake}, ${fmtDuration(shown.mins)}`}
      </Text>
      <DayPick height={H} sel={picked?.day ?? null} onSel={setSel} near={near} label={`Your last ${look.logged} nights: ${fmtDuration(look.avg)} on average, usually ${look.usual.bed} to ${look.usual.wake}. ${look.word}`}>
        {(width) => <Nights look={look} width={width} sel={picked?.day} today={today} y={y} col={colOf(width)} bar={Math.min(16, colOf(width) * 0.62)} />}
      </DayPick>
      <View style={styles.legend}>
        <Key color={LONG} label={`${fmtDuration(look.goal)} or more`} />
        {nights.some((n) => n.mins && n.mins < look.goal) ? <Key color={SHORT} label="Shorter" /> : null}
        {band ? <Key color="rgba(255, 255, 255, 0.16)" label="Your schedule" /> : null}
      </View>
    </Card>
  );
}

/** The drawing: hours down the side, from the evening to the morning, and a bar for each night. */
export function Nights({ look: { nights, axis, band, goal }, width, sel, today, y, col, bar }) {
  const x = (i) => PAD.l + (i + 0.5) * col;
  return (
    <Svg width={width} height={H} pointerEvents="none">
      <Defs>
        <LinearGradient id="sleepLong" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7C8CFF" />
          <Stop offset="1" stopColor={LONG} />
        </LinearGradient>
      </Defs>
      {band ? <Rect x={PAD.l} y={y(band.from)} width={width - PAD.l - PAD.r} height={y(band.to) - y(band.from)} rx={8} fill="#FFFFFF" fillOpacity={0.09} /> : null}
      {axis.ticks.map((t) => (
        <React.Fragment key={t.at}>
          <Line x1={PAD.l} x2={width - PAD.r} y1={y(t.at)} y2={y(t.at)} stroke={colors.border} strokeWidth={1} />
          <SvgText x={PAD.l - 8} y={y(t.at) + 4} fontSize={11} fill={colors.muted} textAnchor="end">
            {t.label}
          </SvgText>
        </React.Fragment>
      ))}
      {nights.map((n, i) => {
        const on = n.day === sel;
        const long = n.mins >= goal;
        return (
          <React.Fragment key={n.day}>
            {n.mins ? (
              <Rect
                x={x(i) - bar / 2}
                y={y(n.from)}
                width={bar}
                height={Math.max(bar, y(n.to) - y(n.from))}
                rx={bar / 2}
                fill={long ? 'url(#sleepLong)' : SHORT}
                opacity={sel && !on ? 0.4 : 1}
              />
            ) : null}
            <SvgText x={x(i)} y={H - 6} fontSize={11} fontWeight={on || n.day === today ? '700' : '400'} fill={on || n.day === today ? colors.text : colors.muted} textAnchor="middle">
              {weekday(n.day, 'narrow')}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

function Key({ color, label }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.keyText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 10 },
  right: { flex: 1, alignItems: 'flex-end' },
  big: { color: colors.text, fontSize: 30, ...numBold },
  word: { color: colors.text, fontSize: 15, fontWeight: '700', textAlign: 'right' },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2, ...num },
  picked: { color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 12, marginBottom: 8, ...num },
  hint: { color: colors.muted, fontWeight: '400' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 8 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  keyText: { color: colors.muted, fontSize: 12 },
});
