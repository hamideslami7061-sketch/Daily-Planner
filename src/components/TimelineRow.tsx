/**
 * Pairs a single TaskBlock with its left-hand timeline marker.
 */
import type { AppConfig, StudyTask } from '../types';
import { TaskBlock } from './TaskBlock';
import { getTaskTimeLabel } from '../utils/taskStyle';

interface TimelineRowProps {
  task: StudyTask;
  config: AppConfig;
  isLast: boolean;
  onToggleComplete?: (id: string) => void;
}

export function TimelineRow({ task, config, isLast, onToggleComplete }: TimelineRowProps) {
  const timeLabel = getTaskTimeLabel(task);

  return (
    <div className="flex h-full min-h-0 gap-4">
      <div className="flex w-[4.5rem] shrink-0 flex-col items-end justify-start pt-3 sm:w-24">
        <span className="text-xs font-bold text-slate-700 tabular-nums dark:text-slate-300 sm:text-sm">
          {timeLabel}
        </span>
      </div>

      <div className="relative flex w-3 shrink-0 flex-col items-center self-stretch">
        {/* Vertically centered on TaskBlock's icon bubble: row padding (py-0.5)
            + TaskBlock's own top padding (py-3/py-4) + half the icon height
            (h-10/h-11), minus half the dot's own height (h-2). */}
        <span className="mt-[30px] h-2 w-2 shrink-0 rounded-full bg-rose-500 sm:mt-9" />
        {!isLast && (
          <span className="mt-1 w-px flex-1 border-l border-dashed border-slate-300 dark:border-slate-600" />
        )}
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-hidden py-0.5">
        <TaskBlock task={task} config={config} onToggleComplete={onToggleComplete} />
      </div>
    </div>
  );
}
