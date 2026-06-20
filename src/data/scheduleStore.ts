/**
 * Persistence layer for the schedule "database".
 *
 * Shape: a single JSON object keyed by GREGORIAN ISO date ("YYYY-MM-DD"),
 * exactly like a `db.json` file would look:
 *
 *   {
 *     "2026-06-19": { "isoDate": "2026-06-19", "tasks": [ ... ] },
 *     "2026-06-20": { "isoDate": "2026-06-20", "tasks": [ ... ] }
 *   }
 *
 * The UI NEVER reads/writes this file directly — it always goes through
 * `useScheduleStore` (src/hooks/useScheduleStore.ts), which converts
 * Gregorian <-> Jalali only at the display boundary.
 *
 * This module currently persists to `localStorage` under STORAGE_KEY,
 * since a browser app has no filesystem. The shape is intentionally
 * identical to what a real `db.json` (or a `/api/schedule` endpoint)
 * would return, so swapping this for `fetch('/api/schedule')` +
 * `fetch('/api/schedule', { method: 'PUT', body: ... })` later is a
 * one-file change — nothing above this module needs to know.
 */
import type { ScheduleStore } from '../types';
import { buildScheduleForDate } from '../data/defaultSchedule';

const STORAGE_KEY = 'study-flow-schedule-db';

export function loadStore(): ScheduleStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ScheduleStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    // Corrupted or missing data should never crash the app.
    return {};
  }
}

export function saveStore(store: ScheduleStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // localStorage can throw in private-browsing / quota-exceeded cases.
    // Silently no-op rather than crash the planner.
  }
}

/**
 * Returns the DaySchedule for a given date key, generating it fresh
 * from the template (with empty notes) on first access — so every day
 * "just exists" with its boxes ready to be filled in, without needing
 * an explicit "create day" step.
 */
export function getOrCreateDay(store: ScheduleStore, dateKey: string): ScheduleStore {
  if (store[dateKey]) return store;
  return {
    ...store,
    [dateKey]: {
      isoDate: dateKey,
      tasks: buildScheduleForDate(dateKey),
    },
  };
}
