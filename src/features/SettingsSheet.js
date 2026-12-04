import React, { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import BackupCard from './BackupCard';
import { Button, Card, IconButton, KeyboardDoneBar } from './components';
import PlanFields from './PlanFields';
import RemindersCard from './RemindersCard';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** Everything you set once: the Alter's name, the plan, meals, Today, reminders and your data. */
export default function SettingsSheet({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? <SettingsBody onClose={onClose} /> : null}
    </Modal>
  );
}

/** Confirm on the phone, confirm() in the browser (where Alert does nothing). */
function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${text}`)) onOk();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

function SettingsBody({ onClose }) {
  const { state, setAlterName, setPref, deleteMeal, resetAll } = useStore();
  const [name, setName] = useState(null); // draft while typing
  const meals = state.meals || [];

  const saveName = () => {
    const n = (name ?? '').trim().slice(0, 24);
    if (n) setAlterName(n);
    setName(null);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle} accessibilityRole="header">
          Settings
        </Text>
        <Pressable onPress={onClose} style={[styles.headerSide, styles.done]} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.section}>YOUR ALTER</Text>
        <Card>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name ?? state.alterName}
            onChangeText={setName}
            onBlur={saveName}
            onSubmitEditing={saveName}
            returnKeyType="done"
            maxLength={24}
            placeholder="e.g. Phoenix"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Your alter's name"
            style={styles.input}
          />
        </Card>

        <Text style={styles.section}>TODAY</Text>
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Core habits only</Text>
              <Text style={styles.small}>Hide the other habits on Today, so only what decides the day is left.</Text>
            </View>
            <Switch
              value={!!state.prefs?.coreOnly}
              onValueChange={(v) => setPref('coreOnly', v)}
              trackColor={{ true: colors.accent }}
              accessibilityLabel="Core habits only"
            />
          </View>
        </Card>

        <Text style={styles.section}>FAVOURITE MEALS</Text>
        <Card>
          {meals.length ? (
            meals.map((m) => (
              <View key={m.id} style={styles.mealRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mealName}>{m.name}</Text>
                  <Text style={styles.small}>
                    {m.kcal} kcal · {m.protein} g protein
                  </Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  label={`Delete ${m.name}`}
                  onPress={() => ask('Delete this meal?', `"${m.name}" is removed from your favourites.`, 'Delete', () => deleteMeal(m.id))}
                />
              </View>
            ))
          ) : (
            <Text style={styles.small}>None yet. Save one from the plan card on Today with ＋ Meal.</Text>
          )}
        </Card>

        <Text style={styles.section}>YEAR PLAN · STARTING POINT</Text>
        <Card>
          <PlanFields />
        </Card>

        <Text style={styles.section}>REMINDERS</Text>
        <RemindersCard />

        <Text style={styles.section}>YOUR DATA</Text>
        <BackupCard />
        <Button
          label="Erase all data"
          outline
          color={colors.danger}
          onPress={() =>
            ask(
              'Erase everything?',
              'All habits, logs, workouts, timers, reviews and XP will be deleted. This cannot be undone.',
              'Erase',
              () => {
                resetAll();
                onClose();
              }
            )
          }
          style={{ marginTop: 10 }}
        />
      </ScrollView>
      <KeyboardDoneBar />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerSide: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  done: { alignItems: 'flex-end' },
  doneText: { color: colors.accentText, fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 48 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 8 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  input: { backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 12, padding: 12, fontSize: 16, marginTop: 8, minHeight: MIN_TAP },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mealRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  mealName: { color: colors.text, fontSize: 15, fontWeight: '600' },
});
