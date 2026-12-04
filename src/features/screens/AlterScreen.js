import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from '../AlterAvatar';
import ProgramCard from '../ProgramCard';
import { STAGES, STATS, STAT_KEYS, computeStats, stageIndexFor } from '../alter';
import { Card, ProgressBar, PromptModal } from '../components';
import { colors } from '../theme';
import { computeXp, levelInfo, useStore } from '../store';

export default function AlterScreen() {
  const { state, setAlterName } = useStore();
  const [renaming, setRenaming] = useState(false);

  const xp = computeXp(state);
  const lv = levelInfo(xp);
  const stageIndex = stageIndexFor(lv.level);
  const stage = STAGES[stageIndex];
  const next = STAGES[stageIndex + 1];
  const stats = computeStats(state);
  const maxStat = Math.max(10, ...STAT_KEYS.map((k) => stats[k]));

  return (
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
        <AlterAvatar stage={stageIndex} size={240} />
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

      <Card>
        <Text style={[styles.cardTitle, { marginBottom: 4 }]}>Attributes</Text>
        <Text style={[styles.muted, { marginBottom: 12, fontSize: 13 }]}>
          Every habit trains one attribute. Daily reviews build Spirit; every day free from a vice builds Discipline.
        </Text>
        {STAT_KEYS.map((k) => (
          <View key={k} style={{ marginBottom: 12 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.statLabel}>
                {STATS[k].icon}  {STATS[k].label}
              </Text>
              <Text style={[styles.statValue, { color: STATS[k].color }]}>{stats[k]}</Text>
            </View>
            <View style={{ marginTop: 6 }}>
              <ProgressBar value={stats[k] / maxStat} color={STATS[k].color} height={8} />
            </View>
          </View>
        ))}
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
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginBottom: 18 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  stage: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5, marginTop: 4 },
  desc: { color: colors.muted, textAlign: 'center', fontSize: 15, lineHeight: 21, paddingHorizontal: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  nextName: { fontSize: 15, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 14 },
  statLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  statValue: { fontSize: 15, fontWeight: '800' },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 10 },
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
