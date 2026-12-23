import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { Card } from './components';
import { dayKey, parseDay } from './dates';
import { MIN_MOODS, MOOD_DAYS, moodLink, moodLook } from './moodStats';
import { useNow } from './now';
import { ENERGY, ENERGY_LABELS, MOOD_COLORS, MOOD_LABELS, MOODS } from './review';
import { useStore } from './store';
import { colors, num, numBold } from './theme';

const ROW = 27; // from one face to the next
const TOP = 14;
const H = TOP * 2 + ROW * 4;
const LEFT = 30;
const RIGHT = 8;
// The lowest ones are hard to see on a dark card as they are in the year's squares.
const DOTS = ['#C24A66', '#D97B4F', ...MOOD_COLORS.slice(2)];

const yOf = (mood) => TOP + (5 - mood) * ROW;
const dayText = (day, today) => (day === today ? 'Today' : parseDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''));

/** A curve through the points, level at each one so it never swings past them. */
function curve(points) {
  return points
    .map(([x, y], i) => {
      if (!i) return `M${x.toFixed(1)},${y.toFixed(1)}`;
      const [px, py] = points[i - 1];
      const mid = ((px + x) / 2).toFixed(1);
      return `C${mid},${py.toFixed(1)} ${mid},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join('');
}

/** How the last month felt, from your reviews, and the one thing your good days have in common. */
export default function MoodChart() {
  const { state } = useStore();
  const today = dayKey(useNow());
  const [width, setWidth] = useState(0);
  const [sel, setSel] = useState(null); // the tapped day
  const look = moodLook(state, today);

  if (look.count < MIN_MOODS) {
    return (
      <Card>
        <Text style={styles.title}>Mood</Text>
        <Text style={styles.empty}>Each review adds a dot here. {look.count ? `${MIN_MOODS - look.count} more to start.` : 'It takes three to start.'}</Text>
      </Card>
    );
  }

  const link = moodLink(state, today);
  const { days, avg, up } = look;
  const step = Math.max(0, width - LEFT - RIGHT) / (MOOD_DAYS - 1);
  const x = (i) => LEFT + i * step;
  const picked = days.find((d) => d.day === sel && d.mood);
  // The line starts and ends with the first and the last review.
  const first = days.findIndex((d) => d.mood);
  const last = days.findLastIndex((d) => d.mood);
  const pieces = [];
  days.forEach((d, i) => {
    if (i < first || i > last || d.line == null) return;
    // A week with no reviews is a gap, not a guess.
    if (i === first || days[i - 1].line == null) pieces.push([]);
    pieces[pieces.length - 1].push([x(i), yOf(d.line)]);
  });

  const pick = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const px = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    if (!(step > 0) || !Number.isFinite(px)) return;
    const at = (px - LEFT) / step;
    const near = days.map((d, i) => ({ d, far: Math.abs(i - at) })).filter((n) => n.d.mood).sort((a, b) => a.far - b.far)[0];
    setSel(near.d.day === sel ? null : near.d.day);
  };

  return (
    <Card>
      <Text style={styles.title}>Mood</Text>
      <View style={styles.head}>
        <View>
          <View style={styles.now}>
            <Text style={styles.big}>{avg.toFixed(1)}</Text>
            <Text style={styles.face}>{MOODS[Math.round(avg) - 1]}</Text>
          </View>
          <Text style={styles.muted}>out of 5, {look.count} reviews in a month</Text>
        </View>
        {/* Only good news: a worse month doesn't need an arrow. */}
        {up >= 0.2 ? <Text style={styles.up}>↑ {up.toFixed(1)} on last month</Text> : null}
      </View>
      <Text style={[styles.picked, !picked && styles.hint]} accessibilityLiveRegion="polite">
        {picked ? `${dayText(picked.day, today)}  ${MOODS[picked.mood - 1]} ${MOOD_LABELS[picked.mood - 1]}${picked.energy ? `  ${ENERGY[picked.energy - 1]} ${ENERGY_LABELS[picked.energy - 1]}` : ''}` : 'Tap a day to see it'}
      </Text>
      <Pressable
        style={{ height: H }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={pick}
        accessibilityRole="image"
        accessibilityLabel={`Your mood in the last ${MOOD_DAYS} days: ${avg.toFixed(1)} out of 5 on average, from ${look.count} reviews`}
      >
        <View pointerEvents="none">
          {width > 0 ? (
            <Svg width={width} height={H}>
              <Defs>
                {/* The colour of the line is how high it is. */}
                <LinearGradient id="moodLine" gradientUnits="userSpaceOnUse" x1="0" y1={yOf(5)} x2="0" y2={yOf(1)}>
                  {[...DOTS].reverse().map((c, i) => (
                    <Stop key={c} offset={i / 4} stopColor={c} />
                  ))}
                </LinearGradient>
              </Defs>
              {[1, 2, 3, 4, 5].map((m) => (
                <Line key={m} x1={LEFT} x2={width - RIGHT} y1={yOf(m)} y2={yOf(m)} stroke={colors.border} strokeWidth={1} />
              ))}
              {pieces.map((p) => (
                <Path key={p[0][0]} d={curve(p)} stroke="url(#moodLine)" strokeWidth={4} strokeOpacity={picked ? 0.25 : 0.5} strokeLinecap="round" fill="none" />
              ))}
              {picked ? <Line x1={x(days.indexOf(picked))} x2={x(days.indexOf(picked))} y1={4} y2={H - 4} stroke={colors.muted} strokeWidth={1} strokeDasharray="3,3" /> : null}
              {days.map((d, i) =>
                d.mood ? <Circle key={d.day} cx={x(i)} cy={yOf(d.mood)} r={d === picked ? 6.5 : 4} fill={DOTS[d.mood - 1]} stroke={d === picked ? '#FFFFFF' : colors.card} strokeWidth={d === picked ? 2 : 1.5} /> : null
              )}
            </Svg>
          ) : null}
          {MOODS.map((m, i) => (
            <Text key={m} style={[styles.axis, { top: yOf(i + 1) - 10 }]} maxFontSizeMultiplier={1}>
              {m}
            </Text>
          ))}
        </View>
      </Pressable>
      <View style={styles.dates}>
        <Text style={styles.muted}>{dayText(days[0].day, today).split(' ').slice(1).join(' ')}</Text>
        <Text style={styles.muted}>Today</Text>
      </View>
      {link ? <Together link={link} /> : null}
    </Card>
  );
}

/** One sentence and two bars. */
function Together({ link }) {
  return (
    <View style={styles.link} accessible accessibilityLabel={`${link.text} They go together. It doesn't say which comes first.`}>
      <Text style={styles.linkText}>{link.text}</Text>
      {link.rows.map((r) => (
        <View key={r.label} style={styles.row}>
          <Text style={styles.rowLabel} numberOfLines={1}>
            {r.label}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(r.mood / 5) * 100}%`, backgroundColor: DOTS[Math.round(r.mood) - 1] }]} />
          </View>
          <Text style={styles.value}>{r.mood.toFixed(1)}</Text>
        </View>
      ))}
      <Text style={styles.muted}>They go together. It doesn&apos;t say which comes first.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginTop: 10 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { color: colors.text, fontSize: 30, ...numBold },
  face: { fontSize: 24 },
  up: { color: colors.accent2, fontSize: 13, lineHeight: 17, fontWeight: '700', textAlign: 'right', flexShrink: 1, ...num },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 2, ...num },
  picked: { color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  hint: { color: colors.muted, fontWeight: '400' },
  axis: { position: 'absolute', left: 0, width: 20, height: 20, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: LEFT - 8 },
  link: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  linkText: { color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 8, ...num },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 26 },
  rowLabel: { color: colors.muted, fontSize: 13, width: 88 },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  value: { color: colors.text, fontSize: 15, minWidth: 28, textAlign: 'right', ...numBold },
});
