/**
 * Jalali (Shamsi/Persian) calendar helpers built on top of `jalaali-js`.
 * Keeping all conversion logic in one module means the rest of the app
 * only ever deals with either a JS `Date` or a formatted Persian string —
 * never raw jalaali-js calls scattered around.
 */
import jalaali from 'jalaali-js';

const PERSIAN_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
];

const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

/** Persian digits without thousands grouping (1405 → ۱۴۰۵, not ۱٬۴۰۵). */
export const toFaDigits = (n: number) =>
  n.toLocaleString('fa-IR', { useGrouping: false });

/** Convert a Gregorian JS Date into a full Persian display string, e.g. "امروز، ۳۰ اردیبهشت ۱۴۰۴". */
export function formatJalaliDate(date: Date, withPrefix = true): string {
  const { jy, jm, jd } = jalaali.toJalaali(date);
  const weekday = PERSIAN_WEEKDAYS[date.getDay()];
  const month = PERSIAN_MONTHS[jm - 1];
  const datePart = `${weekday}، ${toFaDigits(jd)} ${month} ${toFaDigits(jy)}`;
  return withPrefix ? `امروز، ${datePart}` : datePart;
}

/** Compact Jalali label for calendar rows, e.g. "شنبه ۲۹ خرداد". Year omitted by default. */
export function formatJalaliCompact(date: Date, withYear = false): string {
  const { jy, jm, jd } = jalaali.toJalaali(date);
  const weekday = PERSIAN_WEEKDAYS[date.getDay()];
  const month = PERSIAN_MONTHS[jm - 1];
  return withYear
    ? `${weekday} ${toFaDigits(jd)} ${month} ${toFaDigits(jy)}`
    : `${weekday} ${toFaDigits(jd)} ${month}`;
}

/** Just the Jalali day number + month, e.g. "۲۹ خرداد" — for tight spaces. */
export function formatJalaliDayMonth(date: Date): string {
  const { jm, jd } = jalaali.toJalaali(date);
  return `${toFaDigits(jd)} ${PERSIAN_MONTHS[jm - 1]}`;
}

/** Jalali month + year, e.g. "خرداد ۱۴۰۵" — for calendar section headers. */
export function formatJalaliMonthYear(date: Date): string {
  const { jy, jm } = jalaali.toJalaali(date);
  return `${PERSIAN_MONTHS[jm - 1]} ${toFaDigits(jy)}`;
}

/** Returns just the numeric Jalali y/m/d, useful for calendars or storage keys. */
export function toJalaaliParts(date: Date) {
  return jalaali.toJalaali(date);
}

/** Convert Jalali y/m/d back into a Gregorian JS Date. */
export function jalaaliToDate(jy: number, jm: number, jd: number): Date {
  const { gy, gm, gd } = jalaali.toGregorian(jy, jm, jd);
  return new Date(gy, gm - 1, gd);
}

/** Number of days in a given Jalali month (handles leap years). */
export function jalaaliMonthLength(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

/**
 * Iranian week runs Saturday → Friday.
 * Returns days since the most recent Saturday (inclusive).
 */
export function daysSinceSaturday(date: Date): number {
  return (date.getDay() + 1) % 7;
}

/** Start of the Iranian week (Saturday) for the given date. */
export function startOfIranianWeek(date: Date): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - daysSinceSaturday(date));
  result.setHours(0, 0, 0, 0);
  return result;
}

export { PERSIAN_WEEKDAYS, PERSIAN_MONTHS };
