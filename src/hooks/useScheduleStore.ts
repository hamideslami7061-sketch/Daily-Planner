/**
 * Owns the full AppDatabase in React state and syncs to localStorage.
 */
import { useCallback, useEffect, useState } from 'react';
import type { AppDatabase, StudyTask } from '../types';
import {
  addTaskToDay,
  clearAllData,
  deleteTaskFromDay,
  exportDatabase,
  getOrCreateDay,
  loadDatabase,
  mergeImport,
  saveDatabase,
  updateTaskTime,
  type NewTaskDraft,
} from '../data/database';
import { toDateKey } from '../utils/time';

export function useScheduleStore() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const getTasksForDate = useCallback(
    (dateKey: string): StudyTask[] => db.days[dateKey]?.tasks ?? [],
    [db.days]
  );

  const ensureDate = useCallback((dateKey: string) => {
    setDb((prev) => getOrCreateDay(prev, dateKey));
  }, []);

  const updateTaskNote = useCallback((dateKey: string, taskId: string, note: string) => {
    setDb((prev) => {
      const withDay = getOrCreateDay(prev, dateKey);
      const day = withDay.days[dateKey];
      return {
        ...withDay,
        days: {
          ...withDay.days,
          [dateKey]: {
            ...day,
            tasks: day.tasks.map((t) => (t.id === taskId ? { ...t, note } : t)),
          },
        },
      };
    });
  }, []);

  const toggleTaskComplete = useCallback((dateKey: string, taskId: string) => {
    setDb((prev) => {
      const withDay = getOrCreateDay(prev, dateKey);
      const day = withDay.days[dateKey];
      return {
        ...withDay,
        days: {
          ...withDay.days,
          [dateKey]: {
            ...day,
            tasks: day.tasks.map((t) =>
              t.id === taskId ? { ...t, completed: !t.completed } : t
            ),
          },
        },
      };
    });
  }, []);

  const updateTaskTimeForDay = useCallback(
    (dateKey: string, taskId: string, startTime: string, endTime: string) => {
      setDb((prev) => updateTaskTime(prev, dateKey, taskId, startTime, endTime));
    },
    []
  );

  const addTask = useCallback((dateKey: string, draft: NewTaskDraft) => {
    setDb((prev) => addTaskToDay(prev, dateKey, draft));
  }, []);

  const deleteTask = useCallback((dateKey: string, taskId: string) => {
    setDb((prev) => deleteTaskFromDay(prev, dateKey, taskId));
  }, []);

  const exportBackup = useCallback(() => exportDatabase(db), [db]);

  const importBackup = useCallback((raw: unknown) => {
    setDb((prev) => mergeImport(prev, raw));
  }, []);

  const clearAll = useCallback(() => {
    setDb(clearAllData());
  }, []);

  const todayKey = toDateKey(new Date());

  return {
    db,
    config: db.config,
    store: db.days,
    todayKey,
    getTasksForDate,
    ensureDate,
    updateTaskNote,
    toggleTaskComplete,
    updateTaskTimeForDay,
    addTask,
    deleteTask,
    exportBackup,
    importBackup,
    clearAll,
  };
}
