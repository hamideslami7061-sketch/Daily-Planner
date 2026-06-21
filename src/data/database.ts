/**
 * Persistence layer for the full AppDatabase (config + days).
 * Shape matches exported backup JSON — config first, days after.
 */
import type { AppConfig, AppDatabase, DaySchedule, ScheduleStore } from '../types';
import { createDefaultDatabase, DEFAULT_CONFIG } from './defaultConfig';
import { buildScheduleForDate } from './scheduleBuilder';

const STORAGE_KEY = 'study-flow-schedule-db';
/**
 * Config is only ever persisted here when the user EXPLICITLY imports a
 * backup (see `mergeImport`). It is intentionally kept separate from
 * STORAGE_KEY's "days" data so that editing `defaultConfig.ts` in code
 * always takes effect on the next load — a stale config snapshot cached
 * from a previous session must never silently shadow the current
 * code-level defaults. JSON import remains the only way to override
 * colors/templates/etc. persistently; importing again replaces this.
 */
const CONFIG_OVERRIDE_KEY = 'study-flow-config-override';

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

/**
 * Splits a normalized-looking raw payload into its config + days parts,
 * without deciding yet what the config should be merged against. Used for
 * both the days-cache (STORAGE_KEY) and explicit imports.
 */
function extractDays(raw: unknown): ScheduleStore {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;

  if (obj.version === 1 && obj.days) {
    return (obj.days as ScheduleStore) ?? {};
  }
  if (isLegacyStore(raw)) {
    return raw;
  }
  return {};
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

/**
 * Loads the explicit config override, if the user has ever imported a
 * backup. Returns `null` when none exists, so the caller falls back to
 * fresh `DEFAULT_CONFIG` from code — never a stale cached snapshot.
 */
function loadConfigOverride(): Partial<AppConfig> | null {
  try {
    const stored = localStorage.getItem(CONFIG_OVERRIDE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<AppConfig>) : null;
  } catch {
    return null;
  }
}

function saveConfigOverride(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_OVERRIDE_KEY, JSON.stringify(config));
  } catch {
    // quota / private browsing — silently no-op
  }
}

export function loadDatabase(): AppDatabase {
  // Config always starts from the current code-level DEFAULT_CONFIG, so
  // edits to defaultConfig.ts (colors, templates, quotes, ...) take effect
  // immediately on reload. The only thing allowed to persistently override
  // it is an explicit user import via Settings → "ورودی نسخه پشتیبان".
  const override = loadConfigOverride();
  const config = override ? mergeConfig(DEFAULT_CONFIG, override) : structuredClone(DEFAULT_CONFIG);

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const days = stored ? extractDays(JSON.parse(stored)) : {};
    return { version: 1, config, days };
  } catch {
    return { version: 1, config, days: {} };
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    // Only the days cache is persisted on routine saves. `config` is
    // intentionally NOT written here — it must only change persistently
    // through an explicit import (see mergeImport), so that code-level
    // defaults in defaultConfig.ts are never shadowed by a stale snapshot.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, days: db.days }));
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
 * - Config fields from import replace matching sections, and are now the
 *   ONLY way `config` is persisted across reloads (see CONFIG_OVERRIDE_KEY).
 * - Day entries from import replace same-date days; other days are kept.
 * - Never wipes data unless explicitly cleared first.
 */
export function mergeImport(current: AppDatabase, imported: unknown): AppDatabase {
  const normalized = normalizeDatabase(imported);
  const config = mergeConfig(current.config, normalized.config);
  const days = mergeDays(current.days, normalized.days);

  // The user explicitly asked to import this — persist it as the override
  // so it survives reloads and now takes priority over DEFAULT_CONFIG.
  saveConfigOverride(config);

  return { version: 1, config, days };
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
  try {
    localStorage.removeItem(CONFIG_OVERRIDE_KEY);
  } catch {
    // private browsing — silently no-op
  }
  return createDefaultDatabase();
}

/** @deprecated — re-export for any lingering imports */
export { STORAGE_KEY };
