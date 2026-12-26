import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Segments } from './components';
import { dayKey, parseDay } from './dates';
import { useNow } from './now';
import { dayStatus } from './PerfectDays';
import { MOOD_COLORS, MOODS } from './review';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, MIN_TAP, num, numBold } from './theme';
import { YearDoor } from './YearDoor';

const DAYS = {
  perfect: { color: '#2BD9A6', label: 'Perfect' },
  partial: { color: '#1B6B55', label: 'Partly done' },
  rest: { color: '#3F6FB5', label: 'Rough day' },
  away: { color: '#5A5A78', label: 'Away' },
  missed: { color: '#7A2A3C', label: 'Missed' },
};
const EMPTY = '#1E1E2E';
const GAP = 2;
const SIDE = 22; // the day numbers on the left
const ROW = 15;

/** Twelve months from the one you started in, or the twelve you are in now once that year is over. */
function monthsOf(start, today) {
  const from = parseDay(start);
  const now = parseDay(today);
  const since = (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth();
  const first = Math.floor(Math.max(0, since) / 12) * 12;
  return Array.from({ length: 12 }, (_, i) => new Date(from.getFullYear(), from.getMonth() + first + i, 1));
}

/** The year on one screen: a column for each month, a square for each day. By day, or by mood. */
export default function YearPixels({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      {visible ? <Body onClose={onClose} /> : null}
    </PageSheet>
  );
}

function Body({ onClose }) {
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const today = dayKey(useNow());
  const [by, setBy] = useState('days');
  const [picked, setPicked] = useState(today);
  const months = monthsOf(state.program?.startDay || today, today);
  const wide = Math.min(width, 560) - 40;
  const col = (wide - SIDE) / 12;
  const cells = months.flatMap((m, x) =>
    Array.from({ length: new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate() }, (_, y) => {
      const day = dayKey(new Date(m.getFullYear(), m.getMonth(), y + 1));
      const mood = state.journal[day]?.mood;
      const status = dayStatus(state, day, today);
      return { day, x, y, status, mood, color: by === 'mood' ? (MOOD_COLORS[mood - 1] ?? EMPTY) : (DAYS[status]?.color ?? EMPTY) };
    })
  );
  const pick = (e) => {
    // The browser calls them offsetX and offsetY.
    const { locationX, locationY, offsetX, offsetY } = e.nativeEvent;
    const x = Math.floor(((locationX ?? offsetX) - SIDE) / col);
    const y = Math.floor((locationY ?? offsetY) / ROW);
    const hit = cells.find((c) => c.x === x && c.y === y);
    if (hit && hit.day <= today) setPicked(hit.day);
  };
  const on = cells.find((c) => c.day === picked);
  const count = (key) => cells.filter((c) => (by === 'mood' ? c.mood === key : c.status === key)).length;
  const legend = by === 'mood' ? MOODS.map((m, i) => ({ key: i + 1, color: MOOD_COLORS[i], label: m })) : Object.entries(DAYS).map(([key, d]) => ({ key, ...d }));
  const span = `${months[0].toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })} to ${months[11].toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
  const done = (state.completions[picked] || []).length;
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Year in pixels</SheetTitle>} contentStyle={styles.body}>
      <Segments
        options={[
          ['days', 'Days'],
          ['mood', 'Mood'],
        ]}
        value={by}
        onChange={setBy}
      />
      <View style={[styles.months, { paddingLeft: SIDE }]}>
        {months.map((m) => (
          <Text key={m.getMonth()} style={[styles.month, { width: col }]} maxFontSizeMultiplier={1.1}>
            {m.toLocaleDateString('en-GB', { month: 'narrow' })}
          </Text>
        ))}
      </View>
      <Pressable
        onPress={pick}
        accessibilityRole="image"
        accessibilityLabel={`${span}. ${legend.map((l) => `${count(l.key)} ${l.label}`).join(', ')}`}
        style={{ width: wide, height: 31 * ROW }}
      >
        <View pointerEvents="none">
          <Svg width={wide} height={31 * ROW}>
            {cells.map((c) => (
              <Rect key={c.day} x={SIDE + c.x * col} y={c.y * ROW} width={col - GAP} height={ROW - GAP} rx={3} fill={c.color} />
            ))}
            {on ? <Rect x={SIDE + on.x * col + 0.5} y={on.y * ROW + 0.5} width={col - GAP - 1} height={ROW - GAP - 1} rx={3} fill="none" stroke="#FFFFFF" strokeWidth={1.8} /> : null}
          </Svg>
          {[1, 5, 10, 15, 20, 25, 31].map((n) => (
            <Text key={n} style={[styles.dayNo, { top: (n - 1) * ROW - 1 }]} maxFontSizeMultiplier={1}>
              {n}
            </Text>
          ))}
        </View>
      </Pressable>
      <View style={styles.legend}>
        {legend.filter((l) => count(l.key)).map((l) => (
          <View key={l.key} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: l.color }]} />
            <Text style={styles.keyText}>
              {l.label} {count(l.key)}
            </Text>
          </View>
        ))}
      </View>
      {on ? (
        <Text style={styles.picked} accessibilityLiveRegion="polite">
          {parseDay(picked).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' })}
          <Text style={styles.pickedMore}>
            {'  '}
            {[DAYS[on.status]?.label, done ? `${done} ${done === 1 ? 'habit' : 'habits'}` : null, state.training?.sessions?.[picked]?.finished ? 'workout' : null, on.mood ? MOODS[on.mood - 1] : null]
              .filter(Boolean)
              .join(' · ') || (picked === today ? 'Still open' : 'Nothing logged')}
          </Text>
        </Text>
      ) : null}
      <YearDoor year={Number(today.slice(0, 4))} today={today} title="Your year so far" style={styles.door} />
    </SheetScroll>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40 },
  months: { flexDirection: 'row', marginTop: 16, marginBottom: 6 },
  month: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingRight: GAP, ...numBold },
  dayNo: { position: 'absolute', left: 0, width: SIDE - 6, textAlign: 'right', color: colors.muted, fontSize: 10, ...num },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, marginTop: 16 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 13, height: 13, borderRadius: 3 },
  keyText: { color: colors.muted, fontSize: 13, ...num },
  door: { marginTop: 12, marginBottom: 0 },
  picked: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 16, minHeight: MIN_TAP },
  pickedMore: { color: colors.muted, fontWeight: '400' },
});
