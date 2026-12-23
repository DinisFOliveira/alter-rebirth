/**
 * The sound when a habit is ticked (originals, made for this app). Quiet with the iPhone on silent, and
 * it plays over your music without stopping it. Kept in prefs.tickSound: a key of SOUNDS, or 'off'.
 */
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const SOUNDS = {
  marimba: require('../../assets/sounds/marimba.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  pop: require('../../assets/sounds/pop.wav'),
  bell: require('../../assets/sounds/bell.wav'),
};
export const SOUND_CHOICES = [
  { key: 'marimba', label: 'Marimba' },
  { key: 'chime', label: 'Chime' },
  { key: 'pop', label: 'Pop' },
  { key: 'bell', label: 'Bell' },
  { key: 'off', label: 'Off' },
];

export const soundOf = (state) => state.prefs?.tickSound || 'marimba';

// One player for each sound, made the first time it is needed and kept while the app is open.
const players = new Map();
let mode = null;

/** Gets a sound ready, so the first tick isn't late. Never throws: a tick matters more than its sound. */
export async function prepareSound(key) {
  if (!SOUNDS[key]) return null;
  try {
    mode ??= setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    await mode;
    if (!players.has(key)) players.set(key, createAudioPlayer(SOUNDS[key]));
    return players.get(key);
  } catch {
    return null;
  }
}

export async function playSound(key) {
  const player = await prepareSound(key);
  try {
    if (!player) return;
    // Two ticks in a row: the second one starts it again.
    if (player.currentTime > 0) await player.seekTo(0);
    player.play();
  } catch {
    // No sound this time.
  }
}
