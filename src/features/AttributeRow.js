import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { STATS, STAT_KEYS, computeStats } from './alter';
import { useStore } from './store';
import { colors, numBold, pixel } from './theme';

/** Is there anything to show yet? */
export const hasAttributes = (state) => {
  const stats = computeStats(state);
  return STAT_KEYS.some((k) => stats[k] > 0);
};

/** Your alter's attributes: Body, Mind, Spirit and Discipline. */
export default function AttributeRow() {
  const { state } = useStore();
  const stats = computeStats(state);
  const maxStat = Math.max(10, ...STAT_KEYS.map((k) => stats[k]));
  return (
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
  );
}

const styles = StyleSheet.create({
  // Attributes: four outlined squares in one row, each in its attribute's color.
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statBox: { flex: 1, minHeight: 80, paddingVertical: 6, borderWidth: 1.5, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, overflow: 'hidden' },
  statIcon: { fontSize: 16 },
  statValue: { fontSize: 22, marginTop: 2, ...numBold },
  statLabel: { color: colors.text, fontSize: 11, marginTop: 1, ...pixel },
  statTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.08)' },
});
