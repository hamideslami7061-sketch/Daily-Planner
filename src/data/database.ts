/**
 * Persistence layer for the full AppDatabase (config + days).
 * Shape matches exported backup JSON — config first, days after.
 */
import type { AppConfig, AppDatabase, DaySchedule, ScheduleStore } from '../types';
import { createDefaultDatabase, DEFAULT_CONFIG } from './defaultConfig';
import { buildScheduleForDate } from './scheduleBuilder';

const STORAGE_KEY = 'study-flow-schedule-db';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isDaySchedule(value: unknown): value is DaySchedule {
  return (
    typeof value === 'object' &&
    value !== null &&
    'isoDate' in value &&
    'tasks' in value &&
    Array.isArray((value as DaySchedule).tasks)
  );
}

/** Detect legacy flat store: { "2026-06-19": { isoDate, tasks } } */
function isLegacyStore(parsed: unknown): parsed is ScheduleStore {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  if ('version' in obj || 'config' in obj || 'days' in obj) return false;
  const keys = Object.keys(obj);
  if (keys.length === 0) return false;
  return keys.every((k) => ISO_DATE_RE.test(k) && isDaySchedule(obj[k]));
}

function mergeConfig(base: AppConfig, incoming: Partial<AppConfig>): AppConfig {
  return {
    blockTemplates: incoming.blockTemplates ?? base.blockTemplates,
    categoryStyles: incoming.categoryStyles
      ? { ...base.categoryStyles, ...incoming.categoryStyles }
      : base.categoryStyles,
    motivationalQuotes: incoming.motivationalQuotes ?? base.motivationalQuotes,
    appMeta: incoming.appMeta ? { ...base.appMeta, ...incoming.appMeta } : base.appMeta,
  };
}

function mergeDays(existing: ScheduleStore, incoming: ScheduleStore): ScheduleStore {
  return { ...existing, ...incoming };
}

export function normalizeDatabase(raw: unknown): AppDatabase {
  if (!raw || typeof raw !== 'object') return createDefaultDatabase();

  const obj = raw as Record<string, unknown>;

  if (obj.version === 1 && obj.config && obj.days) {
    const config = mergeConfig(DEFAULT_CONFIG, obj.config as Partial<AppConfig>);
    const days = (obj.days as ScheduleStore) ?? {};
    return { version: 1, config, days };
  }

  if (isLegacyStore(raw)) {
    return { version: 1, config: structuredClone(DEFAULT_CONFIG), days: raw };
  }

  return createDefaultDatabase();
}

export function loadDatabase(): AppDatabase {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return createDefaultDatabase();
    return normalizeDatabase(JSON.parse(stored));
  } catch {
    return createDefaultDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // quota / private browsing — silently no-op
  }
}

export function getOrCreateDay(db: AppDatabase, dateKey: string): AppDatabase {
  if (db.days[dateKey]) return db;
  return {
    ...db,
    days: {
      ...db.days,
      [dateKey]: {
        isoDate: dateKey,
        tasks: buildScheduleForDate(dateKey, db.config),
      },
    },
  };
}

/**
 * Merge imported backup into current database.
 * - Config fields from import replace matching sections.
 * - Day entries from import replace same-date days; other days are kept.
 * - Never wipes data unless explicitly cleared first.
 */
export function mergeImport(current: AppDatabase, imported: unknown): AppDatabase {
  const normalized = normalizeDatabase(imported);
  return {
    version: 1,
    config: mergeConfig(current.config, normalized.config),
    days: mergeDays(current.days, normalized.days),
  };
}

export function exportDatabase(db: AppDatabase): string {
  const ordered: AppDatabase = {
    version: db.version,
    config: db.config,
    days: db.days,
  };
  return JSON.stringify(ordered, null, 2);
}

export function clearAllData(): AppDatabase {
  return createDefaultDatabase();
}

/** @deprecated — re-export for any lingering imports */
export { STORAGE_KEY };
