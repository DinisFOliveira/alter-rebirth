import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { AlterFigure } from './AlterAvatar';
import { stages } from './alter';
import { fonts } from './theme';
import { CARD_H, CARD_W } from './WeekCard';
import { DayLight, GLOW_ID, YearGlow } from './YearPages';

const PANEL = 270; // where the words under the picture start
const PLAIN = Platform.OS === 'ios' ? 'System' : 'sans-serif';
const TOP = 52;
const TALL = 198; // the days fill the sky behind the alter
const WIDE = 264;
const HIGH = 62; // over its head

/** Where each day goes: a column for each month, or, with only some weeks, all of them in rows over the alter's head. */
function placesOf(page) {
  if (page.rows > 7) {
    const col = Math.min(WIDE / page.columns.length, 52);
    const left = (CARD_W - col * page.columns.length) / 2;
    const row = Math.min(TALL / page.rows, 26);
    return page.columns.flatMap((m, i) =>
      Array.from({ length: page.rows }, (_, d) => ({ key: `${i}-${d}`, x: left + (i + 0.5) * col, y: TOP + (d + 0.5) * row, r: Math.min(row * 0.42, 6), light: m.days.find((x) => x.row === d) }))
    );
  }
  const days = page.columns.flatMap((m) => m.days);
  const cols = Math.min(days.length, Math.max(20, Math.ceil(Math.sqrt((days.length * WIDE) / HIGH))));
  const step = Math.min(WIDE / cols, 22);
  const top = TOP + (HIGH - Math.ceil(days.length / cols) * step) / 2;
  return days.map((light, i) => ({ key: light.day, x: CARD_W / 2 + ((i % cols) - (cols - 1) / 2) * step, y: top + (Math.floor(i / cols) + 0.5) * step, r: step * 0.33, light }));
}

/** The year in one picture: your alter in front of all its days. One drawing, so it can be shared. */
export default function YearCard({ story, width, svgRef }) {
  const page = story.pages[story.pages.length - 1];
  const s = stages()[page.stage];
  const text = (y, value, size, fill, weight = 'normal', font = PLAIN) => (
    <SvgText key={`${y}${value}`} x={CARD_W / 2} y={y} fontSize={size} fill={fill} fontFamily={font} fontWeight={weight} textAnchor="middle">
      {value}
    </SvgText>
  );
  return (
    <Svg ref={svgRef} width={width} height={(width * CARD_H) / CARD_W} viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
      <Defs>
        <LinearGradient id="ycSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1B1B45" />
          <Stop offset="1" stopColor="#0A0A18" />
        </LinearGradient>
        <LinearGradient id="ycFade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0A0A18" stopOpacity={0} />
          <Stop offset="1" stopColor="#0A0A18" stopOpacity={0.9} />
        </LinearGradient>
        <ClipPath id="ycTop">
          <Rect width={CARD_W} height={PANEL} rx={0} />
        </ClipPath>
        <YearGlow color={s.color} />
      </Defs>
      <Rect width={CARD_W} height={PANEL + 40} rx={24} fill="url(#ycSky)" />
      {text(35, `MY ${story.year}`, 20, '#FFFFFF', 'normal', fonts.pixelBold)}
      {placesOf(page).map(({ key, ...place }) => (
        <DayLight key={key} {...place} />
      ))}
      <Rect y={130} width={CARD_W} height={PANEL - 130} fill="url(#ycFade)" />
      <G clipPath="url(#ycTop)">
        <Circle cx={150} cy={200} r={96} fill={`url(#${GLOW_ID})`} />
        <G transform="translate(70 116) scale(0.8)">
          <AlterFigure stage={page.stage} mood="proud" tag="year" />
        </G>
      </G>

      {/* The words lie on a dark strip, round at the bottom only. */}
      <Path d={`M0 ${PANEL} H${CARD_W} V${CARD_H - 24} Q${CARD_W} ${CARD_H} ${CARD_W - 24} ${CARD_H} H24 Q0 ${CARD_H} 0 ${CARD_H - 24} Z`} fill="#12121F" />
      {text(PANEL + 35, page.lines[0], 23, '#FFFFFF', 'bold')}
      {text(PANEL + 55, `LEVEL ${page.level}  ${page.rank.toUpperCase()}`, 12, s.color, 'normal', fonts.pixelBold)}
      {text(PANEL + 76, page.lines[1] || '', 12.5, '#D6D6E4')}
      {text(PANEL + 93, page.lines[2] || '', 12.5, '#D6D6E4')}
      <Rect x={1} y={1} width={CARD_W - 2} height={CARD_H - 2} rx={23} fill="none" stroke={s.color} strokeOpacity={0.55} strokeWidth={2} />
    </Svg>
  );
}
