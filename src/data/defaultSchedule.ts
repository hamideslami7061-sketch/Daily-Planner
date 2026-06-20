/** @deprecated Use scheduleBuilder + defaultConfig instead. */
import { DEFAULT_CONFIG } from './defaultConfig';
import { buildScheduleForDate as buildFromConfig } from './scheduleBuilder';

export function buildScheduleForDate(isoDateKey: string) {
  return buildFromConfig(isoDateKey, DEFAULT_CONFIG);
}

export const DEFAULT_SCHEDULE = buildScheduleForDate('template');
