import React, { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { STAGES } from './alter';

const SPARKS = [
  [38, 60, 3],
  [160, 48, 2.5],
  [170, 120, 3],
  [30, 132, 2],
  [62, 28, 2],
  [142, 170, 2.5],
  [52, 176, 2],
  [180, 84, 2],
];

/** The figure by itself, for a 200 x 200 drawing: inside another Svg (the month card) or in AlterAvatar. */
export function AlterFigure({ stage = 0, mood = 'calm', locked = false, tag = '' }) {
  const i = Math.max(0, Math.min(stage, STAGES.length - 1));
  const lv = i + 1;
  const s = locked ? { ...STAGES[i], color: '#000000', glow: '#000000' } : STAGES[i];
  // Tired: eyes half shut. Proud or on fire (or fully reborn): bright golden eyes.
  const tired = lv > 1 && mood === 'tired';
  const bright = mood === 'proud' || mood === 'fire' || lv >= 10;
  const fill = locked ? 1 : lv === 1 ? 0.55 : lv === 2 ? 0.8 : 1;
  const sparks = lv >= 9 ? 8 : lv >= 6 ? 6 : lv >= 4 ? 4 : 0;
  const eye = bright ? '#FFE08A' : '#FFFFFF';
  // Ids are per level (and `tag`), so two alters on one screen never share a gradient.
  const id = (n) => `${tag}${n}${lv}`;
  return (
    <>
      <Defs>
        <LinearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={s.color} stopOpacity={1} />
          <Stop offset="100%" stopColor={s.glow} stopOpacity={1} />
        </LinearGradient>
      </Defs>

      {/* Rings: from 5, 8 and 10 */}
      {lv >= 5 ? (
        <Circle cx="100" cy="104" r="84" stroke={s.color} strokeOpacity={0.35} strokeWidth={1.5} fill="none" strokeDasharray="4 8" />
      ) : null}
      {lv >= 8 ? <Circle cx="100" cy="104" r="72" stroke={s.color} strokeOpacity={0.5} strokeWidth={1.5} fill="none" /> : null}
      {lv >= 10 ? (
        <Circle cx="100" cy="104" r="94" stroke={s.color} strokeOpacity={0.6} strokeWidth={2} fill="none" strokeDasharray="2 6" />
      ) : null}

      {/* Wings: small at 7, full from 8 */}
      {lv === 7 ? (
        <>
          <Path d="M72 120 C52 108 42 92 40 76 C54 88 64 96 76 110 Z" fill={s.color} fillOpacity={locked ? 1 : 0.55} />
          <Path d="M128 120 C148 108 158 92 160 76 C146 88 136 96 124 110 Z" fill={s.color} fillOpacity={locked ? 1 : 0.55} />
        </>
      ) : null}
      {lv >= 8 ? (
        <>
          <Path d="M70 118 C40 96 22 70 18 44 C40 62 54 70 74 98 Z" fill={s.color} fillOpacity={locked ? 1 : 0.55} />
          <Path d="M70 128 C44 118 28 100 22 84 C42 96 56 102 74 112 Z" fill={s.color} fillOpacity={locked ? 1 : 0.35} />
          <Path d="M130 118 C160 96 178 70 182 44 C160 62 146 70 126 98 Z" fill={s.color} fillOpacity={locked ? 1 : 0.55} />
          <Path d="M130 128 C156 118 172 100 178 84 C158 96 144 102 126 112 Z" fill={s.color} fillOpacity={locked ? 1 : 0.35} />
        </>
      ) : null}

      {/* Sparks: 4 from level 4, 6 from 6, 8 from 9 */}
      {SPARKS.slice(0, sparks).map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={s.color} fillOpacity={locked ? 1 : 0.9} />
      ))}

      {/* Body */}
      <Path d="M58 168 C58 126 76 108 100 106 C124 108 142 126 142 168 Z" fill={`url(#${id('body')})`} fillOpacity={fill} />
      {/* Shoulder plates from 5 */}
      {lv >= 5 ? (
        <>
          <Ellipse cx="74" cy="121" rx="15" ry="7" transform="rotate(-28 74 121)" fill={locked ? '#000000' : '#FFFFFF'} fillOpacity={locked ? 1 : 0.22} stroke={s.color} strokeWidth={1.5} />
          <Ellipse cx="126" cy="121" rx="15" ry="7" transform="rotate(28 126 121)" fill={locked ? '#000000' : '#FFFFFF'} fillOpacity={locked ? 1 : 0.22} stroke={s.color} strokeWidth={1.5} />
        </>
      ) : null}
      {/* Head */}
      <Circle cx="100" cy="76" r="22" fill={`url(#${id('body')})`} fillOpacity={fill} />

      {/* Crown from 9 */}
      {lv >= 9 ? (
        <Path d="M84 60 L87 46 L94 54 L100 40 L106 54 L113 46 L116 60 Z" fill={s.color} stroke={locked ? '#000000' : '#FFE08A'} strokeWidth={1.5} strokeLinejoin="round" />
      ) : null}

      {/* Eyes: closed asleep (or tired), half open at 2, open from 3 */}
      {locked ? null : lv === 1 || tired ? (
        <>
          <Path d="M89 78 Q93 81 97 78" stroke="#1A1A24" strokeWidth={2} fill="none" strokeLinecap="round" />
          <Path d="M103 78 Q107 81 111 78" stroke="#1A1A24" strokeWidth={2} fill="none" strokeLinecap="round" />
        </>
      ) : lv === 2 ? (
        <>
          <Ellipse cx="93" cy="78" rx="3.5" ry="1.2" fill="#DDE8F5" />
          <Ellipse cx="107" cy="78" rx="3.5" ry="1.2" fill="#DDE8F5" />
        </>
      ) : (
        <>
          <Ellipse cx="93" cy="77" rx={bright ? 4.5 : 3.5} ry={bright ? 3.5 : 2.5} fill={eye} />
          <Ellipse cx="107" cy="77" rx={bright ? 4.5 : 3.5} ry={bright ? 3.5 : 2.5} fill={eye} />
        </>
      )}

      {/* Chest: an emblem from 6, the core from 3 (glowing from 4) */}
      {!locked && lv >= 6 ? <Path d="M100 116 L112 132 L100 148 L88 132 Z" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} fill="none" /> : null}
      {!locked && lv >= 4 ? <Circle cx="100" cy="132" r={8 + lv * 0.9} fill="#FFFFFF" fillOpacity={0.18} /> : null}
      {!locked && lv >= 3 ? <Circle cx="100" cy="132" r={3 + lv * 0.7} fill="#FFFFFF" fillOpacity={0.85} /> : null}

      {/* Halo at 10 */}
      {lv >= 10 ? <Ellipse cx="100" cy="32" rx="24" ry="6" stroke={locked ? '#000000' : '#FFF3C4'} strokeWidth={3} fill="none" /> : null}
    </>
  );
}

/**
 * The alter ego figure, one for each level (`stage` 0-9 is level 1-10). Every level adds something:
 * Locked alters (`locked`) are a plain black silhouette: no colour, no glow, no face.
 * 1 asleep · 2 eyes half open · 3 awake, a core · 4 sparks, the core glows · 5 shoulder plates and a
 * ring · 6 a chest emblem · 7 first wings · 8 full wings, a second ring · 9 a crown · 10 a halo, gold.
 */
export default function AlterAvatar({ stage = 0, size = 220, animated = true, mood = 'calm', locked = false, tag = '' }) {
  const i = Math.max(0, Math.min(stage, STAGES.length - 1));
  const lv = i + 1;
  const s = locked ? { ...STAGES[i], color: '#000000', glow: '#000000' } : STAGES[i];
  const [breathe] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!animated) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animated, breathe]);

  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  // Ids are per level (and `tag`), so two alters on one screen never share a gradient.
  const id = (n) => `${tag}${n}${lv}`;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Aura glow (pulses), stronger every level */}
      {locked ? null : (
      <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: glowOpacity }}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id={id('aura')} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={s.color} stopOpacity={0.1 + 0.04 * lv} />
              <Stop offset="60%" stopColor={s.glow} stopOpacity={0.06 + 0.02 * lv} />
              <Stop offset="100%" stopColor={s.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="100" cy="100" r="100" fill={`url(#${id('aura')})`} />
        </Svg>
      </Animated.View>
      )}

      {/* Figure (breathes) */}
      <Animated.View style={{ transform: [{ scale }] }}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <AlterFigure stage={i} mood={mood} locked={locked} tag={tag} />
        </Svg>
      </Animated.View>
    </View>
  );
}
