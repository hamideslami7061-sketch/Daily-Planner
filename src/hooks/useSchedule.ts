/**
 * Encapsulates all schedule state + mutations in one hook so
 * App.tsx stays a thin composition layer. Swapping this for a
 * backend-backed version later only means changing this file.
 */
import { useCallback, useState } from 'react';
import type { StudyTask } from '../types';
import { DEFAULT_SCHEDULE } from '../data/defaultSchedule';

export function useSchedule(initial: StudyTask[] = DEFAULT_SCHEDULE) {
  const [tasks, setTasks] = useState<StudyTask[]>(initial);

  const toggleComplete = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const addTask = useCallback((task: StudyTask) => {
    setTasks((prev) => [...prev, task].sort((a, b) => (a.startTime > b.startTime ? 1 : -1)));
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<StudyTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const resetSchedule = useCallback(() => setTasks(DEFAULT_SCHEDULE), []);

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalStudyMinutes = tasks.reduce((sum, t) => sum + (t.studyMinutes ?? 0), 0);
  const totalRestMinutes = tasks.reduce((sum, t) => sum + (t.restMinutes ?? 0), 0);

  return {
    tasks,
    toggleComplete,
    addTask,
    removeTask,
    updateTask,
    resetSchedule,
    completedCount,
    totalStudyMinutes,
    totalRestMinutes,
  };
}
