/** Times of day as 'HH:MM' strings. */

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMin = (mins) => {
  const t = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** Moves a time by some minutes, wrapping round midnight. */
export const shiftTime = (hhmm, minutes) => fromMin(toMin(hhmm) + minutes);

export const nowHHMM = (d = new Date()) => fromMin(d.getHours() * 60 + d.getMinutes());

/** Rounds to the nearest quarter of an hour. */
export const roundQuarter = (hhmm) => fromMin(Math.round(toMin(hhmm) / 15) * 15);

/** True when `hhmm` is inside [from, to), where the range may cross midnight. */
export function inRange(hhmm, from, to) {
  const m = toMin(hhmm);
  const s = toMin(from);
  const e = toMin(to);
  return s <= e ? m >= s && m < e : m >= s || m < e;
}

/** Duration from one time to the next occurrence of another, e.g. 23:30 → 07:15 = 7h45. */
export const minutesBetween = (from, to) => (toMin(to) - toMin(from) + 1440) % 1440;

export function fmtDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
}
