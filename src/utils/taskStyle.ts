/**
 * Resolves per-task visual styles from task overrides or category config.
 */
import type { AppConfig, StudyTask } from '../types';

export interface ResolvedTaskStyle {
  backgroundColor: string;
  iconBg: string;
  pillBg: string;
}

export function resolveTaskStyle(
  task: StudyTask,
  config: AppConfig,
  isDark: boolean
): ResolvedTaskStyle {
  const cat = config.categoryStyles[task.category];
  const bg = isDark
    ? task.colorDark ?? cat?.colorDark ?? '#71777f'
    : task.colorLight ?? cat?.colorLight ?? '#9aa1ab';

  return {
    backgroundColor: bg,
    iconBg: 'rgba(255,255,255,0.15)',
    pillBg: 'rgba(0,0,0,0.2)',
  };
}

export function getTaskTimeLabel(task: StudyTask): string {
  return task.displayTime ?? `${task.startTime}–${task.endTime}`;
}
