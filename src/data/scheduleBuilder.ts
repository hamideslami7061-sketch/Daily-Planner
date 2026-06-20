/**
 * Builds per-day task lists from block templates in config.
 */
import type { AppConfig, StudyTask } from '../types';
import { diffMinutes } from '../utils/time';

export function buildScheduleForDate(
  isoDateKey: string,
  config: AppConfig
): StudyTask[] {
  return config.blockTemplates.map((def) => {
    const durationMinutes = diffMinutes(def.startTime, def.endTime);
    const restMinutes = def.restMinutes ?? (def.hasInternalBreak ? 15 : 0);
    const studyMinutes = durationMinutes - restMinutes;

    return {
      id: `${isoDateKey}_${def.slotId}`,
      startTime: def.startTime,
      endTime: def.endTime,
      displayTime: def.displayTime,
      category: def.category,
      title: def.title,
      icon: def.icon,
      isMainBlock: def.isMainBlock,
      colorLight: def.colorLight,
      colorDark: def.colorDark,
      durationMinutes,
      studyMinutes,
      restMinutes,
      completed: false,
      note: '',
    };
  });
}
