import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from '../AlterAvatar';
import AlterCover from '../AlterCover';
import ProgramCard from '../ProgramCard';
import { STAGES, STATS, STAT_KEYS, computeStats, stageIndexFor } from '../alter';
import { Card, ProgressBar, PromptModal } from '../components';
import { colors, pixel, pixelBold } from '../theme';
import { dayKey, useStore } from '../store';
import { achievements, alterLine, alterMood } from '../insights';
import { progression } from '../progression';
import { useNow } from '../now';

export default function AlterScreen({ active = true }) {
  const { state, setAlterName } = useStore();
  const [renaming, setRenaming] = useState(false);
  // The big alter covers the tab every time you come to it; tap or swipe up to see the rest.
  const [cover, setCover] = useState(true);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setCover(true);
  }

  const now = useNow();
  const today = dayKey(now);
  const prog = progression(state, today);
  const lv = prog;
  const mood = alterMood(state, today, prog.todayPerfect, prog.missedYesterday);
  const badges = achievements(state, today, prog);
  const unlocked = badges.filter((b) => b.done).length;
  const [showAll, setShowAll] = useState(false);
  const stageIndex = stageIndexFor(lv.level);
  const stage = STAGES[stageIndex];
  const next = STAGES[stageIndex + 1];
  const stats = computeStats(state);
  const maxStat = Math.max(10, ...STAT_KEYS.map((k) => stats[k]));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={styles.hero}>
          <Pressable
            onPress={() => setRenaming(true)}
            style={styles.nameRow}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${state.alterName}. Rename your alter`}
          >
            <Text style={styles.name}>{state.alterName}</Text>
            <Ionicons name="pencil" size={16} color={colors.muted} />
          </Pressable>
          <Text style={[styles.stage, { color: stage.color }]}>
            {stage.name.toUpperCase()} · LEVEL {lv.level}
          </Text>
          <AlterAvatar stage={stageIndex} size={240} mood={mood.key} />
          <View style={styles.bubble} accessible accessibilityLabel={`${state.alterName} says: ${mood.text} ${alterLine(state, today)}`}>
            <Text style={styles.bubbleMood}>
              {mood.emoji} {mood.text}
            </Text>
            <Text style={styles.bubbleLine}>{alterLine(state, today)}</Text>
          </View>
          <Text style={styles.desc}>{stage.desc}</Text>
        </View>
  
        <ProgramCard />
  
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Next evolution</Text>
            {next ? <Text style={[styles.nextName, { color: next.color }]}>{next.name}</Text> : null}
          </View>
          {next ? (
            <>
              <View style={{ marginVertical: 10 }}>
                <ProgressBar
                  value={(lv.level - stage.minLevel + lv.into / lv.need) / (next.minLevel - stage.minLevel)}
                  color={next.color}
                />
              </View>
              <Text style={styles.muted}>
                Reach level {next.minLevel} to evolve · {next.minLevel - lv.level} level{next.minLevel - lv.level === 1 ? '' : 's'} to go
              </Text>
            </>
          ) : (
            <Text style={[styles.muted, { marginTop: 8 }]}>Your alter has reached its final form. 👑</Text>
          )}
        </Card>
  
        <View style={styles.statRow}>
          {STAT_KEYS.map((k) => {
            const { label, icon, color } = STATS[k];
            return (
              <View
                key={k}
                accessible
                accessibilityLabel={`${label}: ${stats[k]}`}
                style={[styles.statBox, { borderColor: color, backgroundColor: `${color}14` }]}
              >
                <Text style={styles.statIcon}>{icon}</Text>
                <Text style={[styles.statValue, { color }]}>{stats[k]}</Text>
                <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
                  {label}
                </Text>
                <View style={styles.statTrack}>
                  <View style={{ width: `${Math.min(1, stats[k] / maxStat) * 100}%`, height: '100%', backgroundColor: color }} />
                </View>
              </View>
            );
          })}
        </View>
  
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Achievements</Text>
            <Text style={[styles.nextName, { color: '#FFC845' }]}>
              {unlocked}/{badges.length}
            </Text>
          </View>
          <View style={styles.badges}>
            {(showAll ? badges : [...badges.filter((b) => b.done), ...badges.filter((b) => !b.done)].slice(0, 8)).map((b) => (
              <View
                key={b.key}
                style={[styles.badge, b.done && styles.badgeOn]}
                accessible
                accessibilityLabel={`${b.title}: ${b.done ? 'unlocked' : 'locked'}`}
              >
                <Text style={[styles.badgeEmoji, !b.done && { opacity: 0.25 }]}>{b.emoji}</Text>
                <Text style={[styles.badgeText, b.done && { color: colors.text }]} numberOfLines={2}>
                  {b.title}
                </Text>
              </View>
            ))}
          </View>
          <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" style={styles.more}>
            <Text style={styles.moreText}>{showAll ? 'Show less' : `Show all ${badges.length}`}</Text>
          </Pressable>
        </Card>
  
        <Text style={styles.section}>Evolution path</Text>
        <View style={styles.path}>
          {STAGES.map((st, i) => {
            const unlocked = i <= stageIndex;
            return (
              <View key={st.name} style={[styles.pathItem, unlocked && { borderColor: st.color }]}>
                <View style={{ opacity: unlocked ? 1 : 0.25 }}>
                  <AlterAvatar stage={i} size={54} animated={false} />
                </View>
                <Text style={[styles.pathName, unlocked && { color: st.color }]}>{unlocked ? st.name : '???'}</Text>
                <Text style={styles.pathLevel}>Lv {st.minLevel}</Text>
              </View>
            );
          })}
        </View>
  
        <PromptModal
          visible={renaming}
          title="Name your alter ego"
          placeholder="e.g. Phoenix"
          submitLabel="Save"
          onSubmit={(name) => setAlterName(name.slice(0, 24))}
          onClose={() => setRenaming(false)}
        />
      </ScrollView>
      {cover ? (
        <AlterCover
          name={state.alterName}
          stage={stage}
          stageIndex={stageIndex}
          level={lv.level}
          mood={mood}
          onOpen={() => setCover(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { backgroundColor: colors.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border, alignSelf: 'stretch', marginTop: 6 },
  bubbleMood: { color: colors.text, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  bubbleLine: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  badge: { width: '23%', flexGrow: 1, alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 4 },
  badgeOn: { backgroundColor: '#2A2410' },
  badgeEmoji: { fontSize: 24 },
  badgeText: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 4, lineHeight: 14 },
  more: { minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  moreText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
  hero: { alignItems: 'center', marginBottom: 18 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: 0, ...pixelBold },
  stage: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5, marginTop: 4 },
  desc: { color: colors.muted, textAlign: 'center', fontSize: 15, lineHeight: 21, paddingHorizontal: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  nextName: { fontSize: 15, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 14 },
  // Attributes: four outlined squares in one row, each in its attribute's color.
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statBox: { flex: 1, aspectRatio: 1, borderWidth: 1.5, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, overflow: 'hidden' },
  statIcon: { fontSize: 16 },
  statValue: { fontSize: 22, marginTop: 2, ...pixelBold },
  statLabel: { color: colors.text, fontSize: 11, marginTop: 1, ...pixel },
  statTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.08)' },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 10, ...pixel },
  path: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  pathItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pathName: { color: colors.muted, fontSize: 10, fontWeight: '700', marginTop: 2 },
  pathLevel: { color: colors.muted, fontSize: 10, marginTop: 1 },
});
