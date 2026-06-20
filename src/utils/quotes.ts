/**
 * Pick a motivational quote for a given date (stable per day, rotates through list).
 */
import type { MotivationalQuote } from '../types';

export function getDailyQuote(
  quotes: MotivationalQuote[],
  date: Date
): MotivationalQuote {
  if (quotes.length === 0) {
    return { text: 'نظم امروز، آزادی فرداست.', cta: 'ادامه بده! 🚀' };
  }
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return quotes[dayOfYear % quotes.length];
}
