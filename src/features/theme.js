import { Platform } from 'react-native';

export const colors = {
  bg: '#0B0B12',
  card: '#161622',
  cardAlt: '#1E1E2E',
  border: '#26263A',
  // The top edge of a card catches the light: a crisp line that gives depth without shadows.
  borderHi: '#34344E',
  text: '#F2F2F7',
  muted: '#8E8EA0',
  // Fill for buttons and highlights: white text on it passes 4.5:1.
  accent: '#2F6FE4',
  // Blue for text and small icons on dark backgrounds (7.2:1 on cards).
  accentText: '#5CA8FF',
  // A faint wash of the accent, for highlighted cards and selected rows.
  accentSoft: 'rgba(47, 111, 228, 0.14)',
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
