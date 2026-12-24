import React from 'react';
import { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Where the pictured alters live (Dungeons and Mythic): a stone hall instead of the mountains. It follows the same
 * perfect days in a row: every scene lights one thing more. `sky` is the wall, from the top to the floor.
 */
export const HALLS = [
  { from: 0, name: 'a dark hall', sky: ['#07080F', '#10121D', '#0B0C14'], stone: '#1B1E2C', light: ['#7E8BD8', 0.16], torches: 0 },
  { from: 1, name: 'the first torch', sky: ['#080810', '#141320', '#0D0C14'], stone: '#211F2D', light: ['#8A83C8', 0.14], torches: 1 },
  { from: 3, name: 'torchlight', sky: ['#0A0910', '#1B1620', '#100D13'], stone: '#2A2430', light: ['#C98A5A', 0.16], torches: 2 },
  { from: 7, name: 'the great fires', sky: ['#0D0A10', '#241A20', '#150F12'], stone: '#352A32', light: ['#FF9A4A', 0.24], torches: 2, fires: true },
  { from: 14, name: 'banners up', sky: ['#0F0B12', '#2A1E24', '#191114'], stone: '#40333A', light: ['#FFA95A', 0.3], torches: 2, fires: true, banners: ['#7A1F2A', '#4E121B'] },
  { from: 30, name: 'the golden hall', sky: ['#140E0C', '#38281C', '#21160E'], stone: '#5A452C', light: ['#FFD27A', 0.42], torches: 2, fires: true, banners: ['#C99432', '#7E5714'], beams: true },
];

const EDGE = 0.075; // how far in from each side the torches, fires and banners stand

/** The hall, for inside an Svg of this size. */
export function HallArt({ scene: s, width: w, height: h, id }) {
  const unit = Math.min(w, h);
  const n = (v) => v.toFixed(1);
  // On a tall screen the floor comes up to the alter, which stands in the middle.
  const floor = Math.min(h * 0.86, h * 0.5 + w * 0.5);
  const mid = w / 2;
  // The arch behind the alter: round at the top, straight down to the floor.
  const r = Math.min(w * 0.35, h * 0.36);
  const spring = h * 0.47;
  const arch = (k) => `M${n(mid - k)} ${n(floor)} V${n(spring)} A${n(k)} ${n(k)} 0 0 1 ${n(mid + k)} ${n(spring)} V${n(floor)}`;
  const ring = unit * 0.075;
  // The joints between the stones of the wall, every other row moved half a stone.
  const row = unit * 0.1;
  const joints = [];
  for (let k = 0; k * row < floor; k += 1) {
    const y = floor - k * row;
    joints.push(`M0 ${n(y)} H${n(w)}`);
    for (let x = mid + (k % 2 ? row : 0) - row * 2 * Math.ceil(mid / row / 2 + 1); x < w; x += row * 2) if (x > 0) joints.push(`M${n(x)} ${n(y)} V${n(Math.max(0, y - row))}`);
  }
  // The floor: lines that meet far away, behind the alter.
  const slabs = [-2.2, -1.3, -0.65, -0.2, 0.2, 0.65, 1.3, 2.2].map((k) => `M${n(mid + k * w * 0.32)} ${n(floor)} L${n(mid + k * w * 0.62)} ${n(h)}`);
  const across = [0.3, 0.68].map((k) => `M0 ${n(floor + (h - floor) * k)} H${n(w)}`);
  const flame = (x, y, z) => `M${n(x)} ${n(y - z * 1.5)} C${n(x + z * 0.25)} ${n(y - z * 0.95)} ${n(x + z * 0.62)} ${n(y - z * 0.75)} ${n(x + z * 0.5)} ${n(y - z * 0.2)} Q${n(x + z * 0.35)} ${n(y + z * 0.12)} ${n(x)} ${n(y + z * 0.12)} Q${n(x - z * 0.35)} ${n(y + z * 0.12)} ${n(x - z * 0.5)} ${n(y - z * 0.2)} C${n(x - z * 0.6)} ${n(y - z * 0.7)} ${n(x - z * 0.15)} ${n(y - z * 0.8)} ${n(x)} ${n(y - z * 1.5)} Z`;
  const fire = (key, x, y, z) => (
    <React.Fragment key={key}>
      <Circle cx={x} cy={y - z * 0.5} r={z * 4.6} fill={`url(#${id}fire)`} />
      <Path d={flame(x, y, z)} fill="#FF7A2E" />
      <Path d={flame(x, y, z * 0.58)} fill="#FFD36B" />
    </React.Fragment>
  );
  const sides = [w * EDGE, w * (1 - EDGE)];
  const torch = unit * 0.062;
  const torchY = h * 0.5;
  const brazier = unit * 0.08;
  const bw = unit * 0.05;
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}wall`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={s.sky[0]} />
          <Stop offset="0.5" stopColor={s.sky[1]} />
          <Stop offset="1" stopColor={s.sky[2]} />
        </LinearGradient>
        <RadialGradient id={`${id}light`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={s.light[0]} stopOpacity={s.light[1]} />
          <Stop offset="1" stopColor={s.light[0]} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}fire`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFB35A" stopOpacity={0.5} />
          <Stop offset="0.45" stopColor="#FF8A3D" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#FF8A3D" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id}wall)`} />
      <Path d={joints.join(' ')} stroke="#000000" strokeOpacity={0.34} strokeWidth={1.5} fill="none" />
      {/* The arch: a dark way through, a ring of stones around it, and the light that comes from inside. */}
      <Path d={`${arch(r)} Z`} fill="#05060B" fillOpacity={0.82} />
      <Circle cx={mid} cy={spring} r={r * 1.25} fill={`url(#${id}light)`} />
      <Path d={arch(r + ring / 2)} stroke="#04050A" strokeWidth={ring + 5} fill="none" />
      <Path d={arch(r + ring / 2)} stroke={s.stone} strokeWidth={ring} strokeDasharray={`${n(unit * 0.105)} 3`} fill="none" />
      {s.beams ? <Path d={[-0.3, 0.02, 0.34].map((k) => `M${n(mid + k * w - unit * 0.04)} 0 H${n(mid + k * w + unit * 0.06)} L${n(mid + k * w * 1.5 + unit * 0.17)} ${n(floor)} H${n(mid + k * w * 1.5 - unit * 0.13)} Z`).join(' ')} fill="#FFE2A0" fillOpacity={0.07} /> : null}
      {/* The floor. */}
      <Rect x={0} y={floor} width={w} height={h - floor} fill={s.sky[0]} />
      <Rect x={0} y={floor} width={w} height={h - floor} fill={s.stone} fillOpacity={0.45} />
      <Path d={[...slabs, ...across].join(' ')} stroke="#000000" strokeOpacity={0.4} strokeWidth={1.5} fill="none" />
      <Path d={`M0 ${n(floor)} H${n(w)}`} stroke="#04050A" strokeWidth={3} />
      {sides.map((x, i) => (
        <React.Fragment key={i}>
          {s.banners ? (
            <>
              <Path d={`M${n(x - bw)} ${n(h * 0.17)} H${n(x + bw)} V${n(h * 0.36)} L${n(x)} ${n(h * 0.335)} L${n(x - bw)} ${n(h * 0.36)} Z`} fill={s.banners[0]} stroke="#04050A" strokeWidth={2.5} strokeLinejoin="round" />
              <Path d={`M${n(x)} ${n(h * 0.17)} H${n(x + bw)} V${n(h * 0.36)} L${n(x)} ${n(h * 0.335)} Z`} fill={s.banners[1]} />
            </>
          ) : null}
          {/* A torch on the wall, lit or not. */}
          <Path d={`M${n(x - torch * 0.55)} ${n(torchY)} H${n(x + torch * 0.55)} L${n(x + torch * 0.22)} ${n(torchY + torch * 2)} H${n(x - torch * 0.22)} Z`} fill="#4A3426" stroke="#04050A" strokeWidth={2.5} strokeLinejoin="round" />
          {i < s.torches ? fire('torch', x, torchY, torch) : null}
          {s.fires ? (
            <>
              <Path d={`M${n(x - brazier * 0.85)} ${n(floor - brazier * 0.9)} H${n(x + brazier * 0.85)} L${n(x + brazier * 0.4)} ${n(floor)} H${n(x - brazier * 0.4)} Z`} fill="#2C2A35" stroke="#04050A" strokeWidth={2.5} strokeLinejoin="round" />
              {fire('fire', x, floor - brazier * 0.95, brazier)}
            </>
          ) : null}
        </React.Fragment>
      ))}
    </>
  );
}
