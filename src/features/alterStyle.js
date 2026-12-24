// How the alters look: the same ten levels, drawn in more than one style. The choice is `prefs.alterStyle`.

/** In the order they are offered. `themed` and `mythic` are pictures (see alterPictures.js), the others are drawn. */
export const ALTER_STYLES = [
  { key: 'themed', name: 'Themed' },
  { key: 'mythic', name: 'Themed (Mythic)' },
  { key: 'default', name: 'Default' },
  { key: 'minimal', name: 'Minimalistic' },
];

let current = 'default';

/** Sets the style in use. app/index.tsx calls it, and mounts the screens again when it changes, like the accent. */
export function setAlterStyle(key) {
  current = ALTER_STYLES.some((s) => s.key === key) ? key : 'default';
  return current;
}

export const alterStyle = () => current;

/** The themed ones have names, colours and stories of their own. */
export const isThemed = (style) => style === 'themed' || style === 'mythic';
