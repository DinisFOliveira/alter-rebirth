import React from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import AlterMinimal, { MinimalFigure } from './AlterMinimal';
import { Zzz } from './AlterSleep';
import AlterPicture, { PictureFigure } from './AlterPicture';
import { STAGES, stages } from './alter';
import { alterArt, spark } from './alterArt';
import { BLINKS, DRIFTS, go, lookOf, useLife } from './alterLife';
import { pictureOf } from './alterPictures';
import { alterStyle } from './alterStyle';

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

/** Lit from the bottom up to `part`, dark above it. For the star in the chest. */
export function HalfLit({ id, y1, y2, lit, dark, part }) {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={y1} x2={0} y2={y2}>
      <Stop offset={0} stopColor={lit} />
      <Stop offset={part} stopColor={lit} />
      <Stop offset={part} stopColor={dark} />
      <Stop offset={1} stopColor={dark} />
    </LinearGradient>
  );
}

/** A list of shapes from alterArt, with the gradients they use. Locked: only the outline, in black. `star`: see AlterAvatar. */
function Shapes({ art, list, id, small, locked, star }) {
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
      {star == null || star >= 1 ? null : (
        <Defs>
          <HalfLit id={`${id}star`} {...art.chest} part={star} />
        </Defs>
      )}
      {shown.map((p, i) => p.chest && star != null ? (
        <Path key={i} d={p.d} fill={star >= 1 ? art.chest.lit : `url(#${id}star)`} stroke={star >= 1 ? undefined : art.chest.edge} strokeWidth={1} strokeLinejoin="round" />
      ) : (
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

/** The whole figure, still, for a 200 x 200 drawing. */
function DrawnFigure({ stage = 0, mood = 'calm', locked = false, tag = '', small = false }) {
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

/** The alter in the style in use, still, for a 200 x 200 drawing: inside another Svg (the month card, the focus night). */
export function AlterFigure(props) {
  const style = alterStyle();
  const stage = clampStage(props.stage ?? 0);
  const pic = pictureOf(style, stage);
  if (pic) return <PictureFigure {...props} pic={pic} ink={stages(style)[stage].ink} shines={stages(style)[stage].shines} stage={stage} />;
  return style === 'minimal' ? <MinimalFigure {...props} stage={stage} /> : <DrawnFigure {...props} stage={stage} />;
}

/**
 * The alter, one for each level (`stage` 0 to 9 is level 1 to 10), in the style in use or in `look`. It breathes, blinks
 * and lets sparks go; the drawings stay still and the phone moves them, so React has nothing to do.
 * Locked alters (`locked`) are a plain black silhouette: no colour, no glow, no face.
 * With `label` it can be touched: a hop, a flash of light and a light tap back, and `onTouch`.
 * `round` is the size of the circle it can fill, where it is a portrait: only the pictures do that.
 * `star` is how much of today's plan is done, from 0 to 1: that much of the light in its chest is lit, in the drawn ones
 * (whole without it), and with all of it done a shadow's eye catches fire.
 */
export default function AlterAvatar({ stage = 0, size = 220, animated = true, mood = 'calm', locked = false, tag = '', label = '', onTouch, look, round = 0, star }) {
  const style = look ?? alterStyle();
  const i = clampStage(stage);
  const props = { stage: i, size, animated, mood, locked, tag, label, onTouch };
  const pic = pictureOf(style, i);
  if (pic) return <AlterPicture {...props} pic={pic} colors={stages(style)[i]} round={round} star={star} />;
  return style === 'minimal' ? <AlterMinimal {...props} star={star} /> : <AlterDrawn {...props} star={star} />;
}

/** The angels, drawn in shapes: it also opens its wings a little. */
function AlterDrawn({ stage: i, size, animated, mood, locked, tag, label, onTouch, star }) {
  const lv = i + 1;
  const art = alterArt(i);
  const id = `${tag}v${lv}`;
  const { c, orbit, wings, body, sparks } = art;
  const small = size < SMALL;
  const { a, touch } = useLife(animated && !small && !locked, mood === 'asleep', onTouch);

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
  if (small || locked) return <View style={box}>{sheet(<DrawnFigure stage={i} mood={mood} locked={locked} tag={tag} small={small} />)}</View>;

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
              <Shapes art={art} list={body} id={`${id}b`} star={star} />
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
      {(mood === 'asleep' ? [] : sparks).map((group, n) => {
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
      {mood === 'asleep' ? <Zzz drift={a.drift} size={size} color={c.light} /> : null}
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
