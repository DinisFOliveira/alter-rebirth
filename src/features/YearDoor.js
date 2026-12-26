import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from './store';
import { accentStyles, colors } from './theme';
import WeekStory from './WeekStory';
import { DayLight, YearBackdrop } from './YearPages';
import { yearLine, yearStory, yearToShow } from './yearStats';

const DOT = { least: 5.2, most: 14 };

/** All the days of the year so far, small, in rows of about a month: what the story opens with. A few weeks are one row of bigger ones. */
function Lights({ columns, width }) {
  const days = columns.flatMap((m) => m.days);
  const dot = Math.min(DOT.most, Math.max(DOT.least, width / days.length));
  const cols = Math.max(1, Math.floor(width / dot));
  const step = days.length < cols ? dot : width / cols;
  const rows = Math.ceil(days.length / cols);
  return (
    <Svg width={width} height={rows * dot}>
      {days.map((d, i) => (
        <DayLight key={d.day} x={((i % cols) + 0.5) * step} y={(Math.floor(i / cols) + 0.5) * dot} r={dot * 0.36} light={d} />
      ))}
    </Svg>
  );
}

/** The way into the story of a year. Without `year` only a story that is still closing is drawn. `onSeen` runs as it closes. */
export function YearDoor({ year, today, title = `Your ${year}`, onSeen, style }) {
  const { state } = useStore();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [story, setStory] = useState(null);
  const now = year ? yearStory(state, year, today) : null;
  const line = now ? yearLine(state, year, today) : '';
  return (
    <>
      {now ? (
        <Pressable
          onPress={() => setStory(now)}
          onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${line}`}
          accessibilityHint="Opens it as a story"
          style={({ pressed }) => [styles.door, style, pressed && { opacity: 0.8 }]}
        >
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <YearBackdrop page={{ key: 'yearDays' }} width={size.w} height={size.h} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.line} numberOfLines={1}>
              {line}
            </Text>
            <View style={{ marginTop: 10 }} pointerEvents="none">
              {size.w > 120 ? <Lights columns={now.pages[0].columns} width={size.w - 92} /> : null}
            </View>
          </View>
          <View style={styles.play}>
            <Ionicons name="play" size={18} color="#FFFFFF" style={{ marginLeft: 2 }} />
          </View>
        </Pressable>
      ) : null}
      <WeekStory
        story={story}
        onClose={() => {
          setStory(null);
          onSeen?.();
        }}
      />
    </>
  );
}

/** On Progress, around New Year. */
export default function YearNow({ today }) {
  const { state } = useStore();
  return <YearDoor year={yearToShow(state, today)} today={today} />;
}

const FROM = '12-30';

/** On Today for the last days of the year, until you have looked at it. */
export function YearReady({ today }) {
  const { state, setPref } = useStore();
  const year = yearToShow(state, today);
  const [shown, setShown] = useState(null);
  const ready = year && state.prefs?.yearSeen !== year && (today.slice(5) >= FROM || today.slice(5) < '02') ? year : null;
  if (ready && ready !== shown) setShown(ready);
  return <YearDoor year={ready} today={today} title={ready ? `Your ${ready} is ready` : ''} onSeen={() => setPref('yearSeen', shown)} />;
}

const styles = accentStyles(() => ({
  door: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, marginBottom: 14, overflow: 'hidden', backgroundColor: '#0D0D1C', borderWidth: 1, borderColor: colors.borderHi },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  line: { color: 'rgba(255, 255, 255, 0.8)', fontSize: 14 },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.18)' },
}));
