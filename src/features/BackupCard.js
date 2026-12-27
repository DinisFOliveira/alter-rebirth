import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Card } from './components';
import { pickBackup, shareBackup } from './backup';
import { useStore } from './store';
import { colors } from './theme';

const DAY = 24 * 60 * 60 * 1000;

/** Over two weeks since the last backup (or never)? */
const isStale = (ts) => !ts || Date.now() - ts > 14 * DAY;
/** Is there something to lose, and no recent copy of it? Not in the first days. */
export const wantsBackup = (state) => isStale(state.lastBackupAt) && Object.keys(state.completions).length > 3;

const notify = (title, text) => (Platform.OS === 'web' ? window.alert(`${title}\n\n${text}`) : Alert.alert(title, text));

function age(ts) {
  if (!ts) return null;
  const days = Math.floor((Date.now() - ts) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** Picks a backup file and, once you confirm, replaces everything with it. */
export function useRestore() {
  const { state, restoreBackup } = useStore();
  const restore = (saved) => {
    try {
      restoreBackup(saved);
    } catch {
      return notify('This backup is damaged', 'Nothing changed: your data is as it was.');
    }
    // The wrong file is easy to pick, and it replaces everything.
    return Alert.alert('Backup restored', 'Not the one you wanted? You can still go back to what you had.', [
      { text: 'Undo', onPress: () => restoreBackup(state) },
      { text: 'OK', style: 'cancel' },
    ]);
  };
  return async () => {
    let picked;
    try {
      picked = await pickBackup();
    } catch (e) {
      notify('Could not open the file', String(e?.message || e));
      return;
    }
    if (!picked) return;
    if (picked.error) {
      notify('Not a backup', picked.error);
      return;
    }
    const when = picked.exportedAt ? new Date(picked.exportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'an unknown date';
    const text = `Everything in the app now will be replaced by the backup from ${when}.`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Restore this backup?\n\n${text}`)) restore(picked.state);
      return;
    }
    Alert.alert('Restore this backup?', text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restore', style: 'destructive', onPress: () => restore(picked.state) },
    ]);
  };
}

/** Save everything to a file you keep, and bring it back on a new phone. */
export default function BackupCard() {
  const { state, markBackedUp } = useStore();
  const restore = useRestore();
  const [busy, setBusy] = useState(false);
  const last = age(state.lastBackupAt);
  const stale = wantsBackup(state);

  const save = async () => {
    setBusy(true);
    try {
      await shareBackup(state);
      markBackedUp();
    } catch (e) {
      notify('Backup failed', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Text style={styles.title}>Backup</Text>
      <Text style={[styles.last, stale && { color: colors.fire }]}>
        {last ? `Last backup: ${last}` : 'No backup yet'}
        {stale ? ' · worth saving one' : ''}
      </Text>
      <View style={styles.row}>
        <Button label={busy ? 'Saving…' : 'Save a backup'} onPress={save} disabled={busy} style={{ flex: 1 }} />
        <Button label="Restore" outline color={colors.accentText} onPress={restore} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  last: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 10 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
