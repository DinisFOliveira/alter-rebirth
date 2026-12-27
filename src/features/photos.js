/**
 * Where progress photos live: a folder of the app on this phone, and nowhere else. They aren't in the state, so no backup
 * file, leaderboard or widget ever has them (the phone's own backup does). Made-up data has drawings, kept only in memory.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { photoName, photosIn, replaced } from './photoDays';
import { demoPhotos } from './photosDemo';

const WEB = Platform.OS === 'web';
const folder = () => new Directory(Paths.document, 'progress');
const NONE = [];
const WIDE = 1200; // as it comes from the camera a photo is ten times heavier and shows no more here

let mine = null; // [{ name, day, pose, uri }], once read
let made = null; // the same, for made-up data
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const withUris = (uris) => photosIn([...uris.keys()]).map((p) => ({ ...p, uri: uris.get(p.name) }));
function read() {
  if (WEB) return NONE;
  try {
    const dir = folder();
    return dir.exists ? withUris(new Map(dir.list().map((f) => [f.name, f.uri]))) : NONE;
  } catch {
    return NONE;
  }
}

/** Your photos, the oldest first. `demo`: the made-up ones, up to that day. */
export function usePhotos(demo) {
  return useSyncExternalStore(
    subscribe,
    () => (demo ? (made ??= demoPhotos(demo)) : (mine ??= read())),
    () => NONE
  );
}

/** The camera's own copy of a picture, which would stay in the phone's temporary files. */
export function dropTaken(uri) {
  if (!uri || WEB) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The phone empties them by itself in time.
  }
}

async function smaller(uri) {
  try {
    const picture = await ImageManipulator.manipulate(uri).resize({ width: WIDE }).renderAsync();
    return (await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
  } catch {
    return uri;
  }
}

/** Keeps the picture at `uri` as the one of that day and pose; one already there goes. */
export async function keepPhoto(demo, day, pose, uri) {
  const name = photoName(day, pose, Date.now());
  const small = WEB ? uri : await smaller(uri);
  if (demo || WEB) {
    const now = (demo ? made : mine) ?? NONE;
    const uris = new Map(now.map((p) => [p.name, p.uri]));
    for (const old of replaced([...uris.keys()], day, pose)) uris.delete(old);
    const next = withUris(uris.set(name, small));
    if (demo) made = next;
    else mine = next;
    return emit();
  }
  const dir = folder();
  dir.create({ intermediates: true, idempotent: true });
  const before = replaced(dir.list().map((f) => f.name), day, pose);
  await new File(small).move(new File(dir, name));
  // Only once the new one is there.
  for (const old of before) new File(dir, old).delete();
  mine = read();
  emit();
}

export function deletePhoto(demo, name) {
  if (demo || WEB) {
    if (demo) made = made.filter((p) => p.name !== name);
    else mine = mine.filter((p) => p.name !== name);
    return emit();
  }
  new File(folder(), name).delete();
  mine = read();
  emit();
}

/** Erasing everything takes them too. */
export function forgetPhotos() {
  mine = NONE;
  try {
    if (!WEB && folder().exists) folder().delete();
  } catch {
    // Nothing was kept.
  }
  emit();
}
