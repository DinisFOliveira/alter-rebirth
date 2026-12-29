import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles as styles } from './AccountFrame';
import { Button, Card, KEYBOARD_DONE, PageSheet } from './components';
import { dayKey, shiftDay } from './dates';
import FromChip from './FromChip';
import { eur, parseEuros } from './money';
import { askDelete, Chip, dayName, moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { useStore } from './store';
import { colors } from './theme';
import { showToast } from './toast';

/** Money you received. `open`: { entry } to change one, or what a new one starts with: { src, acc, amount, day }. null keeps it closed. */
export default function GotSheet({ open, onClose }) {
  return (
    <PageSheet visible={!!open} onClose={onClose}>
      {open ? <Got {...open} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function Got({ entry, src, acc: givenAcc, amount: given, day: givenDay, at, onClose }) {
  const { addGot, updateGot, deleteGot } = useStore();
  const today = dayKey(useNow());
  const [text, setText] = useState(() => String(entry?.amount ?? given ?? ''));
  const [note, setNote] = useState(entry?.note ?? '');
  const [day, setDay] = useState(entry?.day ?? givenDay ?? today);
  const [acc, setAcc] = useState(entry?.acc ?? givenAcc ?? null);
  const [back, setBack] = useState(entry ? !!entry.back : true);
  const amount = parseEuros(text, 0.01, 100000);
  const days = [...new Set([today, shiftDay(today, -1), entry?.day, givenDay])].filter(Boolean);

  const save = () => {
    if (!amount) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const next = { amount, day, note: note.trim() || undefined, acc: acc || undefined, back: back || undefined };
    if (entry) updateGot(entry?.id, next);
    else {
      const id = addGot({ ...next, src, at });
      showToast(`+${eur(amount)}${next.note ? ` from ${next.note}` : ''}`, { label: 'Undo', onPress: () => deleteGot(id) });
    }
    onClose();
  };
  const remove = () =>
    askDelete('Delete this one?', `${eur(entry?.amount)}${entry?.note ? ` from ${entry?.note}` : ''}`, 'Delete', () => {
      deleteGot(entry?.id);
      onClose();
    });

  return (
    <Frame title={entry ? 'Money received' : 'Received'} onClose={onClose}>
      <Card>
        <Text style={styles.label}>How much (€)</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="e.g. 12.50"
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          inputAccessoryViewID={KEYBOARD_DONE}
          autoFocus={!entry}
          selectTextOnFocus
          accessibilityLabel="How much, in euros"
          style={[ui.input, styles.value]}
        />
        <Text style={[styles.label, { marginTop: 16 }]}>From</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Who (optional)"
          placeholderTextColor={colors.muted}
          maxLength={40}
          returnKeyType="done"
          accessibilityLabel="Who it came from, optional"
          style={ui.input}
        />
        <View style={ui.chips}>
          {days.map((d) => (
            <Chip key={d} role="radio" on={day === d} label={dayName(d, today)} onPress={() => setDay(d)} />
          ))}
          <FromChip into acc={acc} onPick={setAcc} />
        </View>
      </Card>
      <Card>
        <Text style={styles.label}>What is it?</Text>
        <View style={ui.chips}>
          <Chip role="radio" on={back} label="Paying me back" onPress={() => setBack(true)} />
          <Chip role="radio" on={!back} label="Something else" onPress={() => setBack(false)} />
        </View>
        <Text style={[ui.small, { marginTop: 10 }]}>
          {back ? 'Your share of a dinner you paid for: this month has it to spend again.' : 'A gift, or something you sold: it goes into the account and leaves the budget alone.'}
        </Text>
      </Card>
      <Button label={entry ? 'Save' : 'Add it'} onPress={save} disabled={!amount} />
      {entry ? <Button label="Delete" outline color={colors.danger} onPress={remove} style={{ marginTop: 10 }} /> : null}
    </Frame>
  );
}
