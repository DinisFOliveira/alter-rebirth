import React, { memo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AlterFigure } from './AlterAvatar';
import { spark } from './alterArt';
import { drawnTo } from './focusRules';
import { starsPath } from './gardenArt';
import { useSlowClock, wave } from './slowClock';

const dot = ([x, y], r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const sizeOf = (i) => 1.25 + ((i * 7) % 3) * 0.4;

/**
 * A figure of stars in a box of `size` with its corner at (x, y), drawn as far as `share`. `hint` shows the stars still
 * to come as faint dots; `bold` thickens it for tiny sizes. Everything is five paths at most.
 */
export function Stars({ figure, share = 1, x = 0, y = 0, size, hint = false, bold = 1, opacity = 1 }) {
  const { path, lit } = drawnTo(figure, share);
  const on = figure.stars.map((s, i) => [s, i]).filter(([, i]) => lit[i]);
  const off = figure.stars.filter((_, i) => !lit[i]);
  return (
    <G transform={`translate(${x} ${y}) scale(${size / 100})`} opacity={opacity}>
      {path ? <Path d={path} stroke={figure.color} strokeOpacity={0.22} strokeWidth={3.4 * bold} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      {path ? <Path d={path} stroke={figure.color} strokeOpacity={0.85} strokeWidth={0.7 * bold} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      {hint && off.length ? <Path d={off.map((s) => dot(s, 1)).join('')} fill="#FFFFFF" fillOpacity={0.38} /> : null}
      <Path d={on.map(([s, i]) => dot(s, sizeOf(i) * (bold > 1 ? 3.2 : 2.2))).join('')} fill={figure.color} fillOpacity={0.24} />
      <Path d={on.map(([s, i]) => (bold > 1 ? dot(s, sizeOf(i) * bold * 0.72) : i % 3 ? dot(s, sizeOf(i)) : spark([...s, 5.4]))).join('')} fill="#FFFFFF" />
    </G>
  );
}

/** Where the lake starts, as a share of the height. */
const SHORE = 0.6;

/** The still part of the scene: a night over a lake between hills, and your alter on the shore. It never changes while the timer runs. */
const Night = memo(function Night({ width, height, stage, tag }) {
  const shore = height * SHORE;
  const w = (n) => (n * width).toFixed(1);
  const s = (n) => (shore + n * height).toFixed(1);
  const alter = Math.min(92, height * 0.13);
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`${tag}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#070A1E" />
          <Stop offset="0.55" stopColor="#141B4A" />
          <Stop offset="1" stopColor="#3C4391" />
        </LinearGradient>
        <LinearGradient id={`${tag}lake`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2C3479" />
          <Stop offset="0.35" stopColor="#151B45" />
          <Stop offset="1" stopColor="#0B0B12" />
        </LinearGradient>
        <RadialGradient id={`${tag}way`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#8E9BFF" stopOpacity={0.2} />
          <Stop offset="1" stopColor="#8E9BFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={shore + 1} fill={`url(#${tag}sky)`} />
      <G transform={`rotate(-32 ${w(0.5)} ${s(-0.34)})`}>
        <Ellipse cx={w(0.5)} cy={s(-0.34)} rx={w(0.85)} ry={height * 0.13} fill={`url(#${tag}way)`} />
      </G>
      <Path d={starsPath(width, shore * 0.95, 0) + starsPath(width, shore * 0.8, 2)} fill="#FFFFFF" fillOpacity={0.35} />
      <Path d={starsPath(width, shore * 0.7, 1)} fill="#FFFFFF" fillOpacity={0.55} />
      {/* Far hills, and the same hills upside down in the water. */}
      <Path d={`M0 ${s(-0.05)}Q${w(0.12)} ${s(-0.1)} ${w(0.27)} ${s(-0.045)}T${w(0.55)} ${s(-0.03)}T${w(0.8)} ${s(-0.06)}T${width} ${s(-0.05)}V${s(0)}H0Z`} fill="#262E72" />
      <Path d={`M0 ${s(-0.02)}Q${w(0.2)} ${s(-0.035)} ${w(0.4)} ${s(-0.008)}T${w(0.75)} ${s(-0.015)}T${width} ${s(-0.03)}V${s(0)}H0Z`} fill="#1A2158" />
      <Rect y={shore} width={width} height={height - shore} fill={`url(#${tag}lake)`} />
      <Path d={`M0 ${s(0)}H${width}V${s(0.022)}Q${w(0.8)} ${s(0.012)} ${w(0.6)} ${s(0.006)}T${w(0.3)} ${s(0.014)}T0 ${s(0.026)}Z`} fill="#141A48" fillOpacity={0.7} />
      <Path
        d={[[0.34, 0.03, 0.2], [0.55, 0.045, 0.14], [0.4, 0.062, 0.09], [0.66, 0.026, 0.1], [0.47, 0.085, 0.16], [0.72, 0.07, 0.07]].map(([x, y, l]) => `M${w(x)} ${s(y)}h${w(l)}`).join('')}
        stroke="#A9B6FF"
        strokeOpacity={0.2}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      {/* The near shore, where you watch from. */}
      <G transform={`translate(${w(0.035)} ${(shore + height * 0.05 - alter).toFixed(1)}) scale(${(alter / 200).toFixed(3)})`}>
        <AlterFigure stage={stage} tag={`${tag}alter`} small />
      </G>
      <Path d={`M0 ${s(0.035)}Q${w(0.14)} ${s(0.03)} ${w(0.25)} ${s(0.055)}Q${w(0.33)} ${s(0.072)} ${w(0.46)} ${s(0.076)}Q${w(0.3)} ${s(0.1)} ${w(0.2)} ${s(0.13)}Q${w(0.1)} ${s(0.16)} 0 ${s(0.17)}Z`} fill="#0A0E2C" />
      <Path d={`M0 ${s(0.035)}Q${w(0.14)} ${s(0.03)} ${w(0.25)} ${s(0.055)}Q${w(0.33)} ${s(0.072)} ${w(0.46)} ${s(0.076)}`} stroke="#5B6BC4" strokeOpacity={0.4} strokeWidth={1.2} fill="none" />
    </Svg>
  );
});

// Small stars that twinkle, each at its own moment: [x, y] as shares of the sky, and the size.
const TWINKLES = [[0.12, 0.12, 3], [0.86, 0.09, 2.5], [0.93, 0.44, 3], [0.06, 0.5, 2.5], [0.3, 0.05, 2], [0.7, 0.72, 2.5]];

/** Where the figure goes in a scene this big. */
export function figureBox(width, height) {
  const size = Math.min(width - 84, height * SHORE * 0.74, 320);
  return { size, x: (width - size) / 2, y: Math.max(18, (height * SHORE * 0.92 - size) / 2) };
}

/**
 * The night while you focus: the block's figure joins up star by star, as far as `share`. React draws it again only
 * when `share` moves on; the glow at the tip and the twinkling run on the phone by themselves.
 */
export default function FocusScene({ figure, share = 0, running = false, width, height, stage = 0, tag = 'focus' }) {
  const clock = useSlowClock(6000, running);
  const box = figureBox(width, height);
  const { pen } = figure ? drawnTo(figure, share) : { pen: [0, 0] };
  if (!(width > 0 && height > 0)) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Night width={width} height={height} stage={stage} tag={tag} />
      {TWINKLES.map(([x, y, r], i) => (
        <Animated.View
          key={i}
          style={[styles.twinkle, { left: x * width, top: y * height * SHORE, width: r, height: r, borderRadius: r, opacity: wave(clock, 0.15, 1, i % 2 ? 1 : 2, i / 6) }]}
        />
      ))}
      {figure ? (
        <View style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            {share >= 1 ? (
              <>
                <Defs>
                  <RadialGradient id={`${tag}done`} cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={figure.color} stopOpacity={0.26} />
                    <Stop offset="1" stopColor={figure.color} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={width / 2} cy={box.y + box.size / 2} r={box.size * 0.72} fill={`url(#${tag}done)`} />
              </>
            ) : null}
            <Stars figure={figure} share={share} x={box.x} y={box.y} size={box.size} hint />
          </Svg>
        </View>
      ) : null}
      {figure && running ? (
        <Animated.View style={[styles.tip, { left: box.x + (pen[0] / 100) * box.size - 15, top: box.y + (pen[1] / 100) * box.size - 15, opacity: wave(clock, 0.45, 1, 2) }]}>
          <View style={[styles.tipGlow, { backgroundColor: `${figure.color}33` }]} />
          <View style={[styles.tipMid, { backgroundColor: `${figure.color}77` }]} />
          <View style={styles.tipCore} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  twinkle: { position: 'absolute', backgroundColor: '#FFFFFF' },
  tip: { position: 'absolute', width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  tipGlow: { position: 'absolute', width: 30, height: 30, borderRadius: 15 },
  tipMid: { position: 'absolute', width: 15, height: 15, borderRadius: 8 },
  tipCore: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
});
