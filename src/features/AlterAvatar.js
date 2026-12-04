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

/** The alter ego figure. Gains eyes, sparks, wings and a halo as `stage` (0-4) rises. */
export default function AlterAvatar({ stage = 0, size = 220, animated = true, mood = 'calm' }) {
  // Tired: eyes half shut. Proud or on fire: bright golden eyes.
  const tired = stage > 0 && mood === 'tired';
  const bright = mood === 'proud' || mood === 'fire';
  const s = STAGES[Math.max(0, Math.min(stage, STAGES.length - 1))];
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

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Aura glow (pulses) */}
      <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: glowOpacity }}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id="aura" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={s.color} stopOpacity={stage === 0 ? 0.15 : 0.45} />
              <Stop offset="60%" stopColor={s.glow} stopOpacity={stage === 0 ? 0.1 : 0.25} />
              <Stop offset="100%" stopColor={s.glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="100" cy="100" r="100" fill="url(#aura)" />
        </Svg>
      </Animated.View>

      {/* Figure (breathes) */}
      <Animated.View style={{ transform: [{ scale }] }}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <LinearGradient id="body" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={s.color} stopOpacity={1} />
              <Stop offset="100%" stopColor={s.glow} stopOpacity={1} />
            </LinearGradient>
          </Defs>

          {/* Energy rings: one more per stage from Ascending */}
          {stage >= 2 ? (
            <Circle cx="100" cy="104" r="84" stroke={s.color} strokeOpacity={0.35} strokeWidth={1.5} fill="none" strokeDasharray="4 8" />
          ) : null}
          {stage >= 3 ? (
            <Circle cx="100" cy="104" r="72" stroke={s.color} strokeOpacity={0.5} strokeWidth={1.5} fill="none" />
          ) : null}
          {stage >= 4 ? (
            <Circle cx="100" cy="104" r="94" stroke={s.color} strokeOpacity={0.6} strokeWidth={2} fill="none" strokeDasharray="2 6" />
          ) : null}

          {/* Wings */}
          {stage >= 3 ? (
            <>
              <Path d="M70 118 C40 96 22 70 18 44 C40 62 54 70 74 98 Z" fill={s.color} fillOpacity={0.55} />
              <Path d="M70 128 C44 118 28 100 22 84 C42 96 56 102 74 112 Z" fill={s.color} fillOpacity={0.35} />
              <Path d="M130 118 C160 96 178 70 182 44 C160 62 146 70 126 98 Z" fill={s.color} fillOpacity={0.55} />
              <Path d="M130 128 C156 118 172 100 178 84 C158 96 144 102 126 112 Z" fill={s.color} fillOpacity={0.35} />
            </>
          ) : null}

          {/* Sparks */}
          {stage >= 2
            ? SPARKS.slice(0, stage >= 4 ? 8 : stage >= 3 ? 6 : 4).map(([x, y, r]) => (
                <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={s.color} fillOpacity={0.9} />
              ))
            : null}

          {/* Body */}
          <Path d="M58 168 C58 126 76 108 100 106 C124 108 142 126 142 168 Z" fill="url(#body)" fillOpacity={stage === 0 ? 0.55 : 1} />
          {/* Head */}
          <Circle cx="100" cy="76" r="22" fill="url(#body)" fillOpacity={stage === 0 ? 0.55 : 1} />

          {/* Eyes: closed when dormant, glowing once awakened */}
          {stage === 0 || tired ? (
            <>
              <Path d="M89 78 Q93 81 97 78" stroke="#1A1A24" strokeWidth={2} fill="none" strokeLinecap="round" />
              <Path d="M103 78 Q107 81 111 78" stroke="#1A1A24" strokeWidth={2} fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <Ellipse cx="93" cy="77" rx={bright ? 4.5 : 3.5} ry={bright ? 3.5 : 2.5} fill={bright ? '#FFE08A' : '#FFFFFF'} />
              <Ellipse cx="107" cy="77" rx={bright ? 4.5 : 3.5} ry={bright ? 3.5 : 2.5} fill={bright ? '#FFE08A' : '#FFFFFF'} />
            </>
          )}

          {/* Core on the chest */}
          {stage >= 1 ? <Circle cx="100" cy="132" r={4 + stage * 1.5} fill="#FFFFFF" fillOpacity={0.85} /> : null}

          {/* Halo */}
          {stage >= 4 ? <Ellipse cx="100" cy="46" rx="24" ry="6" stroke="#FFF3C4" strokeWidth={3} fill="none" /> : null}
        </Svg>
      </Animated.View>
    </View>
  );
}
