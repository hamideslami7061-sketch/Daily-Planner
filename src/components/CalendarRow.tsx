/**
 * One row in the Calendar tab.
 */
import type { AppConfig, StudyTask } from '../types';
import { HORIZONTAL_ATTR, mergeRefs, useSnapColumnWidth, useSnapScroll } from '../hooks/useSnapScroll';
import { CalendarTaskBox } from './CalendarTaskBox';
import { formatJalaliCompact } from '../utils/jalali';
import { fromDateKey } from '../utils/time';

interface CalendarRowProps {
  dateKey: string;
  tasks: StudyTask[];
  config: AppConfig;
  isToday: boolean;
  onSaveNote: (taskId: string, note: string) => void;
}

const VISIBLE_BOXES = 4;
const BOX_GAP_PX = 12;

export function CalendarRow({ dateKey, tasks, config, isToday, onSaveNote }: CalendarRowProps) {
  const date = fromDateKey(dateKey);
  const label = formatJalaliCompact(date);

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
        title="برای حرکت بین باکس‌ها: دو انگشت روی موس‌پد بکش یا Shift + اسکرول"
        className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto py-1 pl-1"
        style={{ gap: BOX_GAP_PX }}
      >
        {tasks.map((task) => (
          <CalendarTaskBox
            key={task.id}
            task={task}
            config={config}
            onSaveNote={onSaveNote}
          />
        ))}
      </div>
    </div>
  );
}
