/**
 * Backups: every bit of your data in one JSON file you keep (Files, iCloud Drive, e-mail…).
 * File shape: { app: 'alter-rebirth', version: 1, exportedAt, state }.
 */
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { dayKey } from './dates';

const APP = 'alter-rebirth';

export const backupName = () => `alter-rebirth-${dayKey()}.json`;

/** A backup of a saved state, given as the text it is saved as. */
const wrap = (text) => `{"app":"${APP}","version":1,"exportedAt":"${new Date().toISOString()}","state":${text}}`;

export const makeBackup = (state) => wrap(JSON.stringify(state));

/** The saved state inside a backup, or an error message. */
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'This file is not a backup (it is not valid JSON).' };
  }
  const state = data?.app === APP ? data.state : null;
  if (!state || !Array.isArray(state.habits) || typeof state.completions !== 'object') {
    return { error: 'This file is not an Alter Rebirth backup.' };
  }
  return { state, exportedAt: data.exportedAt };
}

/** Opens the share sheet with the backup file (Save to Files, AirDrop, Mail…). It knows of itself, for the phone it is restored on. */
export const shareBackup = (state) => shareText(JSON.stringify({ ...state, lastBackupAt: Date.now() }));

/** The same, for a state that is still text because it may not open. */
export async function shareText(saved) {
  const text = wrap(saved);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupName();
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
  const file = new File(Paths.cache, backupName());
  file.create({ overwrite: true });
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your backup' });
  return true;
}

/** Erasing everything: the copies made to share or open a backup go too. */
export function forgetCopies() {
  if (Platform.OS === 'web') return;
  try {
    for (const f of Paths.cache.list()) if (f instanceof File && f.name.startsWith(APP) && f.name.endsWith('.json')) f.delete();
    const picked = new Directory(Paths.cache, 'DocumentPicker');
    if (picked.exists) picked.delete();
  } catch {
    // iOS clears this folder by itself too.
  }
}

/** Lets you pick a backup file; returns { state } or { error }, or null if you cancel. */
export async function pickBackup() {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return readBackup(text);
}
