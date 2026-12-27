import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { AlterFigure } from './AlterAvatar';
import { HallArt } from './DungeonHall';
import { WallArt } from './ShadowWall';
import { sceneFor } from './Scenery';
import { stages } from './alter';
import { lightColor, lightFill, noise } from './WeekPages';
import { fonts } from './theme';

export const CARD_W = 300;
export const CARD_H = 380;
const PANEL = 270; // where the words under the picture start
// Numbers are hard to tell apart in the pixel font.
const PLAIN = Platform.OS === 'ios' ? 'System' : 'sans-serif';
const STARS = Array.from({ length: 22 }, (_, i) => ({ x: 10 + noise(i + 1) * 280, y: 46 + noise(i + 50) * 140, r: i % 5 === 0 ? 1.5 : 0.9 }));

/** The week in one picture: your alter under its seven lights. One drawing, so it can be shared. */
export default function WeekCard({ story, width, svgRef }) {
  const page = story.pages[story.pages.length - 1];
  const s = stages()[page.stage];
  const scene = sceneFor(page.streak, undefined, s);
  const Inside = scene.place === 'hall' ? HallArt : WallArt;
  const text = (y, value, size, fill, weight = 'normal', font = PLAIN) => (
    <SvgText key={`${y}${value}`} x={CARD_W / 2} y={y} fontSize={size} fill={fill} fontFamily={font} fontWeight={weight} textAnchor="middle">
      {value}
    </SvgText>
  );
  return (
    <Svg ref={svgRef} width={width} height={(width * CARD_H) / CARD_W} viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
      <Defs>
        <LinearGradient id="wcSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={scene.sky[0]} />
          <Stop offset="0.6" stopColor={scene.sky[1]} />
          <Stop offset="1" stopColor={scene.sky[2]} />
        </LinearGradient>
        <ClipPath id="wcTop">
          <Rect width={CARD_W} height={PANEL + 40} rx={24} />
        </ClipPath>
        <RadialGradient id="wcGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={s.color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={s.color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="wcLight" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={lightColor({ kind: 'perfect' })} stopOpacity={0.7} />
          <Stop offset="1" stopColor={lightColor({ kind: 'perfect' })} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={CARD_W} height={PANEL + 40} rx={24} fill="url(#wcSky)" />
      {scene.stars ? STARS.map((st, i) => <Circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#FFFFFF" fillOpacity={0.5} />) : null}
      {scene.place !== 'sky' ? (
        <G clipPath="url(#wcTop)">
          <Inside scene={scene} width={CARD_W} height={PANEL} id="wcHall" />
        </G>
      ) : (
        <>
          <Path d={`M0 224 L62 196 L108 218 L170 200 L236 224 L268 206 L${CARD_W} 220 V${PANEL} H0 Z`} fill={scene.land[0]} />
          <Path d={`M0 246 Q80 226 160 240 T${CARD_W} 238 V${PANEL} H0 Z`} fill={scene.land[1]} />
        </>
      )}

      {text(34, story.range, 13, '#FFFFFF', '600')}
      <Circle cx={150} cy={194} r={84} fill="url(#wcGlow)" />
      <G transform="translate(80 124) scale(0.7)">
        <AlterFigure stage={page.stage} mood="proud" tag="week" />
      </G>
      {page.lights.map((l, i) => {
        const a = ((186 + (i * 168) / 6) * Math.PI) / 180;
        const [x, y] = [150 + Math.cos(a) * 116, 176 + Math.sin(a) * 112];
        const fill = lightFill(l);
        return (
          <React.Fragment key={l.day}>
            {fill === 1 ? <Circle cx={x} cy={y} r={20} fill="url(#wcLight)" /> : null}
            <Circle cx={x} cy={y} r={7.5} fill="#0B0B1A" fillOpacity={0.55} stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={1} />
            {fill ? <Circle cx={x} cy={y} r={7.5 * fill} fill={lightColor(l)} fillOpacity={fill === 1 ? 1 : 0.8} /> : null}
            {fill === 1 ? <Circle cx={x} cy={y} r={3.4} fill="#FFFDF0" /> : null}
          </React.Fragment>
        );
      })}

      {/* The words lie on a dark strip, round at the bottom only. */}
      <Path d={`M0 ${PANEL} H${CARD_W} V${CARD_H - 24} Q${CARD_W} ${CARD_H} ${CARD_W - 24} ${CARD_H} H24 Q0 ${CARD_H} 0 ${CARD_H - 24} Z`} fill="#12121F" />
      {text(PANEL + 34, `${page.big} XP`, 27, '#FFFFFF', 'bold')}
      {text(PANEL + 53, `LEVEL ${page.level}  ${page.rank.toUpperCase()}`, 12, s.color, 'normal', fonts.pixelBold)}
      {text(PANEL + 74, page.lines.slice(0, 2).join('  ·  '), 12.5, '#D6D6E4')}
      {text(PANEL + 91, page.lines.slice(2).join('  ·  '), 12.5, '#D6D6E4')}
      <Rect x={1} y={1} width={CARD_W - 2} height={CARD_H - 2} rx={23} fill="none" stroke={s.color} strokeOpacity={0.55} strokeWidth={2} />
    </Svg>
  );
}
