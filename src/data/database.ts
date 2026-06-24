/**
 * Persistence layer for the full AppDatabase (config + days).
 * Shape matches exported backup JSON — config first, days after.
 *
 * Config precedence rule:
 * - If the user has never imported a custom backup, `config` is ALWAYS
 *   derived live from the current `DEFAULT_CONFIG` in source — so editing
 *   colors/blocks/etc. in defaultConfig.ts takes effect on next reload,
 *   instead of being frozen forever inside an old localStorage snapshot.
 * - Once the user imports a JSON backup (file, paste, or it's baked into
 *   an exported file they re-import), their config is flagged as
 *   "customized" and persists across reloads, taking priority over source
 *   defaults from then on — until they explicitly clear all data.
 */
import type {
  AppConfig,
  AppDatabase,
  BlockCategory,
  DaySchedule,
  IconName,
  ScheduleStore,
  StudyTask,
} from '../types';
import { createDefaultDatabase, DEFAULT_CONFIG } from './defaultConfig';
import { buildScheduleForDate } from './scheduleBuilder';
import { diffMinutes, timeToMinutes } from '../utils/time';

const STORAGE_KEY = 'study-flow-schedule-db';
/** Persisted alongside the days-only payload; true once the user imports a backup. */
const CONFIG_CUSTOM_FLAG_KEY = 'study-flow-config-is-custom';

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

function isConfigCustom(): boolean {
  try {
    return localStorage.getItem(CONFIG_CUSTOM_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function markConfigCustom(): void {
  try {
    localStorage.setItem(CONFIG_CUSTOM_FLAG_KEY, '1');
  } catch {
    // quota / private browsing — silently no-op
  }
}

function clearConfigCustomFlag(): void {
  try {
    localStorage.removeItem(CONFIG_CUSTOM_FLAG_KEY);
  } catch {
    // ignore
  }
}

/**
 * Normalizes raw storage/import data into an AppDatabase.
 * `trustStoredConfig` controls whether a `config` block found in `raw` is
 * kept as-is (true — used when loading a previously-imported custom config)
 * or discarded in favor of the live `DEFAULT_CONFIG` (false — used for the
 * normal, non-customized load path).
 */
export function normalizeDatabase(raw: unknown, trustStoredConfig = true): AppDatabase {
  if (!raw || typeof raw !== 'object') return createDefaultDatabase();

  const obj = raw as Record<string, unknown>;

  if (obj.version === 1 && obj.config && obj.days) {
    const config = trustStoredConfig
      ? mergeConfig(DEFAULT_CONFIG, obj.config as Partial<AppConfig>)
      : structuredClone(DEFAULT_CONFIG);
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
    const parsed = JSON.parse(stored);
    // Only trust the persisted `config` block if the user explicitly
    // imported a custom backup at some point; otherwise always reflect
    // the current source defaults (live-editable via defaultConfig.ts).
    return normalizeDatabase(parsed, isConfigCustom());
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

/** Recompute durationMinutes/studyMinutes from startTime/endTime, preserving any existing restMinutes. */
function withRecomputedDuration(task: StudyTask): StudyTask {
  const durationMinutes = diffMinutes(task.startTime, task.endTime);
  const restMinutes = task.restMinutes ?? 0;
  return { ...task, durationMinutes, studyMinutes: durationMinutes - restMinutes };
}

/**
 * Updates an existing task's time range for one specific day only — this
 * never touches the global block template, so other days (and future days
 * not yet created) are unaffected.
 */
export function updateTaskTime(
  db: AppDatabase,
  dateKey: string,
  taskId: string,
  startTime: string,
  endTime: string
): AppDatabase {
  const withDay = getOrCreateDay(db, dateKey);
  const day = withDay.days[dateKey];
  return {
    ...withDay,
    days: {
      ...withDay.days,
      [dateKey]: {
        ...day,
        tasks: day.tasks.map((t) =>
          t.id === taskId
            ? withRecomputedDuration({ ...t, startTime, endTime })
            : t
        ),
      },
    },
  };
}

export interface NewTaskDraft {
  title: string;
  startTime: string;
  endTime: string;
  category: BlockCategory;
  icon: IconName;
}

/** Adds a brand-new task to one specific day only. */
export function addTaskToDay(db: AppDatabase, dateKey: string, draft: NewTaskDraft): AppDatabase {
  const withDay = getOrCreateDay(db, dateKey);
  const day = withDay.days[dateKey];
  const newTask = withRecomputedDuration({
    id: `${dateKey}_custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    startTime: draft.startTime,
    endTime: draft.endTime,
    category: draft.category,
    title: draft.title,
    icon: draft.icon,
    durationMinutes: 0,
    restMinutes: 0,
    completed: false,
    note: '',
  });

  return {
    ...withDay,
    days: {
      ...withDay.days,
      [dateKey]: {
        ...day,
        tasks: [...day.tasks, newTask].sort(
          (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
        ),
      },
    },
  };
}

/** Removes a task from one specific day only. */
export function deleteTaskFromDay(db: AppDatabase, dateKey: string, taskId: string): AppDatabase {
  const withDay = getOrCreateDay(db, dateKey);
  const day = withDay.days[dateKey];
  return {
    ...withDay,
    days: {
      ...withDay.days,
      [dateKey]: {
        ...day,
        tasks: day.tasks.filter((t) => t.id !== taskId),
      },
    },
  };
}

/**
 * Merge imported backup into current database.
 * - Config fields from import replace matching sections, and are flagged
 *   as user-customized so they survive future reloads and take priority
 *   over source defaults from now on.
 * - Day entries from import replace same-date days; other days are kept.
 * - Never wipes data unless explicitly cleared first.
 */
export function mergeImport(current: AppDatabase, imported: unknown): AppDatabase {
  const normalized = normalizeDatabase(imported, true);
  markConfigCustom();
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
  clearConfigCustomFlag();
  return createDefaultDatabase();
}

/** @deprecated — re-export for any lingering imports */
export { STORAGE_KEY };
