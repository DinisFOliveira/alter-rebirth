import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from './AlterAvatar';
import { Card, ProgressBar } from './components';
import { shortDate } from './plan';
import { colors, MIN_TAP, pixelBold } from './theme';

const EVENT_ICON = { social: '🗣️', near: '🟡', miss: '❌', relapse: '💀', heal: '💚', streak: '🔥', rest: '🌧️', workout: '🏋️', comeback: '💪', redeem: '🔁' };
const EVENTS = 3;

/**
 * Who you are becoming: the next alter, still a shadow, and the XP to it. It opens the evolution path.
 * Under it, the last things that moved that XP, the only place that says why it went up or down.
 */
export default function LevelCard({ prog, stage, best, onPath }) {
  const next = prog.max ? stage : stage + 1;
  // After a relapse the next one is one you have already met.
  const known = next <= Math.max(stage, best);
  const title = prog.max ? 'Fully evolved' : `Next: level ${prog.level + 1}`;
  const left = prog.max ? `${prog.xp} XP` : `${prog.need - prog.into} XP to go`;
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={onPath}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${left}`}
        accessibilityHint="Opens the evolution path"
        style={({ pressed }) => [styles.next, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.shadow, known && styles.lit]}>
          <AlterAvatar stage={next} size={50} animated={false} locked={!known} tag="next" />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.row}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.left}>{left}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </View>
          <ProgressBar value={prog.max ? 1 : prog.into / prog.need} color={colors.accentText} segments={10} />
        </View>
      </Pressable>
      {prog.events.length ? (
        <View style={styles.events}>
          {prog.events.slice(0, EVENTS).map((e, i) => (
            <View key={`${e.day}-${e.type}-${i}`} style={styles.event} accessible>
              <Text style={styles.eventText}>
                {EVENT_ICON[e.type]} {shortDate(e.day)} · {e.text}
              </Text>
              {e.xp ? (
                <Text style={[styles.eventXp, { color: e.xp > 0 ? '#FFC845' : colors.danger }]}>
                  {e.xp > 0 ? '+' : ''}
                  {e.xp} XP
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: MIN_TAP },
  // Lighter than the card, so the black shape shows.
  shadow: { borderRadius: 14, padding: 4, backgroundColor: colors.borderHi },
  lit: { backgroundColor: colors.cardAlt },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { flex: 1, color: colors.text, fontSize: 17, ...pixelBold },
  left: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  events: { marginTop: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  event: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
  eventText: { color: colors.text, fontSize: 13, flex: 1 },
  eventXp: { fontSize: 13, fontWeight: '800' },
});
