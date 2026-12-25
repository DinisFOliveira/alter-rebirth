import React, { useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { shiftDay } from './dates';
import { focusMoons, focusText, focusTotal, focusWeek, moonPath } from './focusRules';
import { Stars } from './FocusScene';
import { starsPath } from './gardenArt';
import { shortDate } from './plan';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';
import { weekStart } from './training';

const SKY = 158;
const LAKE = 62;
const BAR = 16;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Where a day's figures go in its column: one big, two or three on top of each other, more in smaller pairs. */
function places(n, col) {
  const across = n > 3 ? 2 : 1;
  const down = Math.ceil(n / across);
  const size = Math.min((col - 6) / across, (SKY - 26) / down - 4);
  const top = Math.max(12, (SKY - 18 - down * (size + 6)) / 2);
  return Array.from({ length: n }, (_, i) => ({ size, x: (col - across * size) / 2 + (i % across) * size, y: top + Math.floor(i / across) * (size + 6) }));
}

/** The week as one drawing: what each day drew in the sky, and its minutes as light on the water. */
function WeekSky({ week, today, width }) {
  const col = width / 7;
  const height = SKY + LAKE;
  const top = Math.max(60, week.usual || 0, ...week.days.map((d) => d.minutes));
  const long = (m) => (m / top) * (LAKE - 8);
  const usual = week.usual ? SKY + long(week.usual) : null;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="weekSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#090C22" />
          <Stop offset="0.6" stopColor="#161D4E" />
          <Stop offset="1" stopColor="#343B85" />
        </LinearGradient>
        <LinearGradient id="weekLake" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1C2358" />
          <Stop offset="1" stopColor="#0D1130" />
        </LinearGradient>
        <LinearGradient id="weekLight" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF3CF" />
          <Stop offset="1" stopColor="#8FA8FF" />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={SKY} fill="url(#weekSky)" />
      <Path d={starsPath(width, SKY * 0.95, 0)} fill="#FFFFFF" fillOpacity={0.3} />
      <Path d={`M0 ${SKY - 12}Q${width * 0.15} ${SKY - 26} ${width * 0.33} ${SKY - 8}T${width * 0.66} ${SKY - 9}T${width} ${SKY - 14}V${SKY}H0Z`} fill="#1B2259" />
      <Rect y={SKY} width={width} height={LAKE} fill="url(#weekLake)" />
      <Path d={`M0 ${SKY}H${width}`} stroke="#7D8BE0" strokeOpacity={0.45} strokeWidth={1} />
      {week.days.map((d, i) => {
        const spots = places(d.sky.length, col);
        return d.sky.map((p, k) => <Stars key={`${d.day}${k}`} figure={p.figure} share={p.share} size={spots[k].size} x={i * col + spots[k].x} y={spots[k].y} bold={spots[k].size > 30 ? 2.2 : 3.4} opacity={p.share < 1 ? 0.45 : 1} />);
      })}
      {week.days.map((d, i) => {
        const x = i * col + col / 2;
        if (!d.minutes) return null;
        const l = Math.max(5, long(d.minutes));
        return (
          <Path
            key={d.day}
            d={`M${x - BAR / 2} ${SKY + 1}h${BAR}v${l - 4}a4 4 0 0 1 -4 4h${8 - BAR}a4 4 0 0 1 -4 -4Z`}
            fill="url(#weekLight)"
            fillOpacity={d.day === today ? 1 : 0.75}
          />
        );
      })}
      {usual ? <Line x1={0} x2={width} y1={usual} y2={usual} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} strokeDasharray="3 5" /> : null}
    </Svg>
  );
}

const dayLabel = (d, i) => {
  if (!d.sky.length) return `${LONG[i]}, no focus`;
  const early = d.sky.filter((p) => p.share < 1).length;
  const names = d.sky.filter((p) => p.share >= 1).map((p) => p.figure.name);
  return `${LONG[i]}, ${d.minutes} minutes${names.length ? `: ${names.join(', ')}` : ''}${early ? `. ${early} left early` : ''}`;
};

/** Your focus so far: the week's sky, and the moons that fill up on the way to round hours. */
export default function FocusWeek({ today }) {
  const { state } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(240, Math.min(screen, 640) - 42));
  const [back, setBack] = useState(0); // weeks ago
  const monday = shiftDay(weekStart(today), -7 * back);
  const week = focusWeek(state, monday, today);
  const total = focusTotal(state);
  const first = Object.keys(state.focus || {}).sort()[0];
  const older = !!first && first < monday;
  const go = (by) => setBack(Math.max(0, back + by));
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Arrow icon="chevron-back" label="The week before" off={!older} onPress={() => go(1)} />
        <View style={styles.middle}>
          <Text style={styles.title} accessibilityRole="header">
            {back === 0 ? 'This week' : back === 1 ? 'Last week' : `Week of ${shortDate(monday)}`}
          </Text>
          <Text style={styles.sub}>
            {week.minutes ? focusText(week.minutes) : back ? 'A quiet week' : 'Each block draws its own stars'}
            {week.usual && week.minutes ? `   ╌╌ usual day ${focusText(week.usual)}` : ''}
          </Text>
        </View>
        <Arrow icon="chevron-forward" label="The week after" off={!back} onPress={() => go(-1)} />
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width || width)}>
        <View pointerEvents="none">
          <WeekSky week={week} today={today} width={width} />
        </View>
        <View style={styles.columns}>
          {week.days.map((d, i) => (
            <View key={d.day} style={styles.column} accessible={!d.future} accessibilityLabel={dayLabel(d, i)} />
          ))}
        </View>
      </View>
      <View style={styles.days} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {week.days.map((d, i) => (
          <View key={d.day} style={styles.day}>
            <Text style={styles.minutes} maxFontSizeMultiplier={1.2} numberOfLines={1}>
              {d.minutes || ' '}
            </Text>
            <Text style={[styles.letter, d.day === today && styles.today]} maxFontSizeMultiplier={1.3}>
              {DAYS[i]}
            </Text>
          </View>
        ))}
      </View>
      <Moons minutes={total} />
    </View>
  );
}

function Arrow({ icon, label, off, onPress }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} style={({ pressed }) => [styles.arrow, { opacity: off ? 0.2 : pressed ? 0.5 : 1 }]}>
      <Ionicons name={icon} size={20} color={colors.accentText} />
    </Pressable>
  );
}

const R = 13;

/** All your hours, and a moon for each round number of them: the next one waxes until you get there. A tap says how they work. */
function Moons({ minutes }) {
  const { state, setPref } = useStore();
  // Explained the first time; after that only when you tap it.
  const [open, setOpen] = useState(() => !state.prefs?.moonsRead);
  const read = !!state.prefs?.moonsRead;
  useEffect(() => {
    if (!read) setPref('moonsRead', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const moons = focusMoons(minutes);
  const next = moons.find((m) => m.next);
  const left = next ? next.hours * 60 - minutes : 0;
  return (
    <Pressable
      onPress={() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setOpen(!open);
      }}
      style={styles.moons}
      accessibilityRole="button"
      accessibilityHint="Says how the moons work"
      aria-expanded={open}
      accessibilityLabel={`${focusText(minutes)} of focus in all. ${next ? `${focusText(left)} to go for ${next.hours} hours` : 'Every moon is full'}`}
    >
      <View style={styles.moonHead}>
        <Text style={styles.total}>
          {focusText(minutes)}
          <Text style={styles.sub}> in all</Text>
        </Text>
        <Text style={styles.sub}>
          {next ? `${focusText(left)} to the ${next.hours} h moon ` : 'Every moon is full '}
          <Ionicons name="information-circle-outline" size={14} color={colors.muted} />
        </Text>
      </View>
      <View style={styles.moonRow}>
        {moons.map((m) => (
          <View key={m.hours} style={styles.moon}>
            <Svg width={R * 2 + 8} height={R * 2 + 8}>
              <Circle cx={R + 4} cy={R + 4} r={R} fill="#20264D" stroke={m.next ? colors.gold : '#3A4274'} strokeWidth={m.next ? 1.4 : 1} />
              {m.share > 0 ? <Path d={moonPath(R + 4, R + 4, R, m.share)} fill="#F6EBC1" /> : null}
              {m.share >= 1 ? (
                <>
                  <Circle cx={R} cy={R + 1} r={2.8} fill="#DCCB93" />
                  <Circle cx={R + 9} cy={R + 8} r={2} fill="#DCCB93" />
                  <Circle cx={R + 8} cy={R - 1} r={1.4} fill="#DCCB93" />
                </>
              ) : null}
            </Svg>
            <Text style={[styles.hours, m.share >= 1 && { color: '#F6EBC1' }, m.next && { color: colors.text }]} maxFontSizeMultiplier={1.2} numberOfLines={1}>
              {m.hours} h
            </Text>
          </View>
        ))}
      </View>
      {open ? (
        <Text style={styles.how}>
          {next ? `Every minute of focus fills the next moon, the one with the gold ring. This one is full at ${next.hours} hours. ` : ''}
          A full moon stays for good. Only blocks you finish count, breaks don’t.
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 4 },
  arrow: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, alignItems: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 13, fontWeight: '400', marginTop: 1, ...num },
  how: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 12 },
  columns: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  column: { flex: 1 },
  days: { flexDirection: 'row', paddingTop: 5, paddingBottom: 7, backgroundColor: '#0D1130' },
  day: { flex: 1, alignItems: 'center' },
  minutes: { color: colors.text, fontSize: 13, ...numBold },
  letter: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 1 },
  today: { color: colors.text, fontWeight: '800' },
  moons: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 14 },
  moonHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  total: { color: colors.text, fontSize: 22, ...numBold },
  moonRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  moon: { alignItems: 'center', minWidth: 38 },
  hours: { color: colors.muted, fontSize: 11, marginTop: 2, ...num },
}));
