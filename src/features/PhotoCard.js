import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { Button, Segments, showActions } from './components';
import { dayKey } from './dates';
import { isYou } from './moneyLock';
import { useNow } from './now';
import PhotoCamera from './PhotoCamera';
import { apart, comparePose, nextPose, POSES, weightAround } from './photoDays';
import { deletePhoto, usePhotos } from './photos';
import { PHONE } from './phone';
import { shortDate } from './plan';
import { fmtKg } from './planUi';
import Scrub from './Scrub';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';
import { showToast } from './toast';

const SHAPE = 4 / 3; // as tall as wide, times this
const labelOf = (pose) => POSES.find((p) => p.key === pose).label;

/**
 * On the page of the habit Progress photo: the last one over an older one, a finger wiping between them. They stay out of
 * focus until you say it is you, and go back to it when you leave the app.
 */
export default function PhotoCard({ width }) {
  const { state } = useStore();
  const today = dayKey(useNow());
  const demo = state.demo ? today : null;
  const photos = usePhotos(demo);
  const [shown, setShown] = useState(false);
  const [here, setHere] = useState(true); // false while the phone shows its open apps, or something over this one
  const [asked, setAsked] = useState(null); // the pose you picked
  const [older, setOlder] = useState({}); // { pose: name } the one you picked to compare with
  const [taking, setTaking] = useState(null); // the pose the camera is open for
  const next = nextPose(photos, today);

  useEffect(() => {
    const away = AppState.addEventListener('change', (now) => {
      setHere(now === 'active');
      if (now === 'background') setShown(false);
    });
    return () => away.remove();
  }, []);

  const poses = POSES.filter((p) => photos.some((x) => x.pose === p.key));
  const pose = poses.some((p) => p.key === asked) ? asked : poses[0]?.key;
  const pair = pose ? comparePose(photos, pose, older[pose]) : null;
  const show = async () => {
    if (await isYou('See your photos').catch(() => false)) setShown(true);
  };
  const hold = (photo) => {
    Haptics.selectionAsync().catch(() => {});
    showActions(`${labelOf(photo.pose)}, ${shortDate(photo.day)}`, [
      ...(Platform.OS === 'web' || demo ? [] : [{ label: 'Share', onPress: () => Sharing.shareAsync(photo.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' }).catch(() => {}) }]),
      {
        label: 'Delete',
        destructive: true,
        onPress: () => {
          deletePhoto(demo, photo.name);
          showToast('Photo deleted');
        },
      },
    ]);
  };

  const comparison = pair ? (
    <>
      {poses.length > 1 ? <Segments options={poses.map((p) => [p.key, p.label])} value={pose} onChange={setAsked} /> : null}
      {shown && here ? (
        <>
          <Wipe key={`${pair.before?.name} ${pair.after.name}`} pair={pair} width={width} />
          <Dates pair={pair} weights={state.body.weights} />
          {pair.others.length > 1 ? <Strip pair={pair} onPick={(name) => setOlder({ ...older, [pose]: name })} onHold={hold} /> : <Lone pair={pair} onHold={hold} />}
        </>
      ) : (
        <Pressable onPress={show} accessibilityRole="button" accessibilityLabel="Show your photos" style={({ pressed }) => [styles.frame, { width, height: width * SHAPE }, pressed && { opacity: 0.8 }]}>
          <Image source={{ uri: pair.after.uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={Platform.OS === 'ios' ? 60 : 24} />
          <View style={styles.cover}>
            <Ionicons name="eye" size={30} color="#FFFFFF" />
            <Text style={styles.coverText}>Show</Text>
          </View>
        </Pressable>
      )}
      <Button label={next ? (photos.some((p) => p.day === today) ? `Take the next: ${labelOf(next).toLowerCase()}` : 'Take today’s') : 'Take one again'} onPress={() => setTaking(next ?? pose)} style={{ marginTop: 14 }} />
    </>
  ) : (
    <>
      <Button label="Take the first" onPress={() => setTaking('front')} />
      <Text style={styles.private}>Only on this {PHONE}. No backup file has them.</Text>
    </>
  );

  // The camera has one place whatever is over it: keeping the first photo must not start it over.
  return (
    <View style={styles.block}>
      {comparison}
      <PhotoCamera
        pose={taking}
        photos={photos}
        today={today}
        demo={demo}
        onClose={() => setTaking(null)}
        onKept={(kept) => {
          setShown(true);
          setAsked(kept);
          setTaking(null);
        }}
      />
    </View>
  );
}

/** The older photo on the left of the line, the last one on its right. */
function Wipe({ pair: { before, after }, width }) {
  const [at, setAt] = useState(0.5);
  const height = width * SHAPE;
  const size = { width, height };
  if (!before) return <Image source={{ uri: after.uri }} style={[styles.frame, size]} contentFit="cover" accessibilityLabel={`${labelOf(after.pose)}, ${shortDate(after.day)}`} />;
  const move = (n) => setAt(Math.max(0, Math.min(1, n)));
  return (
    <Scrub now onAt={move}>
      <View
        style={[styles.frame, size]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${labelOf(after.pose)}: ${shortDate(before.day)} on the left, ${shortDate(after.day)} on the right`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => move(at + (actionName === 'increment' ? 0.25 : -0.25))}
      >
        <Image source={{ uri: after.uri }} style={size} contentFit="cover" />
        <View style={[styles.left, { width: at * width, height }]}>
          <Image source={{ uri: before.uri }} style={size} contentFit="cover" />
        </View>
        <View pointerEvents="none" style={[styles.wire, { left: at * width - 1 }]}>
          <View style={styles.knob}>
            <Ionicons name="code-outline" size={20} color="#0B0B12" />
          </View>
        </View>
      </View>
    </Scrub>
  );
}

function Dates({ pair: { before, after }, weights }) {
  const said = (photo) => {
    const kg = weightAround(weights, photo.day);
    return kg == null ? '' : `${fmtKg(kg)} kg`;
  };
  if (!before) return <Text style={[styles.date, { marginTop: 10 }]}>{shortDate(after.day)}{said(after) ? <Text style={styles.kg}> · {said(after)}</Text> : null}</Text>;
  return (
    <View style={styles.dates}>
      <View style={{ flex: 1 }}>
        <Text style={styles.date}>{shortDate(before.day)}</Text>
        <Text style={styles.kg}>{said(before)}</Text>
      </View>
      <Text style={styles.kg}>{apart(before.day, after.day)}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        <Text style={styles.date}>{shortDate(after.day)}</Text>
        <Text style={styles.kg}>{said(after)}</Text>
      </View>
    </View>
  );
}

/** Every photo of the pose, to pick the older one. On the newest ones when it opens, and when there is a new one. */
function Strip({ pair: { before, after, others }, onPick, onHold }) {
  const list = useRef(null);
  return (
    <ScrollView ref={list} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.thumbs}>
      {[...others, after].map((p) => {
        const on = p === before || p === after;
        return (
          <Pressable
            key={p.name}
            onPress={p === after ? undefined : () => onPick(p.name)}
            onLongPress={() => onHold(p)}
            delayLongPress={350}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={shortDate(p.day)}
            accessibilityHint={p === after ? 'Hold to delete it' : 'Compares with it. Hold to delete it'}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <Image source={{ uri: p.uri }} style={[styles.thumb, on && styles.thumbOn]} contentFit="cover" />
            <Text style={[styles.thumbDate, on && { color: colors.text }]}>{shortDate(p.day)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** With one or two there is nothing to pick, only something to take back. */
function Lone({ pair: { before, after }, onHold }) {
  return (
    <View style={styles.lone}>
      {[before, after].filter(Boolean).map((p) => (
        <Pressable key={p.name} onPress={() => onHold(p)} accessibilityRole="button" accessibilityLabel={`More about ${shortDate(p.day)}`} style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}>
          <Ionicons name="ellipsis-horizontal-circle-outline" size={22} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = accentStyles(() => ({
  block: { marginTop: 18 },
  private: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 10 },
  frame: { borderRadius: 18, overflow: 'hidden', backgroundColor: colors.cardAlt },
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(11,11,18,0.45)' },
  coverText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  left: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  wire: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  knob: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dates: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 10 },
  date: { color: colors.text, fontSize: 16, fontWeight: '700' },
  kg: { color: colors.muted, fontSize: 15, fontWeight: '400', fontVariant: ['tabular-nums'] },
  strip: { marginHorizontal: -20, marginTop: 14 },
  thumbs: { gap: 10, paddingHorizontal: 20 },
  thumb: { width: 60, height: 80, borderRadius: 10, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.cardAlt },
  thumbOn: { borderColor: colors.accent },
  thumbDate: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },
  lone: { flexDirection: 'row', justifyContent: 'space-between' },
  more: { width: MIN_TAP, height: MIN_TAP, justifyContent: 'center' },
}));
