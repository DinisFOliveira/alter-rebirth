import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Button, PageSheet } from './components';
import { POSES } from './photoDays';
import { keepPhoto } from './photos';
import { SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { showToast } from './toast';

const WAITS = [10, 3]; // seconds, to step back or with somebody else holding it
const SIZE = '1920x1080'; // a whole one is several times heavier and shows no more here

/** Takes one pose: the last photo of it lies over the camera, so you stand where you stood. `pose` null keeps it closed. */
export default function PhotoCamera({ pose, onClose, ...rest }) {
  return (
    <PageSheet visible={!!pose} onClose={onClose} color="#000000">
      {pose ? <Taking first={pose} onClose={onClose} {...rest} /> : null}
    </PageSheet>
  );
}

function Taking({ first, photos, today, demo, onClose, onKept }) {
  const { photoTaken } = useStore();
  const { width: screen, height: tall } = useWindowDimensions();
  const [permission, ask] = useCameraPermissions();
  const [pose, setPose] = useState(first);
  const [facing, setFacing] = useState('front');
  const [wait, setWait] = useState(WAITS[0]);
  const [left, setLeft] = useState(null); // seconds until it takes it
  const [ghost, setGhost] = useState(true);
  const [size, setSize] = useState(undefined);
  const [taken, setTaken] = useState(null); // the picture waiting for an answer
  const [failed, setFailed] = useState(false);
  const camera = useRef(null);
  const last = photos.findLast((p) => p.pose === pose && p.day < today);
  const width = Math.min(screen, 560, (tall - 330) * 0.75);
  const frame = { width, height: (width * 4) / 3 };

  useEffect(() => {
    if (left == null) return undefined;
    const shoot = async () => {
      try {
        const picture = await camera.current.takePictureAsync({ quality: 0.7 });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setTaken(picture.uri);
      } catch {
        showToast('That didn’t work. Try again');
      }
      setLeft(null);
    };
    const t = setTimeout(() => {
      if (left <= 1) return shoot();
      Haptics.selectionAsync().catch(() => {});
      setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [left]);

  const ready = async () => {
    const sizes = await camera.current?.getAvailablePictureSizesAsync().catch(() => []);
    if (sizes?.includes(SIZE)) setSize(SIZE);
  };
  const keep = async () => {
    try {
      await keepPhoto(demo, today, pose, taken);
    } catch {
      return showToast('It could not be saved');
    }
    photoTaken(today);
    // On to the next one you haven't taken today, until there is none.
    const kept = [...photos.filter((p) => p.day === today).map((p) => p.pose), pose];
    const mine = POSES.map((p) => p.key).filter((key) => key !== 'face' || photos.some((p) => p.pose === key));
    const then = mine.find((key) => !kept.includes(key));
    setTaken(null);
    if (then) setPose(then);
    else onKept(pose);
  };

  const title = <SheetTitle onClose={onClose} color="#000000">{POSES.find((p) => p.key === pose).label}</SheetTitle>;
  if (!permission?.granted || failed) {
    const blocked = permission && permission.canAskAgain === false;
    return (
      <View style={styles.page}>
        {title}
        <View style={styles.panel}>
          {permission ? (
            <>
              <Ionicons name="camera" size={40} color={colors.accentText} />
              <Text style={styles.text}>{failed ? 'The camera could not start.' : blocked ? 'The camera is off for this app. It turns on in Settings.' : 'For photos that stay on this phone.'}</Text>
              {failed ? null : <Button label={blocked ? 'Open Settings' : 'Allow the camera'} onPress={() => (blocked ? Linking.openSettings().catch(() => {}) : ask())} style={{ alignSelf: 'stretch' }} />}
            </>
          ) : (
            <ActivityIndicator color={colors.muted} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {title}
      <View style={[styles.frame, frame]}>
        {taken ? (
          <Image source={{ uri: taken }} style={frame} contentFit="cover" />
        ) : (
          <>
            <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} pictureSize={size} onCameraReady={ready} onMountError={() => setFailed(true)} animateShutter={false} />
            {last && ghost ? <Image source={{ uri: last.uri }} style={[StyleSheet.absoluteFill, styles.ghost, facing === 'front' && styles.mirror]} contentFit="cover" pointerEvents="none" /> : null}
            {left != null ? (
              <View style={styles.count} pointerEvents="none" accessibilityLiveRegion="assertive">
                <Text style={styles.countText}>{left}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
      {taken ? (
        <View style={styles.answer}>
          <Button label="Again" outline color={colors.muted} onPress={() => setTaken(null)} style={{ flex: 1 }} />
          <Button label="Keep it" onPress={keep} style={{ flex: 1 }} />
        </View>
      ) : (
        <>
          <View style={styles.poses} accessibilityRole="radiogroup">
            {POSES.map((p) => (
              <Pressable key={p.key} onPress={() => setPose(p.key)} disabled={left != null} accessibilityRole="radio" aria-checked={p.key === pose} style={styles.pose}>
                <Text style={[styles.poseText, p.key === pose && { color: colors.gold }]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.controls}>
            <Tool icon="timer-outline" label={`${wait} s`} spoken={`Timer, ${wait} seconds`} onPress={() => setWait(WAITS[(WAITS.indexOf(wait) + 1) % WAITS.length])} />
            <Pressable
              onPress={() => setLeft(left == null ? wait : null)}
              accessibilityRole="button"
              accessibilityLabel={left == null ? `Take it in ${wait} seconds` : 'Stop'}
              style={({ pressed }) => [styles.shutter, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.shutterIn, left != null && styles.stop]} />
            </Pressable>
            <Tool icon="camera-reverse-outline" label="Flip" spoken="Turn the camera around" onPress={() => setFacing(facing === 'front' ? 'back' : 'front')} />
          </View>
          {last ? (
            <Pressable onPress={() => setGhost(!ghost)} accessibilityRole="switch" aria-checked={ghost} accessibilityLabel="Show the last one over it" style={styles.last}>
              <Ionicons name={ghost ? 'eye' : 'eye-off'} size={18} color={colors.muted} />
              <Text style={styles.lastText}>Last one over it</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

function Tool({ icon, label, spoken, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={({ pressed }) => [styles.tool, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={26} color="#FFFFFF" />
      <Text style={styles.toolText}>{label}</Text>
    </Pressable>
  );
}

const styles = accentStyles(() => ({
  page: { flex: 1, backgroundColor: '#000000', alignItems: 'stretch' },
  panel: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  text: { color: colors.muted, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  frame: { alignSelf: 'center', overflow: 'hidden', backgroundColor: '#101018', borderRadius: 14 },
  ghost: { opacity: 0.32 },
  mirror: { transform: [{ scaleX: -1 }] },
  count: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#FFFFFF', fontSize: 120, fontWeight: '800', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 16 },
  poses: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 6 },
  pose: { minHeight: MIN_TAP, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  poseText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', marginTop: 4 },
  tool: { width: 72, minHeight: MIN_TAP + 8, alignItems: 'center', justifyContent: 'center', gap: 2 },
  toolText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF' },
  stop: { width: 28, height: 28, borderRadius: 6, backgroundColor: colors.danger },
  last: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: MIN_TAP, marginTop: 4 },
  lastText: { color: colors.muted, fontSize: 15 },
  answer: { flexDirection: 'row', gap: 10, padding: 20 },
}));
