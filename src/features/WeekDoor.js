import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { stageIndexFor, stages } from './alter';
import { dayKey } from './dates';
import { useNow } from './now';
import { progression } from './progression';
import Scenery from './Scenery';
import { useStore } from './store';
import { accentStyles, colors } from './theme';
import { lightColor, lightFill } from './WeekPages';
import { storyEnd, weekLights, weekLine, weekStory } from './weekStats';
import WeekStory from './WeekStory';

/**
 * The way into a week's story: a strip of its sky with its seven lights. `end` is the week's last day; without it
 * only a story that is still closing is drawn. `onSeen` runs as the story closes.
 */
export function WeekDoor({ end, title, onSeen, onEnd }) {
  const { state } = useStore();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [story, setStory] = useState(null);
  const close = () => {
    setStory(null);
    onSeen?.(story);
  };
  const line = end ? weekLine(state, end) : '';
  const was = end ? progression(state, end) : null;
  return (
    <>
      {end ? (
        <Pressable
          onPress={() => setStory(weekStory(state, end))}
          onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${line}`}
          accessibilityHint="Opens it as a story"
          style={({ pressed }) => [styles.door, pressed && { opacity: 0.8 }]}
        >
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Scenery streak={was.streak} wall={stages()[stageIndexFor(was.level)]} width={size.w} height={size.h} tag={onSeen ? 'door' : 'lastweek'} />
            <View style={styles.shade} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.line} numberOfLines={2}>
              {line}
            </Text>
            <View style={styles.lights}>
              {weekLights(state, end).map((l) => {
                const fill = lightFill(l);
                return (
                  <View key={l.day} style={styles.glass}>
                    {fill ? <View style={{ width: 14 * fill, height: 14 * fill, borderRadius: 7, backgroundColor: lightColor(l), opacity: fill === 1 ? 1 : 0.8 }} /> : null}
                  </View>
                );
              })}
            </View>
          </View>
          <View style={styles.play}>
            <Ionicons name="play" size={18} color="#FFFFFF" style={{ marginLeft: 2 }} />
          </View>
        </Pressable>
      ) : null}
      <WeekStory story={story} onClose={close} onEnd={onEnd} />
    </>
  );
}

/** On Progress: the last whole week, any day you like. */
export default function LastWeek() {
  const { state } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const end = storyEnd(state, today, now);
  if (!end) return null;
  return <WeekDoor end={end} title={end < today ? 'Last week' : now.getDay() === 0 ? 'This week' : 'Your week so far'} />;
}

const styles = accentStyles(() => ({
  door: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, marginBottom: 14, overflow: 'hidden', backgroundColor: '#0D0D1C', borderWidth: 1, borderColor: colors.borderHi },
  // The brighter skies would swallow the words.
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11, 11, 18, 0.35)' },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  line: { color: 'rgba(255, 255, 255, 0.8)', fontSize: 14, marginTop: 2 },
  lights: { flexDirection: 'row', gap: 9, marginTop: 12 },
  glass: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(11, 11, 26, 0.55)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)' },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.18)' },
}));
