const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** "YYYY-MM-DD" -> local Date at midnight. */
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Counting days needs no time zone. In UTC every day has 24 hours, and it's much quicker than local dates.
const DAY = 86400000;
const utc = (key) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));

/** Whole calendar days from one day key to another. */
export const daysBetween = (fromKey, toKey) => (utc(toKey) - utc(fromKey)) / DAY;

/** The day key `n` days later (or earlier, when negative). */
export function shiftDay(key, n) {
  const d = new Date(utc(key) + n * DAY);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
