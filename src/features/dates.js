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

/** Whole calendar days from one day key to another (DST-safe). */
export function daysBetween(fromKey, toKey) {
  return Math.round((parseDay(toKey).getTime() - parseDay(fromKey).getTime()) / 86400000);
}
