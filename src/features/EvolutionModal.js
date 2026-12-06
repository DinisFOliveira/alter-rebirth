import React, { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import AlterAvatar from './AlterAvatar';
import { STAGES } from './alter';
import { Button } from './components';
import { pixelBold } from './theme';

/** Full-screen celebration shown once each time the alter reaches a new stage. */
export default function EvolutionModal({ stage, name, visible, onClose }) {
  const s = STAGES[stage];

  useEffect(() => {
    if (visible) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [visible]);

  if (!s) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Text style={styles.kicker}>REBIRTH</Text>
        <Text style={styles.title}>{name} evolved!</Text>
        <AlterAvatar stage={stage} size={260} />
        <Text style={[styles.stage, { color: s.color }]}>{s.name}</Text>
        <Text style={styles.desc}>{s.desc}</Text>
        <Button label="Continue" color={s.color} onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 24 }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,5,10,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  kicker: { color: 'rgba(255,255,255,0.6)', fontWeight: '800', letterSpacing: 4, fontSize: 13 },
  title: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 6, textAlign: 'center', ...pixelBold },
  stage: { fontSize: 26, fontWeight: '800', marginTop: 4, ...pixelBold },
  desc: { color: 'rgba(255,255,255,0.75)', textAlign: 'center', fontSize: 16, lineHeight: 22, marginTop: 8 },
});
