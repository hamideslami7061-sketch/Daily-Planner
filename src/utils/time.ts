/**
 * Minute-precise time helpers.
 * All internal math is done in "minutes since midnight" so there is
 * never any floating point or string-parsing drift.
 */

/** Parse "HH:mm" -> minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Format minutes since midnight -> "HH:mm", wrapping past 24h (e.g. 25:30 -> 01:30). */
export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Difference between two "HH:mm" times in minutes. Handles overnight wrap (e.g. 23:30 -> 01:00). */
export function diffMinutes(start: string, end: string): number {
  const s = timeToMinutes(start);
  let e = timeToMinutes(end);
  if (e <= s) e += 24 * 60; // crossed midnight
  return e - s;
}

/** Format a minute count as a human label, e.g. 270 -> "4h 30m", 30 -> "0h 30m". */
export function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Format duration in Persian/Farsi, e.g. "۴ ساعت و ۳۰ دقیقه". */
export function formatDurationFa(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const toFa = (n: number) => n.toLocaleString('fa-IR', { useGrouping: false });
  if (h === 0) return `${toFa(m)} دقیقه`;
  if (m === 0) return `${toFa(h)} ساعت`;
  return `${toFa(h)} ساعت و ${toFa(m)} دقیقه`;
}

/**
 * Canonical Gregorian ISO date key used as the "database" key for every
 * day's schedule, e.g. `new Date(2026, 5, 19)` -> "2026-06-19".
 * Always derived from local Y/M/D (never `toISOString()`, which shifts
 * to UTC and can roll the date over near midnight).
 */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse a "YYYY-MM-DD" key back into a local JS Date (midnight, local time). */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Add N days to a Date, returning a new Date (does not mutate input). */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Truncate free text to roughly N words, appending an ellipsis if cut. */
export function truncateWords(text: string, wordCount = 5): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const words = trimmed.split(/\s+/);
  if (words.length <= wordCount) return trimmed;
  return words.slice(0, wordCount).join(' ') + ' …';
}
