import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { STAGES } from './alter';
import { alterArt, spark } from './alterArt';

const native = Platform.OS !== 'web';
const SHEET = '0 0 200 200';
const SMALL = 70; // under this many points, the finest lines are left out
const clampStage = (stage) => Math.max(0, Math.min(stage, STAGES.length - 1));

// ---------- The drawing ----------

/** One gradient of the drawing. The straight ones all go from top to bottom. */
function Gradient({ id, g }) {
  const stops = g.stops.map(([offset, color, opacity = 1]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />);
  const units = g.box ? 'objectBoundingBox' : 'userSpaceOnUse';
  return g.r ? (
    <RadialGradient id={id} gradientUnits={units} cx={g.cx ?? 0.5} cy={g.cy ?? 0.5} r={g.r}>
      {stops}
    </RadialGradient>
  ) : (
    <LinearGradient id={id} gradientUnits={units} x1={0} y1={g.y1} x2={0} y2={g.y2}>
      {stops}
    </LinearGradient>
  );
}

/** A list of shapes from alterArt, with the gradients they use. Locked: only the outline, in black. */
function Shapes({ art, list, id, small, locked }) {
  const shown = list.filter((p) => (locked ? p.sil : !(small && p.fine)));
  const used = locked ? [] : [...new Set(shown.filter((p) => p.f[0] === '$').map((p) => p.f.slice(1)))];
  return (
    <>
      {used.length ? (
        <Defs>
          {used.map((n) => (
            <Gradient key={n} id={`${id}${n}`} g={art.defs[n]} />
          ))}
        </Defs>
      ) : null}
      {shown.map((p, i) => (
        <Path
          key={i}
          d={p.d}
          fill={locked ? (p.f === 'none' ? 'none' : '#000000') : p.f[0] === '$' ? `url(#${id}${p.f.slice(1)})` : p.f}
          fillOpacity={locked ? 1 : p.o}
          stroke={locked && p.s ? '#000000' : p.s}
          strokeWidth={p.w}
          strokeOpacity={locked ? 1 : p.so}
          strokeDasharray={p.dash}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

/** What the face shows. Asleep at level 1, half awake at 2; from 3 on it follows the mood, and at 10 it always shines. */
function lookOf(lv, mood) {
  if (lv === 1) return 'asleep';
  if (mood === 'tired') return 'tired';
  if (lv === 2) return 'half';
  if (mood === 'fire') return 'fire';
  return mood === 'proud' || lv === 10 ? 'proud' : 'calm';
}

/** The open eyes and what shines around them. With `lids` they are shut instead: asleep, or in the middle of a blink. */
function Eyes({ art, lv, mood, id, small, lids }) {
  const look = lookOf(lv, mood);
  const { c, face, defs } = art;
  if (lids || look === 'asleep') return <Path d={face.lids} stroke={lv <= 2 ? c.light : c.pale} strokeWidth={small ? 2.8 : 1.8} strokeLinecap="round" fill="none" />;
  const gold = look === 'proud' || look === 'fire';
  const shape = gold ? 'bright' : look === 'calm' ? 'open' : 'half';
  // On the gold and orange ones, golden eyes would be lost: they go white-hot.
  const color = gold ? (lv >= 9 ? '#FFFBE8' : '#FFE08A') : look === 'tired' ? c.light : '#FFFFFF';
  return (
    <>
      {gold || look === 'calm' ? (
        <>
          <Defs>
            <Gradient id={`${id}eyeglow`} g={defs.eyeglow} />
          </Defs>
          {face.glow.map((d) => (
            <Path key={d} d={d} fill={`url(#${id}eyeglow)`} />
          ))}
        </>
      ) : null}
      {look === 'fire' ? <Path d={face.flame} fill={color} fillOpacity={0.85} /> : null}
      <Path d={(small ? face.small : face.eyes)[shape]} fill={color} />
      {look === 'tired' && !small ? <Path d={face.heavy} stroke={c.mid} strokeWidth={2.6} strokeLinecap="round" fill="none" /> : null}
    </>
  );
}

function Mouth({ art, lv, mood }) {
  const look = lookOf(lv, mood);
  const d = art.face.mouth[look === 'fire' || look === 'proud' ? 'proud' : look === 'tired' ? 'tired' : 'calm'];
  return <Path d={d} stroke={art.c.light} strokeWidth={1.1} strokeOpacity={0.6} strokeLinecap="round" fill="none" />;
}

/** The whole figure, still, for a 200 x 200 drawing: inside another Svg (the month card) or in AlterAvatar. */
export function AlterFigure({ stage = 0, mood = 'calm', locked = false, tag = '', small = false }) {
  const i = clampStage(stage);
  const art = alterArt(i);
  // Ids are per level (and `tag`), so two alters on one screen never share a gradient.
  const id = `${tag}a${i + 1}`;
  return (
    <>
      <Shapes art={art} list={[...art.orbit, ...art.wings, ...art.body]} id={id} small={small} locked={locked} />
      {locked ? null : (
        <>
          {small ? null : <Mouth art={art} lv={i + 1} mood={mood} />}
          <Eyes art={art} lv={i + 1} mood={mood} id={id} small={small} />
          {small ? null : art.sparks.map((group, n) => <Path key={n} d={group.map(spark).join(' ')} fill={art.c.light} />)}
        </>
      )}
    </>
  );
}

// ---------- Its life ----------

// Reduce Motion, asked once for every alter in the app.
let still = false;
let asked = false;
const listeners = new Set();
const setStill = (v) => {
  still = !!v;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  if (!asked) {
    asked = true;
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
  }
  return () => listeners.delete(l);
};
const useStill = () => useSyncExternalStore(subscribe, () => still, () => false);

const BLINK_MS = 11000;
// Two blinks in eleven seconds, the second one double: how shut the eyes are, from 0 to 1.
const BLINKS = { inputRange: [0, 0.3, 0.306, 0.316, 0.324, 0.78, 0.786, 0.794, 0.8, 0.812, 0.818, 0.826, 0.832, 1], outputRange: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0] };
// Each group of sparks goes up and fades, then starts again from below, unseen. At rest both show.
const DRIFTS = [
  { at: [0, 0.45, 0.46, 1], y: [0, -9, 9, 0], o: [0.95, 0, 0, 0.95] },
  { at: [0, 0.25, 0.26, 0.75, 1], y: [-4, -9, 9, 1, -4], o: [0.6, 0, 0, 1, 0.6] },
];

/**
 * The alter, one for each level (`stage` 0 to 9 is level 1 to 10). It breathes, blinks, opens its wings a little and
 * lets sparks go; the drawings stay still and the phone moves them, so React has nothing to do.
 * Locked alters (`locked`) are a plain black silhouette: no colour, no glow, no face.
 * With `label` it can be touched: a hop, a flash of light and a light tap back.
 */
export default function AlterAvatar({ stage = 0, size = 220, animated = true, mood = 'calm', locked = false, tag = '', label = '' }) {
  const i = clampStage(stage);
  const lv = i + 1;
  const art = alterArt(i);
  const id = `${tag}v${lv}`;
  const { c, orbit, wings, body, sparks } = art;
  const small = size < SMALL;
  const reduced = useStill();
  const alive = animated && !reduced;
  const [a] = useState(() => ({
    breathe: new Animated.Value(0),
    turn: new Animated.Value(0),
    blink: new Animated.Value(0),
    drift: new Animated.Value(0),
    hop: new Animated.Value(0),
    flash: new Animated.Value(0),
  }));

  useEffect(() => {
    if (!alive) return undefined;
    const sine = (toValue) => Animated.timing(a.breathe, { toValue, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: native });
    const round = (value, duration) => Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native });
    const loops = [Animated.sequence([sine(1), sine(0)]), round(a.turn, 140000), round(a.blink, BLINK_MS), round(a.drift, 6400)].map((x) => Animated.loop(x));
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
      // Back to the pose it is drawn in: never stopped half way through a blink.
      Object.values(a).forEach((v) => v.setValue(0));
    };
  }, [alive, a]);

  const touch = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const to = (value, toValue, duration, easing) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: native });
    a.flash.setValue(0);
    a.hop.setValue(0);
    Animated.sequence([to(a.flash, 1, 120, Easing.out(Easing.quad)), to(a.flash, 0, 620, Easing.out(Easing.quad))]).start();
    if (!reduced) Animated.sequence([to(a.hop, 1, 170, Easing.out(Easing.quad)), Animated.spring(a.hop, { toValue: 0, friction: 4, tension: 90, useNativeDriver: native })]).start();
  };

  const box = { width: size, height: size };
  const u = size / 200; // one unit of the drawing, in points
  const sheet = (children) => (
    <Svg width={size} height={size} viewBox={SHEET}>
      {children}
    </Svg>
  );
  // Every drawing that moves is a picture in memory, so each is only as big as it needs to be.
  const crop = (x, y, w, h, children) => (
    <Svg width={w * u} height={h * u} viewBox={`${x} ${y} ${w} ${h}`} style={{ position: 'absolute', left: x * u, top: y * u }}>
      {children}
    </Svg>
  );
  // A soft light has no edges to keep: a small picture, made four times bigger.
  const light = (name, g) => (
    <View style={{ width: size / 4, height: size / 4, marginLeft: (size * 3) / 8, marginTop: (size * 3) / 8, transform: [{ scale: 4 }] }}>
      <Svg width={size / 4} height={size / 4} viewBox={SHEET}>
        <Defs>
          <Gradient id={`${id}${name}`} g={{ cx: 100, cy: 100, r: 100, ...g }} />
        </Defs>
        <Circle cx={g.cx ?? 100} cy={g.cy ?? 100} r={g.r ?? 100} fill={`url(#${id}${name})`} />
      </Svg>
    </View>
  );
  if (small || locked) return <View style={box}>{sheet(<AlterFigure stage={i} mood={mood} locked={locked} tag={tag} small={small} />)}</View>;

  const go = (value, outputRange) => value.interpolate({ inputRange: [0, 1], outputRange });
  const shut = a.blink.interpolate(BLINKS);
  const blinks = lookOf(lv, mood) !== 'asleep';
  const view = (
    <Animated.View style={[box, { transform: [{ translateY: go(a.hop, [0, -size * 0.06]) }] }]}>
      {/* The glow behind it, stronger at every level. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: go(a.breathe, [0.6, 1]) }]}>
        {light('aura', { stops: [[0, c.base, 0.14 + 0.04 * lv], [0.6, c.dark, 0.08 + 0.025 * lv], [1, c.dark, 0]] })}
      </Animated.View>
      {orbit.length ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: go(a.turn, ['0deg', '360deg']) }] }]}>{sheet(<Shapes art={art} list={orbit} id={`${id}o`} />)}</Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: go(a.breathe, [1, 1.03]) }] }]}>
        {wings.length ? (
          // Seen from the front, wings that open get wider and a little lower.
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: go(a.breathe, [0.985, 1.03]) }, { scaleY: go(a.breathe, [1.01, 0.985]) }] }]}>
            {sheet(<Shapes art={art} list={wings} id={`${id}w`} />)}
          </Animated.View>
        ) : null}
        <View style={StyleSheet.absoluteFill}>
          {sheet(
            <>
              <Shapes art={art} list={body} id={`${id}b`} />
              <Mouth art={art} lv={lv} mood={mood} />
              {blinks ? null : <Eyes art={art} lv={lv} mood={mood} id={`${id}b`} />}
            </>
          )}
        </View>
        {blinks ? (
          <>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: go(shut, [1, 0]) }]}>{crop(...art.face.box, <Eyes art={art} lv={lv} mood={mood} id={`${id}e`} />)}</Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: shut }]}>{crop(...art.face.box, <Eyes art={art} lv={lv} mood={mood} lids />)}</Animated.View>
          </>
        ) : null}
      </Animated.View>
      {sparks.map((group, n) => {
        const { at, y, o } = DRIFTS[n];
        const drift = (outputRange) => a.drift.interpolate({ inputRange: at, outputRange });
        return (
          <Animated.View key={n} style={[StyleSheet.absoluteFill, { opacity: drift(o), transform: [{ translateY: drift(y.map((v) => v * u)) }] }]}>
            {group.map(([sx, sy, r]) => (
              <React.Fragment key={sx}>{crop(sx - r, sy - r, r * 2, r * 2, <Path d={spark([sx, sy, r])} fill={c.light} />)}</React.Fragment>
            ))}
          </Animated.View>
        );
      })}
      {label ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: a.flash, transform: [{ scale: go(a.flash, [0.7, 1.1]) }] }]} pointerEvents="none">
          {light('flash', { cy: 108, r: 90, stops: [[0, '#FFFFFF', 0.7], [0.35, c.light, 0.45], [1, c.base, 0]] })}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
  if (!label) return view;
  return (
    <Pressable onPress={touch} accessibilityRole="image" accessibilityLabel={label}>
      {view}
    </Pressable>
  );
}
