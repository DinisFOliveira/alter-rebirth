import { Platform, StyleSheet } from 'react-native';

/**
 * The app's highlight colour, one per level, so growing shows everywhere: `fill` is behind white text (over 4.5:1),
 * `text` goes on dark cards, `soft` is a faint wash. The first levels are grey alters, so they keep the blue.
 */
const BLUE = { fill: '#2F6FE4', text: '#5CA8FF', soft: 'rgba(47, 111, 228, 0.14)' };
export const ACCENTS = [
  BLUE,
  BLUE,
  BLUE,
  { fill: '#0C7489', text: '#3FD0E8', soft: 'rgba(63, 208, 232, 0.12)' },
  { fill: '#5661E6', text: '#9AA5FF', soft: 'rgba(124, 140, 255, 0.14)' },
  { fill: '#8A4BE0', text: '#B98AFF', soft: 'rgba(181, 124, 255, 0.14)' },
  { fill: '#B23CC9', text: '#EA8CFF', soft: 'rgba(229, 124, 255, 0.13)' },
  { fill: '#0A7D5E', text: '#2BD9A6', soft: 'rgba(43, 217, 166, 0.12)' },
  { fill: '#B5530C', text: '#FF9F43', soft: 'rgba(255, 159, 67, 0.12)' },
  { fill: '#8A6400', text: '#FFC845', soft: 'rgba(255, 200, 69, 0.12)' },
];
let accent = BLUE;

/** Sets the highlight colour of a stage (0 to 9). app/index.tsx calls it, and mounts the screens again when it changes. */
export function setAccent(stage) {
  accent = ACCENTS[stage] ?? BLUE;
}

/**
 * StyleSheet.create for styles with the highlight colour in them: made again when it changes.
 * @template T
 * @param {() => T} make
 * @returns {T}
 */
export function accentStyles(make) {
  let madeFor = null;
  let sheet = null;
  return new Proxy(
    {},
    {
      get: (_, name) => {
        if (madeFor !== accent) {
          sheet = StyleSheet.create(make());
          madeFor = accent;
        }
        return sheet[name];
      },
    }
  );
}

export const colors = {
  bg: '#0B0B12',
  card: '#161622',
  cardAlt: '#1E1E2E',
  border: '#26263A',
  // The top edge of a card catches the light: a crisp line that gives depth without shadows.
  borderHi: '#34344E',
  text: '#F2F2F7',
  muted: '#8E8EA0',
  // Read these three while rendering or inside accentStyles: they follow your level.
  get accent() {
    return accent.fill;
  },
  get accentText() {
    return accent.text;
  },
  get accentSoft() {
    return accent.soft;
  },
  accent2: '#2BD9A6',
  fire: '#FF9F43',
  gold: '#FFC845',
  blue: '#5CA8FF',
  danger: '#FF5C7A',
};

/**
 * Pixel font for the game-like bits: screen titles, levels, big numbers and section labels.
 * Body text, habit names and buttons stay in the system font so they read easily.
 * Loaded in app/_layout.tsx; fontWeight stays normal so nothing fakes a bold on top.
 */
export const fonts = { pixel: 'PixelifySans_600SemiBold', pixelBold: 'PixelifySans_700Bold' };
export const pixel = { fontFamily: fonts.pixel, fontWeight: 'normal' };
export const pixelBold = { fontFamily: fonts.pixelBold, fontWeight: 'normal' };
/** Numbers: SF Pro Rounded on the iPhone (like Macros), with digits of equal width. */
const rounded = Platform.OS === 'ios' ? { fontFamily: 'ui-rounded' } : {};
export const num = { ...rounded, fontVariant: ['tabular-nums'] };
export const numBold = { ...rounded, fontWeight: '700', fontVariant: ['tabular-nums'] };

export const radius = 16;

/** Minimum touch target, in points (Apple HIG). */
export const MIN_TAP = 44;

/** Room under a tab's content for the floating tab bar (index.tsx), so the end of a page can scroll out from under it. */
export const TAB_BAR_SPACE = 120;

function luminance(hex) {
  const h = hex.replace('#', '');
  if (h.length !== 6) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text color with the best contrast on a solid background color. */
export function textOn(bg) {
  const l = luminance(bg);
  const onWhite = 1.05 / (l + 0.05);
  const onDark = (l + 0.05) / (luminance(colors.bg) + 0.05);
  return onWhite >= onDark ? '#FFFFFF' : colors.bg;
}
