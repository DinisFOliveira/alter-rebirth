import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Button } from './components';
import { wordFor } from './GoalRow';
import { choicesFor, goalText } from './habitGoals';
import { accentStyles, colors } from './theme';
import Wheel from './Wheel';

/** What the wheel says beside each amount. */
const UNITS = { steps: ' steps', water: ' of water', sleep: ' of sleep', time: '' };

/** The goal alone, straight from a habit's menu. `habit` null keeps it closed. */
export default function GoalSheet({ habit, goal, onSave, onClose }) {
  return (
    <Modal visible={!!habit} transparent animationType="slide" onRequestClose={onClose}>
      {habit && goal ? <Sheet key={habit.id} habit={habit} goal={goal} onSave={onSave} onClose={onClose} /> : null}
    </Modal>
  );
}

function Sheet({ habit, goal, onSave, onClose }) {
  const [value, setValue] = useState(goal.value);
  return (
    <View style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={styles.sheet} accessibilityViewIsModal>
        <Text style={styles.title} accessibilityRole="header">
          {habit.name}
        </Text>
        <Wheel values={choicesFor(goal)} value={value} textOf={(v) => `${goalText({ ...goal, value: v })}${v ? UNITS[goal.kind] : ''}`} onChange={setValue} live label={wordFor(goal)} />
        <View style={styles.buttons}>
          <Button label="Cancel" outline color={colors.muted} onPress={onClose} style={{ flex: 1 }} />
          <Button
            label="Save"
            onPress={() => {
              onSave(habit, value);
              onClose();
            }}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 14 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 18 },
}));
