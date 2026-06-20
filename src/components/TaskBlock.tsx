/**
 * A single colored study/rest block card (RTL layout).
 */
import { Check } from 'lucide-react';
import type { AppConfig, StudyTask } from '../types';
import { useTheme } from '../context/ThemeContext';
import { BlockIcon } from './BlockIcon';
import { formatDurationFa } from '../utils/time';
import { getTaskTimeLabel, resolveTaskStyle } from '../utils/taskStyle';

interface TaskBlockProps {
  task: StudyTask;
  config: AppConfig;
  onToggleComplete?: (id: string) => void;
}

export function TaskBlock({ task, config, onToggleComplete }: TaskBlockProps) {
  const { theme } = useTheme();
  const style = resolveTaskStyle(task, config, theme === 'dark');
  const timeLabel = getTaskTimeLabel(task);

  return (
    <div
      style={{ backgroundColor: style.backgroundColor }}
      className={[
        'grid h-full w-full grid-cols-[auto_1fr_auto] items-start gap-x-4 gap-y-2 rounded-2xl px-4 py-3 text-white sm:px-5 sm:py-4',
        'transition-[filter,box-shadow] duration-200',
        'hover:brightness-[1.06]',
        task.isMainBlock ? 'main-block-inset' : 'hover:shadow-md',
      ].join(' ')}
    >
      {/* Col 1 — start (right in RTL): icon */}
      <div
        style={{ backgroundColor: style.iconBg }}
        className={[
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-11 sm:w-11',
          'transition-opacity duration-200',
          task.completed ? 'opacity-70' : 'opacity-100',
        ].join(' ')}
      >
        <BlockIcon name={task.icon} size={20} strokeWidth={2} />
      </div>

      {/* Col 2 — center: title + note */}
      <div
        className={[
          'flex min-h-0 min-w-0 flex-col overflow-hidden transition-opacity duration-200',
          task.completed ? 'opacity-70' : 'opacity-100',
        ].join(' ')}
      >
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h3
            className={[
              'text-sm font-bold leading-tight sm:text-base',
              task.completed ? 'line-through decoration-2 decoration-white/70' : '',
            ].join(' ')}
          >
            {task.title}
          </h3>
          <span className="text-xs font-semibold tabular-nums text-white/70">{timeLabel}</span>
        </div>
        {task.note ? (
          <p className="mt-1.5 min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-white/90 no-scrollbar sm:text-sm">
            {task.note}
          </p>
        ) : (
          <p className="mt-1.5 shrink-0 text-xs italic text-white/50 sm:text-sm">یادداشتی ثبت نشده</p>
        )}
      </div>

      {/* Col 3 — end (left in RTL): duration + complete toggle */}
      <div className="flex shrink-0 items-center gap-2 pt-0.5 self-center">
        <span
          style={{ backgroundColor: style.pillBg }}
          className={[
            'rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap sm:text-sm',
            'transition-opacity duration-200',
            task.completed ? 'opacity-70' : 'opacity-100',
          ].join(' ')}
        >
          {formatDurationFa(task.durationMinutes)}
        </span>

        {onToggleComplete && (
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            aria-label={
              task.completed ? 'علامت‌گذاری به‌عنوان انجام‌نشده' : 'علامت‌گذاری به‌عنوان انجام‌شده'
            }
            aria-pressed={task.completed}
            className={[
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2',
              'transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white',
              task.completed
                ? 'border-white bg-white shadow-sm'
                : 'border-white/60 bg-white/10 hover:bg-white/20',
            ].join(' ')}
          >
            {task.completed && (
              <Check size={16} strokeWidth={3} style={{ color: style.backgroundColor }} />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
