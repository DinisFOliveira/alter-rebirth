import { daysBetween, parseDay, shiftDay } from './dates';

/**
 * When a fixed cost is charged (pure logic). A cost says it in one of three ways:
 *   { dayOfMonth }          every month on that day, or on the month's last one
 *   { dayOfMonth, month }   once a year; month is 1-12
 *   { weeks: 1 | 2, from }  every week or every 2 weeks; `from` is any day it is paid, which tells the others
 */
export const everyOf = (cost) => (cost.weeks === 2 ? '2 weeks' : cost.weeks ? 'week' : cost.month ? 'year' : 'month');

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** 0 for Monday to 6 for Sunday. */
export const weekdayOf = (day) => (parseDay(day).getDay() + 6) % 7;

/** The next two days with this weekday, today included: one of them is the day of a cost paid every 2 weeks. */
export function nextTwo(weekday, today) {
  const first = shiftDay(today, (weekday - weekdayOf(today) + 7) % 7);
  return [first, shiftDay(first, 7)];
}

const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m is 1-12

/** The day of a month ('YYYY-MM') it is charged on, for a cost of the month or the year. */
function dayIn(cost, month) {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(Math.min(cost.dayOfMonth, daysInMonth(y, m))).padStart(2, '0')}`;
}

/** The first day it is charged, from a day on. */
export function nextCharge(cost, from) {
  if (cost.weeks) {
    const step = cost.weeks * 7;
    return shiftDay(cost.from, Math.ceil(daysBetween(cost.from, from) / step) * step);
  }
  const y = Number(from.slice(0, 4));
  const m = Number(from.slice(5, 7));
  const month = (n) => `${y + Math.floor((n - 1) / 12)}-${String(((n - 1) % 12) + 1).padStart(2, '0')}`;
  const [now, after] = cost.month ? [cost.month, cost.month + 12] : [m, m + 1];
  const day = dayIn(cost, month(now));
  return day >= from ? day : dayIn(cost, month(after));
}

/** Every day it is charged between two days (inclusive). */
export function chargeDays(cost, from, to) {
  const out = [];
  for (let day = nextCharge(cost, from); day <= to; day = nextCharge(cost, shiftDay(day, 1))) out.push(day);
  return out;
}

/** What it comes to in a year. Every 2 weeks is 26 payments, two more than twice a month. */
export const yearlyCost = (cost) => cost.amount * (cost.weeks ? 52 / cost.weeks : cost.month ? 1 : 12);

/** Would changing one into the other move charges that already happened? Another day of the month hardly does. */
export const movesCharges = (a, b, today) =>
  everyOf(a) !== everyOf(b) || (a.month || 0) !== (b.month || 0) || (!!a.weeks && nextCharge(a, today) !== nextCharge(b, today));
