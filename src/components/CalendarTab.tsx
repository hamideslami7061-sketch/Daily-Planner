/**
 * The Calendar tab — week view starting Saturday through Friday.
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ChevronLeft, CalendarClock } from 'lucide-react';
import type { AppConfig, BlockCategory, IconName, ScheduleStore } from '../types';
import { mergeRefs, useSnapRowHeight, useSnapScroll, VERTICAL_ATTR } from '../hooks/useSnapScroll';
import { CalendarRow } from './CalendarRow';
import { addDays, toDateKey } from '../utils/time';
import { formatJalaliMonthYear, startOfIranianWeek } from '../utils/jalali';

interface CalendarTabProps {
  store: ScheduleStore;
  config: AppConfig;
  todayKey: string;
  onEnsureDate: (dateKey: string) => void;
  onSaveNote: (dateKey: string, taskId: string, note: string) => void;
  onUpdateTaskTime: (dateKey: string, taskId: string, startTime: string, endTime: string) => void;
  onDeleteTask: (dateKey: string, taskId: string) => void;
  onAddTask: (
    dateKey: string,
    draft: { title: string; startTime: string; endTime: string; category: BlockCategory; icon: IconName }
  ) => void;
}

const WINDOW_SIZE = 7;
const VISIBLE_ROWS = 3;
const ROW_GAP_PX = 12;

export function CalendarTab({
  store,
  config,
  todayKey,
  onEnsureDate,
  onSaveNote,
  onUpdateTaskTime,
  onDeleteTask,
  onAddTask,
}: CalendarTabProps) {
  const [anchor, setAnchor] = useState(() => startOfIranianWeek(new Date()));

  const daysRef = useSnapScroll<HTMLDivElement>({
    direction: 'vertical',
    itemSelector: '[data-snap-day]',
  });
  const rowHeightRef = useSnapRowHeight(VISIBLE_ROWS, ROW_GAP_PX);

  const visibleDates = useMemo(() => {
    const dates: Date[] = [];
    for (let i = 0; i < WINDOW_SIZE; i++) {
      dates.push(addDays(anchor, i));
    }
    return dates;
  }, [anchor]);

  const visibleDateKeys = useMemo(() => visibleDates.map(toDateKey), [visibleDates]);

  // Ensuring a day's tasks exist is a side effect (it may call setState in
  // a different component, App) — it must run in an effect, not directly
  // in the render body. Calling it during render was flagged by React
  // ("Cannot update a component while rendering a different component")
  // and could interleave badly with other state updates like adding a task.
  useEffect(() => {
    visibleDateKeys.forEach((key) => onEnsureDate(key));
  }, [visibleDateKeys, onEnsureDate]);

  const monthLabel = formatJalaliMonthYear(anchor);
  const goToToday = () => setAnchor(startOfIranianWeek(new Date()));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CalendarClock size={20} className="text-rose-500" />
          <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
            تقویم برنامه‌ریزی
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnchor((d) => addDays(d, -WINDOW_SIZE))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label="هفته قبل"
          >
            <ChevronRight size={18} />
          </button>

          <span className="min-w-[7rem] text-center text-sm font-bold text-slate-600 dark:text-slate-300">
            {monthLabel}
          </span>

          <button
            type="button"
            onClick={() => setAnchor((d) => addDays(d, WINDOW_SIZE))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
            aria-label="هفته بعد"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={goToToday}
            className="rounded-full bg-rose-50 px-4 py-2 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
          >
            امروز
          </button>
        </div>
      </div>

      <div
        ref={mergeRefs(daysRef, rowHeightRef)}
        {...{ [VERTICAL_ATTR]: '' }}
        data-snap-item-selector="[data-snap-day]"
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-1 py-1"
        style={{ display: 'flex', flexDirection: 'column', gap: ROW_GAP_PX }}
      >
        {visibleDates.map((date) => {
          const dateKey = toDateKey(date);
          const tasks = store[dateKey]?.tasks ?? [];
          return (
            <CalendarRow
              key={dateKey}
              dateKey={dateKey}
              tasks={tasks}
              config={config}
              isToday={dateKey === todayKey}
              onSaveNote={(taskId, note) => onSaveNote(dateKey, taskId, note)}
              onUpdateTime={(taskId, startTime, endTime) =>
                onUpdateTaskTime(dateKey, taskId, startTime, endTime)
              }
              onDeleteTask={(taskId) => onDeleteTask(dateKey, taskId)}
              onAddTask={(draft) => onAddTask(dateKey, draft)}
            />
          );
        })}
      </div>
    </div>
  );
}
