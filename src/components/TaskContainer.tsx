/**
 * The main timeline for the day — 4 full boxes visible, wheel snaps one per tick.
 */
import { useMemo } from 'react';
import type { AppConfig, StudyTask } from '../types';
import { mergeRefs, useSnapRowHeight, useSnapScroll, VERTICAL_ATTR } from '../hooks/useSnapScroll';
import { TimelineRow } from './TimelineRow';

const VISIBLE_BOXES = 4;
const GAP_PX = 12;

interface TaskContainerProps {
  tasks: StudyTask[];
  config: AppConfig;
  onToggleComplete?: (id: string) => void;
}

export function TaskContainer({ tasks, config, onToggleComplete }: TaskContainerProps) {
  const scrollRef = useSnapScroll<HTMLDivElement>({
    direction: 'vertical',
    itemSelector: '[data-snap-item]',
  });
  const measureRef = useSnapRowHeight(VISIBLE_BOXES, GAP_PX);
  const combinedRef = useMemo(() => mergeRefs(scrollRef, measureRef), [scrollRef, measureRef]);

  if (tasks.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-3xl bg-white p-12 text-center dark:bg-slate-800">
        <p className="text-slate-400 dark:text-slate-500">
          هنوز بلاکی برای امروز برنامه‌ریزی نشده است.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={combinedRef}
        {...{ [VERTICAL_ATTR]: '' }}
        data-snap-item-selector="[data-snap-item]"
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto rounded-3xl bg-white px-4 py-4 dark:bg-slate-800 sm:px-6"
      >
        <div className="flex flex-col" style={{ gap: GAP_PX }}>
          {tasks.map((task, index) => (
            <div
              key={task.id}
              data-snap-item
              className="box-border shrink-0 overflow-hidden"
              style={{
                height: 'var(--snap-step-h, 7.5rem)',
                minHeight: 'var(--snap-step-h, 7.5rem)',
              }}
            >
              <TimelineRow
                task={task}
                config={config}
                isLast={index === tasks.length - 1}
                onToggleComplete={onToggleComplete}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
