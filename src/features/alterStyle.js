// How the alters look: the same ten levels, drawn in more than one style. The choice is `prefs.alterStyle`.

/**
 * In the order they are offered. `pictured`: pictures (see alterPictures.js), the others are drawn in shapes. `place` is
 * where they stand (see Scenery.js): in front of a wall, in a stone hall, or under the sky.
 */
export const ALTER_STYLES = [
  { key: 'default', name: 'Alter', pictured: true, place: 'wall' },
  { key: 'minimal', name: 'Mini', pictured: false, place: 'sky' },
  { key: 'themed', name: 'Dungeons', pictured: true, place: 'hall' },
  { key: 'angel', name: 'Angel', pictured: false, place: 'sky' },
];
const find = (key) => ALTER_STYLES.find((s) => s.key === key);

/** The style saved, or the first one when there is none. Mythic is gone: whoever wore it has what took its place. */
export const styleOf = (saved) => find(saved === 'mythic' ? 'angel' : saved)?.key ?? 'default';

let current = 'default';

/** Sets the style in use. app/index.tsx calls it, and mounts the screens again when it changes, like the accent. */
export function setAlterStyle(key) {
  current = styleOf(key);
  return current;
}

export const alterStyle = () => current;

/** It is a picture, so it can fill a circle, and its fire starts farther out. */
export const isPictured = (style) => !!find(style)?.pictured;

export const placeOf = (style) => find(style)?.place ?? 'sky';
