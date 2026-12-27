/** Progress photos for made-up data: somebody's shadow at a window, a little broader each month. */
import { BODY_PATH, BODY_W } from './bodyMap';
import { shiftDay } from './dates';
import { photosIn } from './photoDays';

const WEEKS = [16, 12, 8, 4, 1];

function drawing(pose, share) {
  const wide = (0.98 + 0.08 * share) * (pose === 'side' ? 0.6 : 1);
  const x = 150 - BODY_W * wide * 0.525;
  // The window is on the other side when the back is turned.
  const [from, to] = pose === 'back' ? ['#4A5070', '#C9D3F2'] : ['#C9D3F2', '#4A5070'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 300 400"><defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><linearGradient id="b" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#23263A"/><stop offset="1" stop-color="#14151F"/></linearGradient></defs><rect width="300" height="400" fill="url(#a)"/><rect y="352" width="300" height="48" fill="#2B2F45" opacity="0.55"/><g transform="translate(${x} 24) scale(${wide * 1.05} 1.05)"><path d="${BODY_PATH}" fill="url(#b)"/></g></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export function demoPhotos(today) {
  const uris = new Map();
  WEEKS.forEach((weeks, i) => {
    const day = shiftDay(today, -weeks * 7);
    for (const pose of ['front', 'side', 'back']) uris.set(`${day}-${pose}-${i}.jpg`, drawing(pose, i / (WEEKS.length - 1)));
  });
  return photosIn([...uris.keys()]).map((p) => ({ ...p, uri: uris.get(p.name) }));
}
