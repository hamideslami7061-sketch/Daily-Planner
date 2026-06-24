/**
 * One row in the Calendar tab.
 */
import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { AppConfig, BlockCategory, IconName, StudyTask } from '../types';
import { HORIZONTAL_ATTR, mergeRefs, useSnapColumnWidth, useSnapScroll } from '../hooks/useSnapScroll';
import { CalendarTaskBox } from './CalendarTaskBox';
import { AddTaskModal } from './AddTaskModal';
import { formatJalaliCompact } from '../utils/jalali';
import { fromDateKey } from '../utils/time';

interface CalendarRowProps {
  dateKey: string;
  tasks: StudyTask[];
  config: AppConfig;
  isToday: boolean;
  onSaveNote: (taskId: string, note: string) => void;
  onUpdateTime: (taskId: string, startTime: string, endTime: string) => void;
  onDeleteTask: (taskId: string) => void;
  onAddTask: (draft: {
    title: string;
    startTime: string;
    endTime: string;
    category: BlockCategory;
    icon: IconName;
  }) => void;
}

const VISIBLE_BOXES = 4;
const BOX_GAP_PX = 12;

export function CalendarRow({
  dateKey,
  tasks,
  config,
  isToday,
  onSaveNote,
  onUpdateTime,
  onDeleteTask,
  onAddTask,
}: CalendarRowProps) {
  const date = fromDateKey(dateKey);
  const label = formatJalaliCompact(date);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const boxesRef = useSnapScroll<HTMLDivElement>({
    direction: 'horizontal',
    itemSelector: '[data-snap-box]',
  });
  const widthRef = useSnapColumnWidth(VISIBLE_BOXES, BOX_GAP_PX);

  return (
    <div
      data-snap-day
      className={[
        'flex shrink-0 items-stretch gap-4 rounded-2xl p-4',
        isToday ? 'bg-rose-50/60 dark:bg-rose-500/5' : 'bg-white dark:bg-slate-800',
      ].join(' ')}
      style={{
        height: 'var(--snap-step-h, 9.5rem)',
        minHeight: 'var(--snap-step-h, 9.5rem)',
      }}
    >
      <div className="flex w-28 shrink-0 flex-col items-start justify-center sm:w-32">
        <span
          className={[
            'text-sm font-extrabold',
            isToday ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200',
          ].join(' ')}
        >
          {label}
        </span>
        {isToday && (
          <span className="mt-2 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
            امروز
          </span>
        )}
      </div>

      <div
        ref={mergeRefs(boxesRef, widthRef)}
        {...{ [HORIZONTAL_ATTR]: '' }}
        title="Shift + اسکرول برای حرکت بین باکس‌ها"
        className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto py-1 pl-1"
        style={{ gap: BOX_GAP_PX }}
      >
        {tasks.map((task) => (
          <CalendarTaskBox
            key={task.id}
            task={task}
            config={config}
            allTasksForDay={tasks}
            onSaveNote={onSaveNote}
            onUpdateTime={onUpdateTime}
            onDelete={onDeleteTask}
          />
        ))}

        <button
          type="button"
          data-snap-box
          onClick={() => setAddModalOpen(true)}
          style={{ width: 'var(--snap-step-w, 11rem)', height: '100%' }}
          className="flex shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 transition-colors hover:border-rose-300 hover:text-rose-500 dark:border-slate-600 dark:text-slate-500 dark:hover:border-rose-500/50 dark:hover:text-rose-400"
        >
          <Plus size={20} />
          <span className="text-xs font-bold">افزودن باکس</span>
        </button>
      </div>

      {addModalOpen && (
        <AddTaskModal
          config={config}
          allTasksForDay={tasks}
          onAdd={(draft) => {
            setAddModalOpen(false);
            onAddTask(draft);
          }}
          onCancel={() => setAddModalOpen(false)}
        />
      )}
    </div>
  );
}
