import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from '../AlterAvatar';
import ProgramCard from '../ProgramCard';
import { STAGES, STATS, STAT_KEYS, computeStats, stageIndexFor } from '../alter';
import { Card, ProgressBar, PromptModal } from '../components';
import { useBarScroll } from '../nav';
import { colors, pixel, pixelBold, numBold, TAB_BAR_SPACE } from '../theme';
import { dayKey, useStore } from '../store';
import { alterMood } from '../insights';
import { RULES, progression } from '../progression';
import { useNow } from '../now';

export default function AlterScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, setAlterName } = useStore();
  const [renaming, setRenaming] = useState(false);

  const now = useNow();
  const today = dayKey(now);
  const prog = progression(state, today);
  const lv = prog;
  const mood = alterMood(state, today, prog.todayPerfect, prog.missedYesterday);
  const [pathOpen, setPathOpen] = useState(false);
  const stageIndex = stageIndexFor(lv.level);
  const stage = STAGES[stageIndex];
  const next = STAGES[stageIndex + 1];
  const lastStrike = prog.strikes === RULES.strikesToRelapse - 1;
  const healNote = prog.healIn ? `${prog.healIn} perfect ${prog.healIn === 1 ? 'day' : 'days'} in a row ${prog.healIn === 1 ? 'heals' : 'heal'} a strike.` : '';
  const strikeNote = lastStrike ? `One more missed day and ${state.alterName} drops a level. ${healNote}`.trim() : healNote;
  const stats = computeStats(state);
  const maxStat = Math.max(10, ...STAT_KEYS.map((k) => stats[k]));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView {...barScroll} contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}>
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
          {/* The ⓘ sits in the alter's corner, whatever shows under it. */}
          <View style={styles.avatarBox}>
            <AlterAvatar stage={stageIndex} size={240} mood={mood.key} />
            <Pressable
              onPress={() => setPathOpen(true)}
              style={styles.info}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Evolution path"
            >
              <Text style={styles.infoText}>i</Text>
            </Pressable>
          </View>
          {/* Strikes show only once you have one. */}
          {prog.strikes > 0 ? (
            <View
              style={styles.strikes}
              accessible
              accessibilityLabel={`${prog.strikes} of ${RULES.strikesToRelapse} strikes. ${strikeNote}`}
            >
              <Text style={styles.strikeIcons}>
                {Array.from({ length: RULES.strikesToRelapse }, (_, i) => (i < prog.strikes ? '❌' : '⚪')).join('  ')}
              </Text>
              <Text style={[styles.strikeNote, lastStrike && { color: colors.danger }]}>{strikeNote}</Text>
            </View>
          ) : null}
        </View>

        <ProgramCard />

        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Next evolution</Text>
            {/* The next alter stays a secret until it is reached. */}
            {next ? <Text style={[styles.nextName, { color: colors.muted }]}>???</Text> : null}
          </View>
          {next ? (
            <>
              <View style={{ marginVertical: 10 }}>
                <ProgressBar value={lv.into / lv.need} color={colors.accentText} segments={10} />
              </View>
              <Text style={styles.muted}>
                Level {next.minLevel} · {lv.need - lv.into} XP to go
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

        <Modal visible={pathOpen} transparent animationType="fade" onRequestClose={() => setPathOpen(false)}>
          <View style={styles.backdrop}>
            {/* Tapping the dimmed area around the card closes it. */}
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPathOpen(false)} accessibilityRole="button" accessibilityLabel="Close" />
            <View style={styles.pathCard} accessibilityViewIsModal>
              <View style={styles.rowBetween}>
                <Text style={styles.pathTitle} accessibilityRole="header">
                  Evolution path
                </Text>
                <Pressable onPress={() => setPathOpen(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                  <Ionicons name="close" size={20} color={colors.muted} />
                </Pressable>
              </View>
              <View style={styles.path}>
                {STAGES.map((st, i) => {
                  // Once unlocked, an alter stays unlocked, even after a relapse.
                  const unlocked = i <= Math.max(stageIndex, state.bestStage ?? 0);
                  return (
                    <View key={st.name} style={[styles.pathItem, unlocked && { borderColor: st.color }]}>
                      <AlterAvatar stage={i} size={48} animated={false} locked={!unlocked} />
                      {unlocked ? null : <Ionicons name="lock-closed" size={11} color={colors.muted} style={styles.pathLock} />}
                      <Text style={[styles.pathName, unlocked && { color: st.color }]}>{unlocked ? st.name : '???'}</Text>
                      <Text style={styles.pathLevel}>Lv {st.minLevel}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        </Modal>

        <PromptModal
          visible={renaming}
          title="Name your alter ego"
          placeholder="e.g. Phoenix"
          submitLabel="Save"
          onSubmit={(name) => setAlterName(name.slice(0, 24))}
          onClose={() => setRenaming(false)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { backgroundColor: colors.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border, alignSelf: 'stretch', marginTop: 6 },
  bubbleMood: { color: colors.text, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  bubbleLine: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  hero: { alignItems: 'center', marginBottom: 18 },
  avatarBox: { alignSelf: 'stretch', alignItems: 'center' },
  // Under the alter, with room around it: the strikes and what they mean.
  strikes: { alignItems: 'center', marginTop: 14, paddingHorizontal: 24 },
  strikeIcons: { fontSize: 18, letterSpacing: 1 },
  strikeNote: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 6 },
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
  statValue: { fontSize: 22, marginTop: 2, ...numBold },
  statLabel: { color: colors.text, fontSize: 11, marginTop: 1, ...pixel },
  statTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.08)' },
  // The small ⓘ in the corner of the alter: opens the evolution path.
  info: {
    position: 'absolute',
    right: 4,
    bottom: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: { color: colors.muted, fontSize: 15, marginTop: -1, ...pixelBold },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  pathCard: { backgroundColor: colors.card, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 14 },
  pathTitle: { color: colors.text, fontSize: 18, ...pixelBold },
  // Ten alters: two rows of five.
  path: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pathItem: {
    width: '18%',
    flexGrow: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pathLock: { position: 'absolute', top: 6, right: 6 },
  pathName: { color: colors.muted, fontSize: 10, fontWeight: '700', marginTop: 2 },
  pathLevel: { color: colors.muted, fontSize: 10, marginTop: 1 },
});
