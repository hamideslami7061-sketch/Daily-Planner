/**
 * Time-range overlap checking for a single day's task list.
 * Mirrors the overnight-wrap convention already used by diffMinutes:
 * if endTime <= startTime, the block is treated as crossing midnight.
 */
import type { StudyTask } from '../types';
import { timeToMinutes } from './time';

interface MinuteRange {
  start: number;
  end: number;
}

function toRange(startTime: string, endTime: string): MinuteRange {
  const start = timeToMinutes(startTime);
  let end = timeToMinutes(endTime);
  if (end <= start) end += 24 * 60; // crossed midnight
  return { start, end };
}

function rangesOverlap(a: MinuteRange, b: MinuteRange): boolean {
  return a.start < b.end && b.start < a.end;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingTasks: StudyTask[];
}

/**
 * Checks whether [startTime, endTime) overlaps any task already on that
 * day, other than `excludeTaskId` (pass the task's own id when editing it).
 */
export function findConflicts(
  tasks: StudyTask[],
  startTime: string,
  endTime: string,
  excludeTaskId?: string
): ConflictResult {
  const candidate = toRange(startTime, endTime);

  const conflictingTasks = tasks.filter((t) => {
    if (excludeTaskId && t.id === excludeTaskId) return false;
    const existing = toRange(t.startTime, t.endTime);
    return rangesOverlap(candidate, existing);
  });

  return { hasConflict: conflictingTasks.length > 0, conflictingTasks };
}

/** True if startTime/endTime form a valid, non-zero-length range (wrap-aware). */
export function isValidRange(startTime: string, endTime: string): boolean {
  const { start, end } = toRange(startTime, endTime);
  return end > start;
}
