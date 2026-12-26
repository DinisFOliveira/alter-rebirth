import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { balance, balanceLine } from './balance';
import { Card } from './components';
import { shiftDay } from './dates';
import { trendAlerts } from './insights';
import { accentStyles, colors, MIN_TAP, pixelBold } from './theme';

const LEVELS = {
  good: { color: colors.accent2, word: 'on track' },
  fair: { color: colors.fire, word: 'slipping' },
  low: { color: colors.danger, word: 'off track' },
};
// What holds you back is said once: a trend about the weakest part would say it again.
const ALERT_AREA = { protein: 'food', train: 'training', sleep: 'sleep' };

const R = 62; // from the middle to a full corner, less on a narrow phone
const BESIDE = 82; // what the words beside a corner need
const BIGGER = 1.15; // round a shape, words can only grow so much
const LEAST = 0.1; // an empty part still has a corner to see
const LABEL = { w: 96, h: 40 };
const AWAY = 9; // from a corner to its words
const SIDE = 3; // fewer parts than this make no shape

/**
 * The last seven days as a shape: one corner for each part of your life the app follows, pulled out as far as it went
 * well, over the outline of the seven days before. A dent is seen at once, and a tap on a corner goes to it.
 */
export default function BalanceCard({ state, today, onOpen }) {
  const [width, setWidth] = useState(0);
  const week = balance(state, today);
  if (!week) return null;
  const before = balance(state, shiftDay(today, -7));
  const alerts = trendAlerts(state, today).filter((a) => week.weakest.level !== 'low' || ALERT_AREA[a.key] !== week.weakest.key);
  const n = week.areas.length;
  // The outline behind needs the same corners.
  const was = before && week.areas.map((a) => before.areas.find((b) => b.key === a.key)?.part);
  const compared = n >= SIDE && !!was?.every((p) => p != null);
  return (
    <Card>
      <View style={styles.top}>
        <Text style={styles.title}>Your balance</Text>
        <Text style={styles.note}>{compared ? 'Last 7 days, and - - - before' : 'Last 7 days'}</Text>
      </View>
      {n >= SIDE ? (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: heightOf(n, R) }}>
          {width ? <Shape week={week} was={compared ? was : null} width={width} onOpen={onOpen} /> : null}
        </View>
      ) : (
        week.areas.map((a) => <Bar key={a.key} area={a} onPress={() => onOpen(a)} />)
      )}
      <Text style={styles.line}>{balanceLine(week)}</Text>
      {alerts.map((a) => (
        <Text key={a.key} style={styles.alert}>
          {a.text}
        </Text>
      ))}
    </Card>
  );
}

const angle = (i, n) => (i / n) * 2 * Math.PI - Math.PI / 2;
// The label over the top corner, then the shape, down to its lowest corner and the label under it.
const heightOf = (n, r) => LABEL.h + AWAY + r + Math.max(...Array.from({ length: n }, (_, i) => Math.sin(angle(i, n)))) * r + AWAY + LABEL.h;

function Shape({ week, was, width, onOpen }) {
  const { areas, weakest } = week;
  const n = areas.length;
  const r = Math.min(R, width / 2 - AWAY - BESIDE);
  const [cx, cy] = [width / 2, LABEL.h + AWAY + r];
  const at = (i, part) => [cx + Math.cos(angle(i, n)) * r * part, cy + Math.sin(angle(i, n)) * r * part];
  const points = (parts) => parts.map((p, i) => at(i, Math.max(LEAST, p)).map((v) => v.toFixed(1)).join(',')).join(' ');
  return (
    <>
      <Svg width={width} height={heightOf(n, r)} style={{ position: 'absolute' }}>
        {[1 / 3, 2 / 3, 1].map((ring) => (
          <Polygon key={ring} points={points(areas.map(() => ring))} fill="none" stroke={ring === 1 ? colors.borderHi : colors.border} strokeWidth={1} />
        ))}
        {areas.map((a, i) => {
          const [x, y] = at(i, 1);
          return <Line key={a.key} x1={cx} y1={cy} x2={x} y2={y} stroke={colors.border} strokeWidth={1} />;
        })}
        {was ? <Polygon points={points(was)} fill="none" stroke={colors.muted} strokeWidth={1.5} strokeDasharray="3 5" strokeLinejoin="round" /> : null}
        <Polygon points={points(areas.map((a) => a.part))} fill={colors.accent} fillOpacity={0.35} stroke={colors.accentText} strokeWidth={2} strokeLinejoin="round" />
        {areas.map((a, i) => {
          const [x, y] = at(i, Math.max(LEAST, a.part));
          return <Circle key={a.key} cx={x} cy={y} r={5} fill={LEVELS[a.level].color} stroke={colors.card} strokeWidth={2} />;
        })}
      </Svg>
      {areas.map((a, i) => {
        const [x, y] = at(i, 1);
        const [c, s] = [Math.cos(angle(i, n)), Math.sin(angle(i, n))];
        const { color, word } = LEVELS[a.level];
        // Outside its corner: over the top one, under the lowest ones, beside the others.
        const beside = Math.abs(c) > 0.7;
        // Beside it, the words start at the corner and take what is left of the card.
        const box = beside ? (c > 0 ? { left: x + AWAY, right: 0, alignItems: 'flex-start' } : { left: 0, width: x - AWAY, alignItems: 'flex-end' }) : { left: x - LABEL.w / 2 + c * 34, width: LABEL.w };
        const top = beside ? y - LABEL.h / 2 : s < 0 ? y - AWAY - LABEL.h : y + AWAY;
        return (
          <Pressable
            key={a.key}
            onPress={() => onOpen(a)}
            accessibilityRole="button"
            accessibilityLabel={`${a.label}, ${word}. ${a.note}`}
            style={({ pressed }) => [styles.corner, box, { top }, pressed && { opacity: 0.6 }]}
          >
            <View style={styles.name}>
              <Ionicons name={a.icon} size={15} color={color} />
              <Text style={styles.label} maxFontSizeMultiplier={BIGGER}>
                {a.label}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={BIGGER} style={[styles.small, a.key === weakest.key && a.level !== 'good' && { color }]} numberOfLines={1}>
              {a.short}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}

function Bar({ area: a, onPress }) {
  const { color, word } = LEVELS[a.level];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${a.label}, ${word}. ${a.note}`} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Ionicons name={a.icon} size={18} color={color} style={styles.icon} />
      <View style={{ flex: 1 }}>
        <View style={styles.top}>
          <Text style={styles.label}>{a.label}</Text>
          <Text style={styles.note}>{a.note}</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(4, Math.round(a.part * 100))}%`, backgroundColor: color }]} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  title: { color: colors.text, fontSize: 17, ...pixelBold },
  line: { color: colors.text, fontSize: 15, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  alert: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6, textAlign: 'center' },
  corner: { position: 'absolute', height: LABEL.h, alignItems: 'center', justifyContent: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  small: { color: colors.muted, fontSize: 12, lineHeight: 15, textAlign: 'center', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 6 },
  icon: { width: 20, textAlign: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  label: { color: colors.text, fontSize: 14, fontWeight: '700' },
  note: { color: colors.muted, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.cardAlt, marginTop: 6, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
}));
