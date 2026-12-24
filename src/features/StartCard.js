import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRestore } from './BackupCard';
import { Card } from './components';
import PlanSetupSheet from './PlanSetupSheet';
import QuickStart from './QuickStart';
import { accentStyles, colors, MIN_TAP } from './theme';

function Way({ icon, title, sub, onPress, line }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={({ pressed }) => [styles.way, line && styles.line, pressed && { opacity: 0.7 }]}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={20} color={colors.accentText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Today in an empty app: the quick ways to fill it. The habit suggestions below are the slow one. */
export default function StartCard({ show }) {
  const restore = useRestore();
  const [planOpen, setPlanOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  return (
    <>
      {show ? (
        <Card style={styles.card}>
          <Text style={styles.head}>👋 Start here</Text>
          <Way icon="flash" title="Three questions" sub="Ready in 20 seconds" onPress={() => setQuick(true)} />
          <Way icon="sparkles" title="A full plan with an AI" sub="A chat about you: food, training, money" onPress={() => setPlanOpen(true)} line />
          <Way icon="cloud-download-outline" title="Bring my data" sub="From a backup file" onPress={restore} line />
          <Text style={styles.or}>Or pick your habits below, one by one.</Text>
        </Card>
      ) : null}
      {/* Outside the card: they stay open when what they set up makes the card go away. */}
      <QuickStart visible={quick} onClose={() => setQuick(false)} />
      <PlanSetupSheet visible={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  );
}

const styles = accentStyles(() => ({
  card: { borderColor: colors.accent },
  head: { color: colors.text, fontSize: 19, fontWeight: '800', marginBottom: 6 },
  way: { minHeight: MIN_TAP + 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: 14, marginTop: 1 },
  or: { color: colors.muted, fontSize: 14, marginTop: 8 },
}));
